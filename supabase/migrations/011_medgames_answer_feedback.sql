-- HOLOS MedGames Phase 8.1: return the answer key only after the authenticated player submits.
-- The function remains service_role-only; the public state endpoint never exposes correct_option.
create or replace function public.medgames_submit_answer(
  p_match_id uuid,
  p_user_id uuid,
  p_selected_option integer
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_match public.medgames_secure_matches%rowtype;
  v_question public.medgames_questions%rowtype;
  v_points integer;
  v_score integer;
begin
  select * into v_match from public.medgames_secure_matches where id = p_match_id for update;
  if not found then raise exception 'Match not found'; end if;
  if v_match.status <> 'active' then raise exception 'Match is not active'; end if;
  if v_match.deadline_at is null or v_match.deadline_at < clock_timestamp() then raise exception 'Answer deadline passed'; end if;
  if not exists (select 1 from public.medgames_secure_players where match_id = p_match_id and user_id = p_user_id) then raise exception 'Not a participant'; end if;
  if v_match.question_index < 0 or v_match.question_index >= cardinality(v_match.question_ids) then raise exception 'Invalid question index'; end if;
  select * into v_question from public.medgames_questions where id = v_match.question_ids[v_match.question_index + 1] and active = true;
  if not found then raise exception 'Question unavailable'; end if;
  if p_selected_option < 0 or p_selected_option >= jsonb_array_length(v_question.options) then raise exception 'Invalid option'; end if;
  v_points := case when p_selected_option = v_question.correct_option then 100 else 0 end;
  insert into public.medgames_secure_answers (match_id,user_id,question_index,selected_option,is_correct,points)
  values (p_match_id,p_user_id,v_match.question_index,p_selected_option,v_points > 0,v_points);
  update public.medgames_secure_players set score = score + v_points
  where match_id = p_match_id and user_id = p_user_id returning score into v_score;
  return jsonb_build_object('accepted',true,'correct',v_points > 0,'correctOption',v_question.correct_option,'points',v_points,'score',v_score);
exception when unique_violation then raise exception 'Answer already submitted';
end;
$$;
revoke all on function public.medgames_submit_answer(uuid,uuid,integer) from public, anon, authenticated;
grant execute on function public.medgames_submit_answer(uuid,uuid,integer) to service_role;

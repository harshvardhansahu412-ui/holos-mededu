import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Authentication required" }, 401);
  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return json({ error: "Invalid session" }, 401);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  try {
    const body = await req.json();
    const action = body?.action;

    if (action === "create") {
      const roomCode = String(body.roomCode || "").trim().toUpperCase();
      let questionIds = Array.isArray(body.questionIds) ? body.questionIds : [];
      const questionCount = Math.min(50, Math.max(10, Number(body.questionCount || body.settings?.questionCount || questionIds.length || 10)));
      const subject = String(body.subject || body.settings?.subject || "All Subjects");
      if (!/^[A-Z0-9]{6}$/.test(roomCode)) return json({ error: "Room code must contain six letters or numbers" }, 400);
      // Select questions on the trusted server. The browser never chooses or receives the answer key.
      if (!questionIds.length) {
        let query = admin.from("medgames_questions").select("id").eq("active", true);
        if (subject !== "All Subjects") query = query.eq("subject", subject);
        const { data: pool, error: poolError } = await query;
        if (poolError) return json({ error: "Could not load the question bank", detail: poolError.message }, 500);
        const shuffled = [...(pool || [])].sort(() => Math.random() - 0.5);
        if (shuffled.length < questionCount) return json({ error: `Only ${shuffled.length} active question(s) are available for ${subject}. ${questionCount} requested.` }, 400);
        questionIds = shuffled.slice(0, questionCount).map((item) => item.id);
      }
      if (questionIds.length < 1 || questionIds.length > 50) return json({ error: "Question count must be between 10 and 50" }, 400);
      const { data: questions, error: qErr } = await admin.from("medgames_questions")
        .select("id").in("id", questionIds).eq("active", true);
      if (qErr || !questions || questions.length !== questionIds.length) return json({ error: "Question selection is invalid" }, 400);
      const { data: match, error } = await admin.from("medgames_secure_matches").insert({
        room_code: roomCode, host_user_id: user.id, question_ids: questionIds,
        settings: body.settings || {}, status: "lobby",
      }).select("id,room_code,status").single();
      if (error) return json({ error: "Could not create match", detail: error.message }, 409);
      const { error: pErr } = await admin.from("medgames_secure_players").insert({ match_id: match.id, user_id: user.id, display_name: String(body.displayName || "Medical Explorer").slice(0,60) });
      if (pErr) return json({ error: "Could not register host" }, 500);
      if (body.copyPlayersFrom) {
        const { data: previous } = await admin.from("medgames_secure_matches").select("id,host_user_id,status").eq("id", String(body.copyPlayersFrom)).maybeSingle();
        if (!previous || previous.host_user_id !== user.id || previous.status !== "finished") return json({ error: "Rematch source is invalid" }, 400);
        const { data: oldPlayers } = await admin.from("medgames_secure_players").select("user_id,display_name,team_name").eq("match_id", previous.id);
        const copied = (oldPlayers || []).filter((p) => p.user_id !== user.id).map((p) => ({ match_id: match.id, user_id: p.user_id, display_name: p.display_name, team_name: p.team_name }));
        if (copied.length) {
          const { error: copyError } = await admin.from("medgames_secure_players").insert(copied);
          if (copyError) return json({ error: "Could not register rematch players" }, 500);
        }
      }
      return json({ match });
    }

    if (action === "join-by-code") {
      const roomCode = String(body.roomCode || "").trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(roomCode)) return json({ error: "Invalid room code" }, 400);
      const { data: found, error: findError } = await admin.from("medgames_secure_matches")
        .select("id,room_code,status,settings,host_user_id").eq("room_code", roomCode).eq("status", "lobby").maybeSingle();
      if (findError || !found) return json({ error: "Room not found or already started" }, 404);
      const { count } = await admin.from("medgames_secure_players").select("user_id", { count: "exact", head: true }).eq("match_id", found.id);
      const maxPlayers = Math.min(8, Math.max(2, Number(found.settings?.maxPlayers || 8)));
      if ((count || 0) >= maxPlayers) return json({ error: "Room is full" }, 409);
      const { error: joinError } = await admin.from("medgames_secure_players").upsert({ match_id: found.id, user_id: user.id, display_name: String(body.displayName || "Medical Explorer").slice(0,60) });
      if (joinError) return json({ error: joinError.message }, 400);
      return json({ joined: true, match: { id: found.id, roomCode: found.room_code, status: found.status, settings: found.settings } });
    }

    const matchId = String(body.matchId || "");
    if (!matchId) return json({ error: "matchId required" }, 400);
    const { data: match, error: mErr } = await admin.from("medgames_secure_matches").select("*").eq("id", matchId).single();
    if (mErr || !match) return json({ error: "Match not found" }, 404);

    if (action === "join") {
      if (match.status !== "lobby") return json({ error: "Match already started" }, 409);
      const { count } = await admin.from("medgames_secure_players").select("user_id", { count: "exact", head: true }).eq("match_id", matchId);
      const maxPlayers = Math.min(8, Math.max(2, Number(match.settings?.maxPlayers || 8)));
      if ((count || 0) >= maxPlayers) return json({ error: "Room is full" }, 409);
      const { error } = await admin.from("medgames_secure_players").upsert({ match_id: matchId, user_id: user.id, display_name: String(body.displayName || "Medical Explorer").slice(0,60) });
      if (error) return json({ error: error.message }, 400);
      return json({ joined: true });
    }

    if (action === "start") {
      if (match.host_user_id !== user.id) return json({ error: "Host only" }, 403);
      if (match.status !== "lobby") return json({ error: "Match is not in lobby" }, 409);
      const { count } = await admin.from("medgames_secure_players").select("user_id", { count: "exact", head: true }).eq("match_id", matchId);
      if ((count || 0) < 2) return json({ error: "At least two players required" }, 400);
      const deadlineAt = new Date(Date.now() + Math.min(60, Math.max(10, Number(match.settings?.timerSeconds || 15))) * 1000).toISOString();
      const { error } = await admin.from("medgames_secure_matches").update({ status: "active", question_index: 0, deadline_at: deadlineAt, updated_at: new Date().toISOString() }).eq("id", matchId);
      if (error) return json({ error: error.message }, 500);
      return json({ started: true, questionIndex: 0, deadlineAt });
    }

    if (action === "answer") {
      const selected = Number(body.selectedOption);
      if (!Number.isInteger(selected) || selected < 0 || selected > 20) return json({ error: "Invalid option" }, 400);
      const { data, error } = await admin.rpc("medgames_submit_answer", {
        p_match_id: matchId, p_user_id: user.id, p_selected_option: selected,
      });
      if (error) return json({ error: error.message }, 409);
      return json(data);
    }

    if (action === "advance") {
      const { data, error } = await admin.rpc("medgames_advance_match", {
        p_match_id: matchId, p_user_id: user.id,
      });
      if (error) return json({ error: error.message }, 409);
      return json(data);
    }

    if (action === "state") {
      const { data: player } = await admin.from("medgames_secure_players").select("user_id,display_name,score,team_name").eq("match_id", matchId).eq("user_id", user.id).maybeSingle();
      if (!player) return json({ error: "Not a participant" }, 403);
      const { data: players } = await admin.from("medgames_secure_players").select("user_id,display_name,score,team_name").eq("match_id", matchId);
      const questionId = match.question_ids[match.question_index];
      const { data: myAnswer } = await admin.from("medgames_secure_answers")
        .select("selected_option,is_correct,points").eq("match_id", matchId).eq("user_id", user.id)
        .eq("question_index", match.question_index).maybeSingle();
      let question = null;
      if (match.status === "active" && questionId) {
        const { data } = await admin.from("medgames_questions").select("id,subject,prompt,options,explanation").eq("id", questionId).single();
        question = data;
      }
      return json({ serverNow: new Date().toISOString(), match: { id: match.id, roomCode: match.room_code, status: match.status, questionIndex: match.question_index, questionCount: match.question_ids?.length || 0, deadlineAt: match.deadline_at, settings: match.settings }, players, question, myAnswer });
    }
    return json({ error: "Unsupported action" }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected server error" }, 500);
  }
});

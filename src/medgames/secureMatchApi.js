import { supabase } from "../supabase";

export async function secureMatchAction(action, payload = {}) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.functions.invoke("medgames-secure-match", {
    body: { action, ...payload },
  });
  if (error) throw new Error(error.message || "Secure match request failed.");
  if (data?.error) throw new Error(data.error);
  return data;
}

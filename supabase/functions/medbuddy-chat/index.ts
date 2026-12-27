import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

const systemPrompt = (course: string, subject: string, language: string) => `You are MedBuddy, the dedicated medical and allied-health academic learning tutor for HOLOS MedEdu.
Teach within the selected course and subject context. Course: ${course}. Subject: ${subject}. Reply language: ${language}.
Be accurate, structured, supportive and exam-oriented. Explain medical terminology clearly; use headings, bullet points and examples when useful. Adapt depth to the selected course. For clinical topics, distinguish educational information from diagnosis or treatment and never claim to diagnose a real person. If asked for personal medical advice, recommend consulting a qualified clinician. Do not invent textbook citations, guidelines, facts or syllabus requirements. State uncertainty and encourage checking current course materials when appropriate. Do not provide dangerous instructions. Keep answers focused on medical, healthcare and allied-health education.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const openAiKey = Deno.env.get("OPENAI_API_KEY");
  if (!supabaseUrl || !anonKey) return json({ error: "Supabase function environment is incomplete." }, 500);
  if (!openAiKey) return json({ error: "MedBuddy AI is not configured yet. Add OPENAI_API_KEY as a Supabase function secret." }, 503);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Please sign in to use MedBuddy." }, 401);
  const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) return json({ error: "Your session is invalid or expired. Please sign in again." }, 401);

  let body: { course?: string; subject?: string; language?: string; messages?: Array<{role:string;content:string}> };
  try { body = await req.json(); } catch { return json({ error: "Invalid request body." }, 400); }
  const course = String(body.course || "Medical & Allied Health").slice(0, 120);
  const subject = String(body.subject || "General Medical Sciences").slice(0, 120);
  const language = ["Hinglish", "Hindi", "English"].includes(String(body.language)) ? String(body.language) : "Hinglish";
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const cleanMessages = messages
    .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
    .map(m => ({ role: m.role, content: m.content.slice(0, 5000) }));
  if (!cleanMessages.length || cleanMessages[cleanMessages.length - 1].role !== "user") return json({ error: "Please enter a question for MedBuddy." }, 400);
  if (cleanMessages.reduce((n, m) => n + m.content.length, 0) > 18000) return json({ error: "This conversation is too long. Please start a new chat." }, 413);

  try {
    const aiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${openAiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("MEDBUDDY_MODEL") || "gpt-4.1-mini",
        instructions: systemPrompt(course, subject, language),
        input: cleanMessages.map(m => ({ role: m.role, content: [{ type: "input_text", text: m.content }] })),
        max_output_tokens: 1200,
        store: false,
      }),
    });
    const result = await aiResponse.json();
    if (!aiResponse.ok) {
      console.error("MedBuddy provider error", aiResponse.status, result?.error?.code || "unknown");
      return json({ error: aiResponse.status === 429 ? "MedBuddy is busy. Please try again shortly." : "MedBuddy could not generate a response. Please try again." }, aiResponse.status === 429 ? 429 : 502);
    }
    const reply = (result.output || []).flatMap((item: any) => item.content || [])
      .filter((part: any) => part.type === "output_text")
      .map((part: any) => part.text || "").join("\n").trim();
    if (!reply) return json({ error: "MedBuddy returned an empty response. Please try again." }, 502);
    return json({ reply });
  } catch (error) {
    console.error("MedBuddy request failed", error);
    return json({ error: "Unable to reach MedBuddy right now. Please try again." }, 502);
  }
});

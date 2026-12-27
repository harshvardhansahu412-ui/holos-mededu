import React, { useMemo, useRef, useState } from "react";
import { supabase, supabaseReady } from "./supabase";
import medBuddyImage from "./assets/medbuddy.webp";
import { Bot, Send, Sparkles, BookOpen, Brain, ClipboardList, Stethoscope, Languages, ShieldCheck, RotateCcw } from "lucide-react";

const quickPrompts = [
  { icon: BookOpen, title: "Explain a topic", prompt: "Explain the brachial plexus step by step with a simple clinical correlation." },
  { icon: ClipboardList, title: "Create revision notes", prompt: "Create concise revision notes on the cardiac cycle." },
  { icon: Brain, title: "Practice MCQs", prompt: "Create 5 exam-style MCQs on human physiology with answers and explanations." },
  { icon: Stethoscope, title: "Clinical concepts", prompt: "Explain the clinical importance of the axillary nerve for a physiotherapy student." }
];

export default function MedBuddyTutor({ profile, courses = [], subjects = [] }) {
  const courseName = courses.find(c => c.id === profile?.course_id)?.name || "Medical & Allied Health";
  const subjectNames = useMemo(() => subjects.map(s => s.name), [subjects]);
  const [course, setCourse] = useState(courseName);
  const [subject, setSubject] = useState(subjectNames[0] || "Anatomy");
  const [language, setLanguage] = useState("Hinglish");
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  async function sendQuestion(e) {
    e?.preventDefault();
    const value = question.trim();
    if (!value || loading) return;
    if (!supabaseReady || !supabase) {
      setNotice("HOLOS MedEdu backend is not configured. Please configure Supabase before using MedBuddy.");
      return;
    }
    const nextMessages = [...messages, { role: "user", text: value }];
    setMessages(nextMessages);
    setQuestion("");
    setNotice("");
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("medbuddy-chat", {
        body: {
          course,
          subject,
          language,
          messages: nextMessages.slice(-12).map(m => ({ role: m.role, content: m.text }))
        }
      });
      if (error) throw error;
      if (!data?.reply) throw new Error(data?.error || "MedBuddy did not return a response.");
      setMessages(old => [...old, { role: "assistant", text: data.reply }]);
    } catch (err) {
      const message = err?.context?.json?.error || err?.message || "Unable to connect to MedBuddy right now.";
      setNotice(message + " Please check that the MedBuddy Edge Function and server secret are configured.");
    } finally {
      setLoading(false);
      requestAnimationFrame(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
    }
  }
  function resetChat() { if (!loading) { setMessages([]); setNotice(""); } }

  return <section className="medbuddy-page">
    <style>{`
      .medbuddy-page{color:#172b45;max-width:1180px;margin:0 auto}
      .mb-hero{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:27px 30px;border-radius:22px;background:linear-gradient(120deg,#0d2342,#123d6a 62%,#1766a0);color:#fff;margin-bottom:18px}
      .mb-hero:after{content:"";position:absolute;width:260px;height:260px;border:1px solid #ffffff20;border-radius:50%;right:100px;top:-150px;box-shadow:0 0 0 35px #ffffff08,0 0 0 70px #ffffff06}
      .mb-kicker{font-size:11px;letter-spacing:1.6px;font-weight:800;color:#a9d8ff}.mb-hero h2{font-size:29px;margin:8px 0}.mb-hero p{margin:0;color:#d5e8f8;max-width:580px;line-height:1.55}
      .mb-avatar{z-index:1;width:104px;height:104px;border-radius:27px;background:#ffffff18;border:1px solid #ffffff35;display:grid;place-items:center;flex:0 0 auto}.mb-avatar img{width:86px;height:86px;object-fit:contain}
      .mb-layout{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:17px;align-items:start}
      .mb-chat,.mb-side{background:#fff;border:1px solid #e2eaf3;border-radius:17px;box-shadow:0 8px 28px #183b5c08}
      .mb-chat-head{padding:17px 20px;border-bottom:1px solid #edf1f6;display:flex;align-items:center;justify-content:space-between;gap:12px}.mb-chat-head strong{display:block}.mb-chat-head small{color:#7b8ba0}.mb-online{font-size:11px;color:#9a5b14;background:#fff5e5;padding:6px 9px;border-radius:20px;font-weight:700}
      .mb-context{display:grid;grid-template-columns:1fr 1fr 150px;gap:10px;padding:14px 18px;background:#f8fafd;border-bottom:1px solid #edf1f6}
      .mb-context label{font-size:11px;font-weight:700;color:#687a90;display:grid;gap:6px}.mb-context select{width:100%;box-sizing:border-box;border:1px solid #dce5ef;border-radius:9px;padding:9px;background:white;color:#233b58;font:inherit}
      .mb-messages{min-height:275px;max-height:440px;overflow:auto;padding:20px;display:flex;flex-direction:column;gap:13px}
      .mb-welcome{margin:auto;text-align:center;max-width:490px;padding:16px}.mb-welcome-icon{width:54px;height:54px;border-radius:17px;background:#eaf3ff;color:#2466a0;display:grid;place-items:center;margin:0 auto 12px}.mb-welcome h3{margin:0 0 7px;color:#193858}.mb-welcome p{color:#7a899b;font-size:13px;line-height:1.55;margin:0}
      .mb-bubble{max-width:82%;padding:12px 15px;border-radius:14px;line-height:1.55;font-size:14px;white-space:pre-wrap}.mb-bubble.user{align-self:flex-end;background:#eaf3ff;color:#173b62;border-bottom-right-radius:4px}.mb-bubble.assistant{align-self:flex-start;background:#f3f6fa;color:#5c6d81;border-bottom-left-radius:4px}
      .mb-composer{border-top:1px solid #edf1f6;padding:15px 17px}.mb-composer form{display:flex;gap:9px}.mb-composer input{min-width:0;flex:1;border:1px solid #dce5ef;border-radius:11px;padding:13px;font:inherit;outline:none}.mb-composer input:focus{border-color:#5592c4;box-shadow:0 0 0 3px #5592c41c}.mb-send:disabled{opacity:.55;cursor:not-allowed}.mb-send{border:0;border-radius:11px;background:#155b94;color:#fff;padding:0 17px;display:flex;align-items:center;gap:7px;font-weight:700;cursor:pointer}.mb-note{font-size:11px;color:#8997a8;margin:9px 2px 0}
      .mb-side{padding:17px}.mb-side h3{font-size:14px;margin:0 0 12px;color:#203c5c}.mb-prompt{display:flex;width:100%;gap:10px;align-items:center;text-align:left;border:1px solid #e8eef5;background:#fff;border-radius:11px;padding:11px;margin:8px 0;cursor:pointer;color:#294763}.mb-prompt:hover{border-color:#a8c5df;background:#f8fbff}.mb-prompt svg{color:#3475ac;flex:0 0 auto}.mb-prompt span{font-size:12px;font-weight:700}.mb-prompt small{display:block;color:#8795a6;font-weight:400;margin-top:3px}
      .mb-trust{margin-top:14px;padding:12px;border-radius:11px;background:#f3f8fd;color:#5c7188;font-size:11px;line-height:1.5}.mb-trust b{display:flex;align-items:center;gap:6px;color:#2b5d86;margin-bottom:4px}
      @media(max-width:850px){.mb-layout{grid-template-columns:1fr}.mb-side{order:2}.mb-context{grid-template-columns:1fr 1fr}.mb-context label:last-child{grid-column:1/-1}}
      @media(max-width:560px){.mb-hero{padding:22px 18px}.mb-hero h2{font-size:23px}.mb-avatar{width:72px;height:72px}.mb-avatar img{width:62px;height:62px}.mb-context{grid-template-columns:1fr}.mb-context label:last-child{grid-column:auto}.mb-bubble{max-width:94%}.mb-send span{display:none}}
    `}</style>
    <header className="mb-hero">
      <div><div className="mb-kicker">HOLOS MEDEDU • AI LEARNING COMPANION</div><h2>Learn with MedBuddy</h2><p>Your focused medical learning companion for concepts, revision, MCQs and clinical understanding.</p></div>
      <div className="mb-avatar"><img src={medBuddyImage} alt="MedBuddy"/></div>
    </header>
    <div className="mb-layout">
      <div className="mb-chat">
        <div className="mb-chat-head"><div><strong>MedBuddy Tutor</strong><small>Course-aware medical academic support</small></div><span className="mb-online" style={supabaseReady ? {color:"#176b48",background:"#e9f8f0"} : undefined}>{supabaseReady ? "Secure AI endpoint" : "Backend not configured"}</span></div>
        <div className="mb-context">
          <label>COURSE<select value={course} onChange={e=>setCourse(e.target.value)}><option>{courseName}</option>{courses.filter(c=>c.name!==courseName).map(c=><option key={c.id}>{c.name}</option>)}</select></label>
          <label>SUBJECT<select value={subject} onChange={e=>setSubject(e.target.value)}>{(subjectNames.length?subjectNames:["Anatomy","Physiology","Biochemistry","Microbiology","Pathology","Electrotherapy","Exercise Therapy"]).map(x=><option key={x}>{x}</option>)}</select></label>
          <label>EXPLANATION LANGUAGE<select value={language} onChange={e=>setLanguage(e.target.value)}><option>Hinglish</option><option>English</option><option>Hindi</option></select></label>
        </div>
        <div className="mb-messages">
          {!messages.length && <div className="mb-welcome"><div className="mb-welcome-icon"><Sparkles size={25}/></div><h3>What are we learning today?</h3><p>Ask a question from your selected course and subject. MedBuddy is designed for medical and allied-health academic learning.</p></div>}
          {messages.map((m,i)=><div className={"mb-bubble "+m.role} key={i}>{m.text}</div>)}
          {loading && <div className="mb-bubble assistant" role="status">MedBuddy is thinking…</div>}
          <div ref={messagesEndRef}/>
        </div>
        {notice && <div style={{margin:"0 18px 12px",padding:"11px 13px",background:"#fff7e9",border:"1px solid #f2dfb9",borderRadius:10,color:"#80551b",fontSize:12}}>{notice}</div>}
        <div className="mb-composer"><form onSubmit={sendQuestion}><input value={question} onChange={e=>setQuestion(e.target.value)} placeholder={"Ask MedBuddy about "+subject+"..."} aria-label="Ask MedBuddy"/><button className="mb-send" type="submit" disabled={loading || !question.trim()}><Send size={16}/><span>{loading ? "Thinking…" : "Send"}</span></button></form><div className="mb-note">Academic learning support only. Verify clinical decisions with qualified faculty and current references.</div></div>
      </div>
      <aside className="mb-side"><h3>Start with a quick action</h3>{quickPrompts.map(p=>{const Icon=p.icon;return <button className="mb-prompt" key={p.title} onClick={()=>setQuestion(p.prompt)}><Icon size={18}/><span>{p.title}<small>{p.title==="Practice MCQs"?"Exam-style questions":p.title==="Clinical concepts"?"Applied understanding":"Study support"}</small></span></button>})}
        <div className="mb-trust"><b><ShieldCheck size={15}/> Responsible learning</b>MedBuddy will be configured for academic explanations, not diagnosis or treatment. AI-generated content must be checked against course materials.</div>
        <button className="mb-prompt" onClick={resetChat} disabled={loading}><RotateCcw size={17}/><span>Clear conversation</span></button>
      </aside>
    </div>
  </section>;
}

import React, { useMemo, useState } from "react";
import SoloQuiz from "./SoloQuiz";
import MultiplayerArena from "./MultiplayerArena";
import { Activity, Brain, Crown, Dices, Gamepad2, GraduationCap, Languages, LockKeyhole, Swords, Trophy, Zap } from "lucide-react";
import "./medgames.css";

const modes = [
  { title: "Multiplayer Battle", detail: "Create a private room and compete live with another HOLOS learner.", icon: Swords, status: "Free beta · Live rooms", tone: "violet", action: "multiplayer" },
  { title: "Solo Practice", detail: "Train at your own pace and build subject confidence.", icon: Brain, status: "Playable now", tone: "blue", action: "solo" },
  { title: "Anatomy Arena", detail: "Identify structures through interactive 3D challenges.", icon: Activity, status: "In development", tone: "cyan" },
  { title: "Daily Challenge", detail: "A short daily knowledge challenge to keep your streak alive.", icon: Zap, status: "Coming next", tone: "amber" }
];

export default function MedGamesHome({ profile, course }) {
  const [language, setLanguage] = useState("English");
  const [screen, setScreen] = useState("home");
  const playerName = profile?.full_name?.trim() || "Medical Explorer";
  const courseName = course?.name || "Your medical course";
  const initials = useMemo(() => playerName.split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase(), [playerName]);

  if (screen === "solo") return <div className="medgames-page"><SoloQuiz onExit={() => setScreen("home")} language={language} /></div>;
  if (screen === "multiplayer") return <div className="medgames-page"><MultiplayerArena profile={profile} onExit={() => setScreen("home")} /></div>;

  return <div className="medgames-page">
    <section className="mg-hero">
      <div className="mg-hero-copy">
        <span className="mg-kicker"><Gamepad2 size={15}/> THE MEDICAL KNOWLEDGE ARENA</span>
        <h2>Learn. Play. <span>Compete.</span></h2>
        <p>Turn your medical knowledge into an adventure. Practice concepts, challenge your friends and grow with every game.</p>
        <div className="mg-hero-actions">
          <span className="mg-coming"><Brain size={14}/> Solo Practice is now playable</span>
          <span className="mg-language"><Languages size={15}/><select aria-label="Game language" value={language} onChange={e => setLanguage(e.target.value)}><option>English</option><option>हिन्दी</option></select></span>
        </div>
      </div>
      <div className="mg-hero-art" aria-hidden="true">
        <div className="mg-orbit mg-orbit-one"/><div className="mg-orbit mg-orbit-two"/>
        <div className="mg-game-emblem"><Gamepad2 size={66} strokeWidth={1.35}/></div>
        <span className="mg-float mg-float-one"><Brain size={21}/></span><span className="mg-float mg-float-two"><Trophy size={21}/></span>
        <span className="mg-float mg-float-three"><Dices size={20}/></span>
      </div>
      <div className="mg-brand-stamp">HOLOS <b>MedGames</b><small>LEARN • PLAY • COMPETE • MASTER</small></div>
    </section>

    <section className="mg-welcome-row">
      <div className="mg-player">
        <div className="mg-avatar">{initials}</div>
        <div><span>PLAYER PROFILE</span><h3>Welcome, {playerName}</h3><p>{courseName}</p></div>
      </div>
      <div className="mg-status"><span className="mg-status-dot"/> Phase 1 · Foundation</div>
    </section>

    <div className="mg-section-heading"><div><span>CHOOSE YOUR EXPERIENCE</span><h2>Game modes</h2></div><p>More ways to master medical science are on the way.</p></div>
    <div className="mg-mode-grid">
      {modes.map(({ title, detail, icon: Icon, status, tone }) => <article className={`mg-mode-card ${tone}`} key={title}>
        <div className="mg-mode-top"><span className="mg-mode-icon"><Icon size={23}/></span><span className="mg-mode-status">{status}</span></div>
        <h3>{title}</h3><p>{detail}</p><button type="button" disabled={!status || !modes.find(m => m.title === title)?.action} onClick={() => setScreen(modes.find(m => m.title === title)?.action)} aria-label={`${title} ${status}`}>{modes.find(m => m.title === title)?.action === "solo" ? "Start practice" : modes.find(m => m.title === title)?.action === "multiplayer" ? "Enter arena" : "Coming soon"}</button>
      </article>)}
    </div>

    <section className="mg-roadmap">
      <div className="mg-roadmap-icon"><Crown size={24}/></div>
      <div><span>YOUR JOURNEY STARTS HERE</span><h3>Build knowledge. Earn your place.</h3><p>Live private-room multiplayer is now available in free beta. XP, achievements, leaderboards and public matchmaking are planned next.</p></div>
      <div className="mg-roadmap-pill"><GraduationCap size={16}/> Built for medical learners</div>
    </section>
    <p className="mg-footnote">Solo Practice uses a starter question bank. Multiplayer private rooms use Supabase Realtime and require Realtime to be enabled in the existing Supabase project. This is an early beta; scores are client-reported and are not yet suitable for ranked rewards.</p>
  </div>;
}

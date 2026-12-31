import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Copy, LoaderCircle, Radio, Swords, Users, Wifi, WifiOff, Mic, MicOff, MessageCircle, Send, Volume2, VolumeX } from "lucide-react";
import { supabase, supabaseReady } from "../supabase";
import { secureMatchAction } from "./secureMatchApi";
import "./multiplayer.css";

const QUESTIONS = [
  { subject: "Anatomy", question: "Which bone forms the forehead?", options: ["Parietal", "Frontal", "Temporal", "Occipital"], explanation: "The frontal bone forms the forehead and contributes to the roof of the orbits." },
  { subject: "Physiology", question: "What is the normal pacemaker of the heart?", options: ["AV node", "Bundle of His", "SA node", "Purkinje fibres"], explanation: "The sinoatrial (SA) node normally initiates the cardiac impulse." },
  { subject: "Biochemistry", question: "Which molecule is the immediate energy currency of the cell?", options: ["DNA", "ATP", "RNA", "Glucose"], explanation: "ATP transfers usable chemical energy for many cellular processes." },
  { subject: "Microbiology", question: "Which structure is found in bacterial cells but not in human cells?", options: ["Ribosome", "Cell membrane", "Peptidoglycan cell wall", "Cytoplasm"], explanation: "Most bacteria have a peptidoglycan cell wall; human cells do not." },
  { subject: "Pathology", question: "What does the term ‘oedema’ describe?", options: ["Tissue swelling from excess fluid", "Low blood glucose", "Reduced bone density", "Increased red cell count"], explanation: "Oedema is the abnormal accumulation of fluid in interstitial tissues." }
];

function makeRoomCode() { return Math.random().toString(36).slice(2, 8).toUpperCase(); }

export default function MultiplayerArena({ profile, onExit }) {
  const [mode, setMode] = useState("menu");
  const [roomCode, setRoomCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [players, setPlayers] = useState([]);
  const [connection, setConnection] = useState("idle");
  const [message, setMessage] = useState("");
  const [isHost, setIsHost] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [serverQuestion, setServerQuestion] = useState(null);
  const [questionOrder, setQuestionOrder] = useState(() => QUESTIONS.map((_, index) => index));
  const [settings, setSettings] = useState({ battleMode: "ffa", maxPlayers: 8, teamCount: 2, teamAssignment: "auto", subject: "All Subjects", questionCount: 5, timerSeconds: 15, difficulty: "Mixed" });
  const [teams, setTeams] = useState({});
  const [selected, setSelected] = useState(null);
  const [answerResult, setAnswerResult] = useState(null);
  const [scores, setScores] = useState({});
  const [seconds, setSeconds] = useState(15);
  const [finished, setFinished] = useState(false);
  const [matchHistory, setMatchHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem("holos_medgames_match_history") || "[]"); }
    catch { return []; }
  });
  const [deadlineAt, setDeadlineAt] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatDraft, setChatDraft] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [speakerEnabled, setSpeakerEnabled] = useState(true);
  const [speakerVolume, setSpeakerVolume] = useState(1);
  const [audioInputs, setAudioInputs] = useState([]);
  const [selectedAudioInputId, setSelectedAudioInputId] = useState("default");
  const [audioDeviceBusy, setAudioDeviceBusy] = useState(false);
  const [voiceNetwork, setVoiceNetwork] = useState("Not connected");
  const voiceEnabledRef = useRef(false);
  const reconnectTimersRef = useRef(new Map());
  const [voiceStatus, setVoiceStatus] = useState("Voice off");
  const [voicePeerStates, setVoicePeerStates] = useState({});
  const localStreamRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const remoteAudioRef = useRef(new Map());
  const pendingIceCandidatesRef = useRef(new Map());
  const voiceStartingRef = useRef(false);
  const channelRef = useRef(null);
  const timerRef = useRef(null);
  const deadlineRef = useRef(null);
  // Difference between server clock and this device clock (milliseconds).
  const serverClockOffsetRef = useRef(0);
  const advanceLockRef = useRef(false);
  const startLockRef = useRef(false);
  const userIdRef = useRef(null);
  const secureMatchIdRef = useRef(null);
  const secureQuestionOrderRef = useRef(null);
  const matchSavedRef = useRef(false);
  const matchStartedAtRef = useRef(null);
  const playerName = profile?.full_name?.trim() || "Medical Explorer";
  const currentQuestion = serverQuestion ? { subject: serverQuestion.subject, question: serverQuestion.prompt, options: serverQuestion.options || [], explanation: serverQuestion.explanation || "" } : (QUESTIONS[questionOrder[questionIndex] ?? questionIndex] || QUESTIONS[0]);
  const myScore = scores[userIdRef.current] || 0;

  async function refreshAudioInputs() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter(device => device.kind === "audioinput");
      setAudioInputs(inputs.map((device, index) => ({
        deviceId: device.deviceId || "default",
        label: device.label || `Microphone ${index + 1}`,
      })));
      if (inputs.length && !inputs.some(device => device.deviceId === selectedAudioInputId)) {
        setSelectedAudioInputId(inputs[0].deviceId || "default");
      }
    } catch (error) {
      console.warn("Could not list microphone devices", error);
    }
  }

  useEffect(() => {
    if (!voiceEnabled) return;
    refreshAudioInputs();
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;
    const onDeviceChange = () => refreshAudioInputs();
    mediaDevices.addEventListener("devicechange", onDeviceChange);
    return () => mediaDevices.removeEventListener("devicechange", onDeviceChange);
  }, [voiceEnabled]);

  function syncServerClock(snapshot) {
    const serverNow = snapshot?.serverNow ? new Date(snapshot.serverNow).getTime() : NaN;
    if (Number.isFinite(serverNow)) {
      // Estimate the offset at response receipt; round-trip latency is small
      // compared with device clock drift and is refreshed on every snapshot.
      serverClockOffsetRef.current = serverNow - Date.now();
    }
  }

  function getServerNow() {
    return Date.now() + serverClockOffsetRef.current;
  }

  const playerList = useMemo(() => players.map(player => ({ ...player, score: scores[player.user_id] || 0 })), [players, scores]);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (channelRef.current) supabase?.removeChannel(channelRef.current);
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    peerConnectionsRef.current.forEach(pc => pc.close());
    peerConnectionsRef.current.clear();
    reconnectTimersRef.current.forEach(timer => clearTimeout(timer));
    reconnectTimersRef.current.clear();
    remoteAudioRef.current.forEach(audio => { audio.srcObject = null; audio.remove(); });
    remoteAudioRef.current.clear();
  }, []);

  // Phase 6: load the signed-in player's cloud match history. Local history
  // remains as a fallback if the migration has not yet been applied.
  useEffect(() => {
    let cancelled = false;
    async function loadCloudHistory() {
      if (!supabaseReady || !supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data, error } = await supabase
        .from("medgames_match_history")
        .select("id, match_id, played_at, room_code, battle_mode, subject, question_count, score, result")
        .eq("user_id", user.id)
        .order("played_at", { ascending: false })
        .limit(20);
      if (error || cancelled || !data) return;
      const cloudRecords = data.map(row => ({
        id: row.match_id, playedAt: row.played_at, roomCode: row.room_code,
        mode: row.battle_mode, subject: row.subject, questionCount: row.question_count,
        myScore: row.score, result: row.result, source: "cloud"
      }));
      setMatchHistory(cloudRecords);
      try { localStorage.setItem("holos_medgames_match_history", JSON.stringify(cloudRecords)); } catch {}
    }
    loadCloudHistory();
    return () => { cancelled = true; };
  }, []);

  async function connectToRoom(code, host) {
    if (!supabaseReady || !supabase) {
      setMessage("Supabase is not configured. Add the existing VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your local environment.");
      return;
    }
    setConnection("connecting");
    setMessage("");
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      setConnection("idle");
      setMessage("Please sign in to HOLOS MedEdu before joining a multiplayer room.");
      return;
    }
    userIdRef.current = user.id;
    const safeCode = code.trim().toUpperCase();
    try {
      if (host) {
        const created = await secureMatchAction("create", { roomCode: safeCode, questionCount: settings.questionCount, subject: settings.subject, settings, displayName: playerName });
        secureMatchIdRef.current = created.match.id;
      } else {
        const joined = await secureMatchAction("join-by-code", { roomCode: safeCode, displayName: playerName });
        secureMatchIdRef.current = joined.match.id;
        if (joined.match.settings) setSettings(joined.match.settings);
      }
    } catch (secureError) {
      setConnection("error");
      setMessage(secureError.message || "Could not create or join secure match.");
      return;
    }
    const channel = supabase.channel(`medgames-room-${safeCode}`, {
      config: { broadcast: { self: false }, presence: { key: user.id } }
    });
    channelRef.current = channel;
    channel.on("presence", { event: "sync" }, () => {
      const state = channel.presenceState();
      // Supabase Presence can contain multiple metas for the same user (for example,
      // when the same account is open in two tabs). Keep one entry per user_id.
      const uniquePlayers = new Map();
      Object.values(state).flat().forEach((p) => {
        if (p.user_id && !uniquePlayers.has(p.user_id)) {
          uniquePlayers.set(p.user_id, {
            user_id: p.user_id,
            name: p.name,
            joined_at: p.joined_at,
          });
        }
      });
      const nextPlayers = [...uniquePlayers.values()].sort((a, b) =>
        (a.joined_at || "").localeCompare(b.joined_at || "")
      );
      if (nextPlayers.length > 8 && userIdRef.current && !nextPlayers.slice(0, 8).some(p => p.user_id === userIdRef.current)) {
        setMessage("This room already has eight players. Join another room.");
        setConnection("error");
        supabase?.removeChannel(channel);
        channelRef.current = null;
        setMode("menu");
        return;
      }
      setPlayers(nextPlayers.slice(0, 8));
      if (localStreamRef.current) nextPlayers.filter(p => p.user_id !== userIdRef.current && userIdRef.current < p.user_id).forEach(p => {
        if (!peerConnectionsRef.current.has(p.user_id)) createVoicePeer(p.user_id, true);
      });
    });
    channel.on("broadcast", { event: "lobby-settings" }, ({ payload }) => {
      if (payload?.settings) setSettings(payload.settings);
    });
    channel.on("broadcast", { event: "game-start" }, async ({ payload }) => {
      // A rematch creates a new secure match. Every player must switch to the
      // new server match ID before submitting answers or requesting state.
      if (payload?.matchId) secureMatchIdRef.current = payload.matchId;
      const deadline = payload.deadlineAt || Date.now() + (payload.settings?.timerSeconds || settings.timerSeconds || 15) * 1000;
      deadlineRef.current = deadline;
      setDeadlineAt(deadline);
      advanceLockRef.current = false;
      setScores({});
      if (payload.settings) setSettings(payload.settings);
      if (payload.teams) setTeams(payload.teams);
      try {
        if (secureMatchIdRef.current) {
          const snapshot = await secureMatchAction("state", { matchId: secureMatchIdRef.current });
          syncServerClock(snapshot);
          const count = Number(snapshot.match?.questionCount || payload.questionCount || payload.settings?.questionCount || settings.questionCount);
          setQuestionOrder(Array.from({ length: count }, (_, index) => index));
          setServerQuestion(snapshot.question || null);
          setQuestionIndex(Number(snapshot.match?.questionIndex ?? payload.questionIndex ?? 0));
          if (snapshot.match?.deadlineAt) {
            const serverDeadline = new Date(snapshot.match.deadlineAt).getTime();
            deadlineRef.current = serverDeadline;
            setDeadlineAt(serverDeadline);
          }
        }
      } catch (syncError) {
        setMessage(syncError.message || "Could not sync the new match with the server.");
      }
      setSelected(null);
      setAnswerResult(null);
      setFinished(false);
      setMode("playing");
      setSeconds(Math.max(0, Math.ceil((deadlineRef.current - getServerNow()) / 1000)));
    });
    channel.on("broadcast", { event: "next-question" }, async () => {
      // Broadcast is only a notification. The server snapshot is authoritative
      // for question index, question content, and timer deadline.
      try {
        if (!secureMatchIdRef.current) return;
        const snapshot = await secureMatchAction("state", { matchId: secureMatchIdRef.current });
        syncServerClock(snapshot);
        const serverMatch = snapshot.match;
        if (!serverMatch) throw new Error("The server did not return the match state.");
        const serverIndex = Number(serverMatch.questionIndex ?? 0);
        const serverDeadline = serverMatch.deadlineAt ? new Date(serverMatch.deadlineAt).getTime() : null;
        setQuestionIndex(serverIndex);
        setServerQuestion(snapshot.question || null);
        if (serverDeadline && Number.isFinite(serverDeadline)) {
          deadlineRef.current = serverDeadline;
          setDeadlineAt(serverDeadline);
          setSeconds(Math.max(0, Math.ceil((serverDeadline - getServerNow()) / 1000)));
        }
        setSelected(snapshot.myAnswer ? snapshot.myAnswer.selected_option : null);
        setAnswerResult(snapshot.myAnswer ? {
          correct: snapshot.myAnswer.is_correct,
          points: snapshot.myAnswer.points,
          selectedOption: snapshot.myAnswer.selected_option
        } : null);
        if (serverMatch.status === "finished") setFinished(true);
      } catch (syncError) {
        setMessage(syncError.message || "Could not load the next question.");
      } finally {
        advanceLockRef.current = false;
      }
    });
    channel.on("broadcast", { event: "team-assignment" }, ({ payload }) => {
      if (payload?.teams) setTeams(payload.teams);
    });
    channel.on("broadcast", { event: "score" }, ({ payload }) => {
      setScores(prev => ({ ...prev, [payload.userId]: payload.score }));
    });
    channel.on("broadcast", { event: "state-changed" }, async () => {
      try {
        if (!secureMatchIdRef.current) return;
        const snapshot = await secureMatchAction("state", { matchId: secureMatchIdRef.current });
        syncServerClock(snapshot);
        const serverMatch = snapshot.match;
        setPlayers((snapshot.players || []).map(p => ({
          user_id: p.user_id, name: p.display_name, joined_at: p.joined_at
        })));
        setScores(Object.fromEntries((snapshot.players || []).map(p => [p.user_id, p.score || 0])));
        setSettings(serverMatch.settings || settings);
        setQuestionIndex(serverMatch.questionIndex || 0);
        setServerQuestion(snapshot.question || null);
        if (serverMatch.deadlineAt) {
          const deadline = new Date(serverMatch.deadlineAt).getTime();
          deadlineRef.current = deadline;
          setDeadlineAt(deadline);
          setSeconds(Math.max(0, Math.ceil((deadline - getServerNow()) / 1000)));
        }
        if (snapshot.myAnswer) {
          setSelected(snapshot.myAnswer.selected_option);
          setAnswerResult({ correct: snapshot.myAnswer.is_correct, points: snapshot.myAnswer.points, selectedOption: snapshot.myAnswer.selected_option });
        }
        if (serverMatch.status === "finished") setFinished(true);
        if (serverMatch.status === "active") setMode("playing");
      } catch (stateError) {
        setMessage(stateError.message || "Could not refresh authoritative match state.");
      }
    });
    channel.on("broadcast", { event: "match-finished" }, () => setFinished(true));
    channel.on("broadcast", { event: "room-chat" }, ({ payload }) => {
      if (!payload?.id || payload.userId === user.id) return;
      setChatMessages(prev => [...prev.slice(-99), payload]);
    });
    channel.on("broadcast", { event: "voice-state" }, ({ payload }) => {
      if (!payload?.userId || payload.userId === user.id) return;
      setVoicePeerStates(prev => ({
        ...prev,
        [payload.userId]: { enabled: Boolean(payload.enabled), muted: Boolean(payload.muted), updatedAt: Date.now() }
      }));
      if (payload.enabled && localStreamRef.current && user.id < payload.userId && !peerConnectionsRef.current.has(payload.userId)) {
        createVoicePeer(payload.userId, true);
      }
      if (!payload.enabled) {
        const pc = peerConnectionsRef.current.get(payload.userId);
        if (pc) { pc.close(); peerConnectionsRef.current.delete(payload.userId); }
        const audio = remoteAudioRef.current.get(payload.userId);
        if (audio) { audio.srcObject = null; audio.remove(); remoteAudioRef.current.delete(payload.userId); }
        pendingIceCandidatesRef.current.delete(payload.userId);
      }
    });
    channel.on("broadcast", { event: "voice-ready" }, ({ payload }) => {
      if (payload?.userId && localStreamRef.current && user.id < payload.userId && !peerConnectionsRef.current.has(payload.userId)) createVoicePeer(payload.userId, true);
    });
    channel.on("broadcast", { event: "voice-signal" }, async ({ payload }) => {
      if (!payload || payload.to !== user.id || !payload.from) return;
      try {
        let pc = peerConnectionsRef.current.get(payload.from);
        if (!pc && localStreamRef.current) pc = createVoicePeer(payload.from, false);
        if (!pc) return;
        if (payload.description) {
          await pc.setRemoteDescription(payload.description);
          const queued = pendingIceCandidatesRef.current.get(payload.from) || [];
          for (const candidate of queued) {
            try { await pc.addIceCandidate(candidate); } catch (iceError) { console.warn("Queued ICE candidate rejected", iceError); }
          }
          pendingIceCandidatesRef.current.delete(payload.from);
          if (payload.description.type === "offer") {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            const sendStatus = await channel.send({ type: "broadcast", event: "voice-signal", payload: { from: user.id, to: payload.from, description: pc.localDescription } });
            if (sendStatus !== "ok") throw new Error(`Voice answer signalling failed (${sendStatus}).`);
          }
        } else if (payload.candidate) {
          if (pc.remoteDescription) await pc.addIceCandidate(payload.candidate);
          else {
            const queue = pendingIceCandidatesRef.current.get(payload.from) || [];
            queue.push(payload.candidate);
            pendingIceCandidatesRef.current.set(payload.from, queue);
          }
        }
      } catch (voiceError) { console.warn("Voice signalling issue", voiceError); }
    });
    const status = await new Promise(resolve => {
      channel.subscribe(async state => {
        if (state === "SUBSCRIBED") {
          await channel.track({ user_id: user.id, name: playerName, joined_at: new Date().toISOString() });
          resolve("SUBSCRIBED");
        } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") resolve(state);
      });
    });
    if (status !== "SUBSCRIBED") {
      setConnection("error");
      setMessage(`Could not connect to room (${status}). Check that Supabase Realtime is enabled for this project.`);
      return;
    }
    setRoomCode(safeCode);
    setIsHost(host);
    setMode("lobby");
    setConnection("connected");
    setMessage(host ? "Room created. Share the code with your players." : "Connected. Waiting for the host to start the match.");
    if (host) {
      await channel.send({ type: "broadcast", event: "lobby-settings", payload: { settings } });
    }
  }

  function createVoicePeer(remoteUserId, shouldOffer = false) {
    const existing = peerConnectionsRef.current.get(remoteUserId);
    if (existing && existing.connectionState !== "closed" && existing.signalingState !== "closed") return existing;
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      iceCandidatePoolSize: 4,
    });
    localStreamRef.current?.getTracks().forEach(track => pc.addTrack(track, localStreamRef.current));
    pc.onicecandidate = async event => {
      if (!event.candidate || !channelRef.current) return;
      try {
        const status = await channelRef.current.send({
          type: "broadcast", event: "voice-signal",
          payload: { from: userIdRef.current, to: remoteUserId, candidate: event.candidate },
        });
        if (status !== "ok") console.warn("ICE candidate broadcast failed", status);
      } catch (err) { console.warn("ICE candidate send failed", err); }
    };
    pc.ontrack = event => {
      let audio = remoteAudioRef.current.get(remoteUserId);
      if (!audio) {
        audio = document.createElement("audio");
        audio.autoplay = true;
        audio.playsInline = true;
        audio.setAttribute("aria-label", "Remote player voice");
        document.body.appendChild(audio);
        remoteAudioRef.current.set(remoteUserId, audio);
      }
      audio.srcObject = event.streams?.[0] || new MediaStream([event.track]);
      audio.muted = !speakerEnabled;
      audio.volume = speakerVolume;
      audio.play().catch(() => setVoiceStatus("Voice connected. Tap the speaker button if audio is blocked by your browser."));
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        setVoiceStatus("Voice connected");
        setVoiceNetwork("Connected");
        const retryTimer = reconnectTimersRef.current.get(remoteUserId);
        if (retryTimer) clearTimeout(retryTimer);
        reconnectTimersRef.current.delete(remoteUserId);
        setVoicePeerStates(prev => ({ ...prev, [remoteUserId]: { ...(prev[remoteUserId] || {}), connected: true } }));
      }
      else if (pc.connectionState === "connecting") {
        setVoiceStatus("Connecting voice…");
        setVoicePeerStates(prev => ({ ...prev, [remoteUserId]: { ...(prev[remoteUserId] || {}), connected: false } }));
      }
      else if (pc.connectionState === "failed") {
        setVoiceStatus("Voice connection failed. Attempting to reconnect…");
        setVoiceNetwork("Reconnecting");
        if (userIdRef.current < remoteUserId && voiceEnabledRef.current && !reconnectTimersRef.current.has(remoteUserId)) {
          const retryTimer = window.setTimeout(() => {
            reconnectTimersRef.current.delete(remoteUserId);
            if (!voiceEnabledRef.current || !channelRef.current) return;
            const old = peerConnectionsRef.current.get(remoteUserId);
            if (old) { old.close(); peerConnectionsRef.current.delete(remoteUserId); }
            createVoicePeer(remoteUserId, true);
          }, 1800);
          reconnectTimersRef.current.set(remoteUserId, retryTimer);
        }
        pc.close();
        peerConnectionsRef.current.delete(remoteUserId);
        const audio = remoteAudioRef.current.get(remoteUserId);
        if (audio) { audio.srcObject = null; audio.remove(); remoteAudioRef.current.delete(remoteUserId); }
      } else if (pc.connectionState === "disconnected") {
        setVoiceStatus("Voice temporarily disconnected. Trying to recover…");
        setVoiceNetwork("Reconnecting");
        if (!reconnectTimersRef.current.has(remoteUserId) && userIdRef.current < remoteUserId) {
          const retryTimer = window.setTimeout(() => {
            reconnectTimersRef.current.delete(remoteUserId);
            if (!voiceEnabledRef.current || !channelRef.current) return;
            const old = peerConnectionsRef.current.get(remoteUserId);
            if (old && old.connectionState !== "connected") { old.close(); peerConnectionsRef.current.delete(remoteUserId); }
            createVoicePeer(remoteUserId, true);
          }, 1800);
          reconnectTimersRef.current.set(remoteUserId, retryTimer);
        }
        setVoicePeerStates(prev => ({ ...prev, [remoteUserId]: { ...(prev[remoteUserId] || {}), connected: false } }));
      }
    };
    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") setVoiceNetwork("Good");
      else if (pc.iceConnectionState === "checking") setVoiceNetwork("Checking");
      else if (pc.iceConnectionState === "failed") { setVoiceNetwork("Poor · relay may be needed"); setVoiceStatus("Voice network path failed. A TURN relay may be required on this network."); }
    };
    peerConnectionsRef.current.set(remoteUserId, pc);
    if (shouldOffer) {
      pc.createOffer()
        .then(offer => pc.setLocalDescription(offer))
        .then(async () => {
          const status = await channelRef.current?.send({
            type: "broadcast", event: "voice-signal",
            payload: { from: userIdRef.current, to: remoteUserId, description: pc.localDescription },
          });
          if (status !== "ok") throw new Error(`Voice offer signalling failed (${status}).`);
        })
        .catch(err => {
          console.warn("Voice offer failed", err);
          setVoiceStatus(err.message || "Could not start voice connection.");
        });
    }
    return pc;
  }

  async function toggleVoice() {
    if (voiceStartingRef.current) return;
    if (voiceEnabled) {
      await channelRef.current?.send({ type: "broadcast", event: "voice-state", payload: { userId: userIdRef.current, enabled: false, muted: false } });
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
      peerConnectionsRef.current.forEach(pc => pc.close()); peerConnectionsRef.current.clear();
      remoteAudioRef.current.forEach(audio => { audio.srcObject = null; audio.remove(); });
      remoteAudioRef.current.clear();
      pendingIceCandidatesRef.current.clear();
      voiceEnabledRef.current = false;
      reconnectTimersRef.current.forEach(timer => clearTimeout(timer)); reconnectTimersRef.current.clear();
      setVoiceEnabled(false); setVoiceMuted(false); setVoiceStatus("Voice off"); setVoiceNetwork("Not connected");
      return;
    }
    voiceStartingRef.current = true;
    try {
      if (!channelRef.current || connection !== "connected") throw new Error("Join a multiplayer room before enabling voice chat.");
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone access is not supported in this browser or page context.");
      const audio = { echoCancellation: true, noiseSuppression: true };
      if (selectedAudioInputId && selectedAudioInputId !== "default") audio.deviceId = { exact: selectedAudioInputId };
      const stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
      localStreamRef.current = stream;
      await refreshAudioInputs();
      stream.getAudioTracks().forEach(track => { track.enabled = true; });
      voiceEnabledRef.current = true;
      setVoiceEnabled(true); setVoiceMuted(false); setVoiceStatus("Microphone ready. Connecting to players…"); setVoiceNetwork("Connecting");
      const voiceStateStatus = await channelRef.current.send({ type: "broadcast", event: "voice-state", payload: { userId: userIdRef.current, enabled: true, muted: false } });
      if (voiceStateStatus !== "ok") throw new Error(`Could not share voice status (${voiceStateStatus}).`);
      const readyStatus = await channelRef.current.send({ type: "broadcast", event: "voice-ready", payload: { userId: userIdRef.current } });
      if (readyStatus !== "ok") throw new Error(`Could not announce voice availability (${readyStatus}).`);
      // Mesh voice is suitable for small rooms (up to 8 players). Initiator is
      // deterministic so each pair creates exactly one offer.
      players.filter(p => p.user_id !== userIdRef.current).forEach(p => {
        if (userIdRef.current < p.user_id) createVoicePeer(p.user_id, true);
      });
    } catch (voiceError) {
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
      voiceEnabledRef.current = false;
      setVoiceEnabled(false);
      setVoiceStatus(voiceError.message || "Microphone permission denied"); setVoiceNetwork("Not connected");
    } finally {
      voiceStartingRef.current = false;
    }
  }

  async function changeAudioInput(deviceId) {
    if (!deviceId || deviceId === selectedAudioInputId) return;
    if (!voiceEnabled || !navigator.mediaDevices?.getUserMedia) {
      setSelectedAudioInputId(deviceId);
      return;
    }
    setAudioDeviceBusy(true);
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId === "default" ? undefined : { exact: deviceId },
          echoCancellation: true,
          noiseSuppression: true,
        },
        video: false,
      });
      const nextTrack = nextStream.getAudioTracks()[0];
      if (!nextTrack) throw new Error("The selected microphone did not provide an audio track.");
      nextTrack.enabled = !voiceMuted;
      const previousStream = localStreamRef.current;
      const replacements = [];
      peerConnectionsRef.current.forEach(pc => {
        pc.getSenders().filter(sender => sender.track?.kind === "audio").forEach(sender => {
          replacements.push(sender.replaceTrack(nextTrack));
        });
      });
      await Promise.all(replacements);
      localStreamRef.current = nextStream;
      previousStream?.getTracks().forEach(track => track.stop());
      setSelectedAudioInputId(deviceId);
      setVoiceStatus("Microphone changed successfully");
      await refreshAudioInputs();
    } catch (error) {
      setVoiceStatus(error.message || "Could not switch microphone. Keeping the current device.");
      console.warn("Microphone switch failed", error);
    } finally {
      setAudioDeviceBusy(false);
    }
  }

  function toggleMute() {
    const next = !voiceMuted;
    localStreamRef.current?.getAudioTracks().forEach(track => { track.enabled = !next; });
    setVoiceMuted(next); setVoiceStatus(next ? "Microphone muted" : "Mic connected");
    void channelRef.current?.send({ type: "broadcast", event: "voice-state", payload: { userId: userIdRef.current, enabled: true, muted: next } });
  }

  function toggleSpeaker() {
    const next = !speakerEnabled;
    remoteAudioRef.current.forEach(audio => { audio.muted = !next; audio.volume = speakerVolume; });
    setSpeakerEnabled(next);
  }

  function changeSpeakerVolume(value) {
    const volume = Math.max(0, Math.min(1, Number(value)));
    setSpeakerVolume(volume);
    remoteAudioRef.current.forEach(audio => { audio.volume = volume; });
  }

  async function sendChatMessage(event) {
    event?.preventDefault();
    const text = chatDraft.trim().slice(0, 500);
    const channel = channelRef.current;
    if (!text) return;
    if (!channel || connection !== "connected") {
      setMessage("Chat is unavailable because the room connection is not active.");
      return;
    }
    const item = {
      id: `${userIdRef.current}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      userId: userIdRef.current, name: playerName, text, sentAt: new Date().toISOString(),
    };
    try {
      const status = await channel.send({ type: "broadcast", event: "room-chat", payload: item });
      if (status !== "ok") throw new Error(`Chat delivery failed (${status}).`);
      setChatMessages(prev => [...prev.slice(-99), item]);
      setChatDraft("");
    } catch (chatError) {
      setMessage(chatError.message || "Chat message could not be sent. Check your connection.");
    }
  }

  function CommunicationPanel() {
    return <section className="mg-communication" aria-label="Player communication">
      <div className="mg-comm-head"><div><MessageCircle size={17}/><b>Room chat</b><span>{players.length} players</span></div><div className="mg-voice-controls"><button type="button" onClick={toggleVoice} title={voiceEnabled ? "Turn voice off" : "Join voice chat"}>{voiceEnabled ? <Mic size={16}/> : <MicOff size={16}/>} {voiceEnabled ? "Voice on" : "Join voice"}</button>{voiceEnabled && <><button type="button" onClick={toggleMute} title={voiceMuted ? "Unmute microphone" : "Mute microphone"}>{voiceMuted ? <MicOff size={16}/> : <Mic size={16}/>}</button><button type="button" onClick={toggleSpeaker} title={speakerEnabled ? "Mute speakers" : "Enable speakers"}>{speakerEnabled ? <Volume2 size={16}/> : <VolumeX size={16}/>}</button></>}</div></div>
      <p className="mg-voice-status">{voiceStatus} · Network: {voiceNetwork} · Voice is peer-to-peer; microphone starts only when you tap Join voice.</p>
      {voiceEnabled && <label className="mg-audio-device-control">Microphone
        <select aria-label="Select microphone" value={selectedAudioInputId} disabled={audioDeviceBusy} onChange={e => changeAudioInput(e.target.value)}>
          {audioInputs.length ? audioInputs.map((device, index) => <option key={device.deviceId || index} value={device.deviceId}>{device.label}</option>) : <option value="default">Default microphone</option>}
        </select>
        {audioDeviceBusy && <small>Switching…</small>}
      </label>}
      {voiceEnabled && <label className="mg-volume-control">Speaker volume <input aria-label="Speaker volume" type="range" min="0" max="100" value={Math.round(speakerVolume * 100)} onChange={e => changeSpeakerVolume(Number(e.target.value) / 100)} /><b>{Math.round(speakerVolume * 100)}%</b></label>}
      {players.length > 1 && <div className="mg-voice-participants" aria-label="Voice participant status">
        {players.filter(player => player.user_id !== userIdRef.current).map(player => {
          const peer = voicePeerStates[player.user_id] || {};
          const label = !peer.enabled ? "Voice off" : peer.muted ? "Muted" : peer.connected ? "Connected" : "Connecting";
          return <span className={`mg-voice-participant ${peer.connected && peer.enabled ? "is-connected" : ""}`} key={player.user_id}>
            <i aria-hidden="true" />{player.name}: {label}
          </span>;
        })}
      </div>}
      <div className="mg-chat-feed" aria-live="polite">{chatMessages.length ? chatMessages.slice(-30).map(item => <div className={`mg-chat-message ${item.userId === userIdRef.current ? "mine" : ""}`} key={item.id}><b>{item.userId === userIdRef.current ? "You" : item.name}</b><span>{item.text}</span><small>{new Date(item.sentAt).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"})}</small></div>) : <p className="mg-chat-empty">Say hello to your room players.</p>}</div>
      <form className="mg-chat-form" onSubmit={sendChatMessage}><input value={chatDraft} onChange={e => setChatDraft(e.target.value)} maxLength={500} placeholder="Message your players…" aria-label="Chat message"/><button type="submit" disabled={!chatDraft.trim()} aria-label="Send message"><Send size={16}/></button></form>
    </section>;
  }

  async function leaveRoom() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (channelRef.current) await supabase?.removeChannel(channelRef.current);
    channelRef.current = null;
    localStreamRef.current?.getTracks().forEach(track => track.stop()); localStreamRef.current = null;
    peerConnectionsRef.current.forEach(pc => pc.close()); peerConnectionsRef.current.clear();
    remoteAudioRef.current.forEach(audio => { audio.srcObject = null; audio.remove(); }); remoteAudioRef.current.clear();
    pendingIceCandidatesRef.current.clear();
    setVoiceEnabled(false); setVoiceMuted(false); setVoiceStatus("Voice off"); setVoicePeerStates({}); setChatMessages([]); setChatDraft("");
    setPlayers([]); setScores({}); setQuestionIndex(0); setSelected(null); setFinished(false);
    setDeadlineAt(null); deadlineRef.current = null; advanceLockRef.current = false;
    setRoomCode(""); setConnection("idle"); setMode("menu"); setMessage(""); setIsHost(false); secureMatchIdRef.current = null; secureQuestionOrderRef.current = null;
  }

  async function updatePlayerTeam(playerId, teamName) {
    if (!isHost || mode !== "lobby") return;
    const nextTeams = { ...teams, [playerId]: teamName };
    setTeams(nextTeams);
    const status = await channelRef.current?.send({
      type: "broadcast",
      event: "team-assignment",
      payload: { teams: nextTeams },
    });
    if (status && status !== "ok") setMessage(`Team update could not be shared (${status}).`);
  }

  async function startMatch() {
    // Prevent rapid/double clicks from sending two start requests. The server
    // may have accepted the first request even if a second request reports
    // "Match is not in lobby".
    if (startLockRef.current) return;
    startLockRef.current = true;
    matchSavedRef.current = false;
    matchStartedAtRef.current = new Date().toISOString();

    try {
      if (players.length < 2) {
        setMessage("Waiting for at least one more player to join.");
        return;
      }
      if (players.length > settings.maxPlayers) {
        setMessage(`This setup allows ${settings.maxPlayers} players. Remove extra players or increase the room limit.`);
        return;
      }
      if (!secureMatchIdRef.current) throw new Error("Secure match ID is missing. Leave the room and create or join again.");

      setScores({});
      const nextTeams = {};
      if (settings.battleMode === "team") {
        if (settings.teamAssignment === "manual") {
          players.forEach((player, index) => {
            nextTeams[player.user_id] = teams[player.user_id] || `Team ${(index % settings.teamCount) + 1}`;
          });
        } else {
          const shuffledPlayers = [...players].sort(() => Math.random() - 0.5);
          shuffledPlayers.forEach((player, index) => {
            nextTeams[player.user_id] = `Team ${(index % settings.teamCount) + 1}`;
          });
        }
      }

      // Rematches get a fresh server-created match. Normal starts first check
      // the authoritative state so a retry can recover if the server already
      // transitioned the match to active.
      if (finished) {
        const rematch = await secureMatchAction("create", {
          roomCode, questionCount: settings.questionCount, subject: settings.subject,
          settings, displayName: playerName, copyPlayersFrom: secureMatchIdRef.current
        });
        secureMatchIdRef.current = rematch.match.id;
        matchSavedRef.current = false;
      }

      let authoritativeState = await secureMatchAction("state", { matchId: secureMatchIdRef.current });
      syncServerClock(authoritativeState);
      let serverStart = null;
      if (authoritativeState.match?.status !== "active") {
        if (authoritativeState.match?.status !== "lobby") {
          throw new Error(`This match cannot start from status "${authoritativeState.match?.status || "unknown"}". Leave the room and create a new one.`);
        }
        serverStart = await secureMatchAction("start", { matchId: secureMatchIdRef.current });
        authoritativeState = await secureMatchAction("state", { matchId: secureMatchIdRef.current });
        syncServerClock(authoritativeState);
      }

      if (authoritativeState.match?.status !== "active") {
        throw new Error(`Server did not activate the match (status: ${authoritativeState.match?.status || "unknown"}).`);
      }

      const totalQuestions = Number(authoritativeState.match.questionCount || settings.questionCount);
      const deadlineValue = authoritativeState.match.deadlineAt || serverStart?.deadlineAt;
      const deadline = deadlineValue ? new Date(deadlineValue).getTime() : Date.now() + settings.timerSeconds * 1000;
      setServerQuestion(authoritativeState.question || null);
      setQuestionOrder(Array.from({ length: totalQuestions }, (_, index) => index));
      deadlineRef.current = deadline;
      setDeadlineAt(deadline);
      advanceLockRef.current = false;
      setTeams(nextTeams);
      setQuestionIndex(Number(authoritativeState.match.questionIndex || 0));
      setSelected(null);
      setAnswerResult(null);
      setFinished(false);
      setSeconds(Math.max(0, Math.ceil((deadline - getServerNow()) / 1000)));
      setMode("playing");

      await channelRef.current?.send({
        type: "broadcast",
        event: "game-start",
        payload: {
          matchId: secureMatchIdRef.current,
          questionCount: totalQuestions,
          questionIndex: Number(authoritativeState.match.questionIndex || 0),
          questionOrder: Array.from({ length: totalQuestions }, (_, index) => index),
          deadlineAt: deadline,
          settings,
          teams: nextTeams
        }
      });
      setMessage("");
    } catch (secureError) {
      setMessage(secureError.message || "Secure match could not start.");
    } finally {
      startLockRef.current = false;
    }
  }

  async function submitAnswer(optionIndex) {
    if (selected !== null || finished) return;
    setSelected(optionIndex);
    try {
      const result = await secureMatchAction("answer", {
        matchId: secureMatchIdRef.current,
        selectedOption: optionIndex,
      });
      setScores(prev => ({ ...prev, [userIdRef.current]: result.score }));
      setAnswerResult(result);
      await channelRef.current?.send({ type: "broadcast", event: "state-changed", payload: {} });
    } catch (secureError) {
      setSelected(null);
      setAnswerResult(null);
      setMessage(secureError.message || "Answer was not accepted by the server.");
    }
  }

  async function nextQuestion() {
    if (advanceLockRef.current || !isHost || finished) return;
    const channel = channelRef.current;
    if (!channel) {
      setMessage("Room connection is not ready. Please reconnect and try again.");
      return;
    }

    // Lock before sending so a timer callback and a manual click cannot
    // advance the same question twice.
    advanceLockRef.current = true;
    const next = questionIndex + 1;

    try {
      const advanced = await secureMatchAction("advance", { matchId: secureMatchIdRef.current });
      if (advanced.finished) {
        setFinished(true);
        setMessage("");
        await channel.send({ type: "broadcast", event: "state-changed", payload: {} });
        return;
      }
      const authoritativeState = await secureMatchAction("state", { matchId: secureMatchIdRef.current });
      syncServerClock(authoritativeState);
      const serverMatch = authoritativeState.match;
      if (!serverMatch) throw new Error("The server did not return the updated match state.");
      const authoritativeIndex = Number(serverMatch.questionIndex ?? next);
      const deadlineValue = serverMatch.deadlineAt || advanced.deadlineAt;
      const authoritativeDeadline = deadlineValue ? new Date(deadlineValue).getTime() : null;
      if (!authoritativeDeadline || !Number.isFinite(authoritativeDeadline)) {
        throw new Error("The server did not return a valid question deadline.");
      }
      setServerQuestion(authoritativeState.question || null);
      deadlineRef.current = authoritativeDeadline;
      setDeadlineAt(authoritativeDeadline);
      setQuestionIndex(authoritativeIndex);
      setSelected(null);
      setAnswerResult(null);
      setSeconds(Math.max(0, Math.ceil((authoritativeDeadline - getServerNow()) / 1000)));

      // Notify peers; they fetch the same authoritative state from the server.
      const status = await Promise.race([
        channel.send({ type: "broadcast", event: "next-question", payload: {} }),
        new Promise((_, reject) =>
          window.setTimeout(() => reject(new Error("Realtime broadcast timed out after 5 seconds")), 5000)
        )
      ]);
      if (status !== "ok") throw new Error(`Broadcast status: ${status}`);
      setMessage("");
      // Release the host-side lock after the broadcast succeeds.
      // Without this, the button remains stuck on "Advancing…".
      advanceLockRef.current = false;
    } catch (error) {
      advanceLockRef.current = false;
      setMessage(`Could not advance the question. Check the room connection and try again. ${error?.message || ""}`.trim());
    }
  }

  useEffect(() => {
    if (mode !== "playing" || finished || !deadlineAt) return;
    timerRef.current = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineRef.current - getServerNow()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) {
        if (selected === null) setSelected(-1);
        if (isHost && !advanceLockRef.current) {
          clearInterval(timerRef.current);
          // Host advances everyone from the shared deadline, not from a local countdown.
          window.setTimeout(() => {
            if (!advanceLockRef.current) nextQuestion();
          }, 900);
        }
      }
    }, 200);
    return () => clearInterval(timerRef.current);
  }, [mode, questionIndex, finished, deadlineAt, selected, isHost]);

  useEffect(() => {
    if (!finished || matchSavedRef.current || !userIdRef.current) return;
    matchSavedRef.current = true;
    const rankedNow = players.map((player) => ({ ...player, score: scores[player.user_id] || 0 })).sort((a, b) => b.score - a.score);
    const totals = new Map();
    rankedNow.forEach((player) => { const team = teams[player.user_id]; if (team) totals.set(team, (totals.get(team) || 0) + player.score); });
    const teamRanks = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    const isTeamMode = settings.battleMode === "team";
    const tied = isTeamMode ? teamRanks.length > 1 && teamRanks[0][1] === teamRanks[1][1] : rankedNow.length > 1 && rankedNow[0].score === rankedNow[1].score;
    const myTeamName = teams[userIdRef.current];
    const result = tied ? "Draw" : isTeamMode ? (teamRanks[0]?.[0] === myTeamName ? "Win" : "Loss") : (rankedNow[0]?.user_id === userIdRef.current ? "Win" : "Loss");
    // Use the actual server match UUID so cloud history is keyed to the real match.
    const record = { id: secureMatchIdRef.current || `${roomCode}-${matchStartedAtRef.current || Date.now()}`, playedAt: new Date().toISOString(), roomCode, mode: isTeamMode ? "Team Battle" : "Free for All", subject: settings.subject, questionCount: questionOrder.length, myScore: scores[userIdRef.current] || 0, result };
    const next = [record, ...matchHistory].slice(0, 20);
    setMatchHistory(next);
    try { localStorage.setItem("holos_medgames_match_history", JSON.stringify(next)); }
    catch { setMessage("Match completed, but this device could not save local match history."); }

    // Save only this authenticated player's own result. RLS on the migration
    // enforces user_id = auth.uid(); this is history persistence, not anti-cheat.
    if (supabaseReady && supabase) {
      void (async () => {
        const { error: saveError } = await supabase.from("medgames_match_history").upsert({
          match_id: record.id,
          user_id: userIdRef.current,
          played_at: record.playedAt,
          room_code: record.roomCode,
          battle_mode: record.mode,
          subject: record.subject,
          question_count: record.questionCount,
          score: record.myScore,
          result: record.result
        }, { onConflict: "match_id,user_id" });
        if (saveError) setMessage("Match completed. Cloud history could not sync yet; local history is retained. Apply the Phase 6 SQL migration and check Supabase permissions.");
      })();
    }
  }, [finished, players, scores, teams, settings.battleMode, settings.subject, roomCode, questionOrder.length, matchHistory]);

  if (mode === "menu") return <section className="mg-multi-wrap">
    <button className="mg-back" onClick={onExit}><ArrowLeft size={16}/> Back to Games</button>
    <div className="mg-multi-hero"><span><Radio size={15}/> LIVE MULTIPLAYER</span><h2>Medical Battle Arena</h2><p>Challenge another HOLOS learner in a live knowledge duel.</p></div>
    <div className="mg-lobby-card mg-setup-card">
      <h2>Battle setup</h2><p>Configure the room before creating it. Question bank is loaded securely from Supabase. Choose 10–50 questions per match.</p>
      <div className="mg-setup-grid">
        <label>Battle mode<select value={settings.battleMode} onChange={e => setSettings(v => ({...v, battleMode:e.target.value}))}><option value="ffa">Free for All</option><option value="team">Team Battle</option></select></label>
        <label>Maximum players<select value={settings.maxPlayers} onChange={e => setSettings(v => ({...v, maxPlayers:Number(e.target.value)}))}>{[2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n} players</option>)}</select></label>
        <label>Subject<select value={settings.subject} onChange={e => setSettings(v => ({...v, subject:e.target.value}))}><option>All Subjects</option>{["Anatomy","Physiology","Biochemistry","Microbiology","Pathology"].map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Questions<select value={settings.questionCount} onChange={e => setSettings(v => ({...v, questionCount:Number(e.target.value)}))}>{[10,15,20,25,30,40,50].map(n=><option key={n} value={n}>{n} questions</option>)}</select></label>
        <label>Timer<select value={settings.timerSeconds} onChange={e => setSettings(v => ({...v, timerSeconds:Number(e.target.value)}))}>{[10,15,20,30,45,60].map(n=><option key={n} value={n}>{n} seconds</option>)}</select></label>
        {settings.battleMode === "team" && <>
          <label>Number of teams<select value={settings.teamCount} onChange={e => setSettings(v => ({...v, teamCount:Number(e.target.value)}))}>{[2,3,4].map(n=><option key={n} value={n}>{n} teams</option>)}</select></label>
          <label>Team assignment<select value={settings.teamAssignment} onChange={e => setSettings(v => ({...v, teamAssignment:e.target.value}))}><option value="auto">Automatic balance</option><option value="manual">Manual by host</option></select></label>
        </>}
      </div>
      <p className="mg-setup-note">The server checks that enough active questions exist for the selected subject before creating the room.</p>
    </div>
    <div className="mg-multi-options">
      <article><div className="mg-multi-icon"><Swords/></div><h3>Create a private room</h3><p>Start a room and invite a friend using a six-character code.</p><button onClick={() => connectToRoom(makeRoomCode(), true)} disabled={connection === "connecting"}>{connection === "connecting" ? "Connecting…" : "Create room"}</button></article>
      <article><div className="mg-multi-icon"><Users/></div><h3>Join a room</h3><p>Enter the room code shared by your friend.</p><form onSubmit={e => { e.preventDefault(); if (joinCode.trim().length === 6) connectToRoom(joinCode, false); else setMessage("Enter the six-character room code."); }}><input value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase().slice(0, 6))} placeholder="ROOM CODE" aria-label="Room code" maxLength={6}/><button type="submit" disabled={connection === "connecting" || joinCode.trim().length !== 6}>Join room</button></form></article>
    </div>
    {message && <p className="mg-multi-message" role="status">{message}</p>}
    <div className="mg-multi-note"><Wifi size={17}/><p><b>Free beta:</b> Uses your existing Supabase Realtime connection. Both players must be signed in and the project must have Realtime enabled. The question timer is synchronized from a shared deadline, and the host advances the match when time expires.</p></div>
  </section>;

  if (mode === "lobby") return <section className="mg-multi-wrap">
    <button className="mg-back" onClick={leaveRoom}><ArrowLeft size={16}/> Leave room</button>
    <div className="mg-lobby-card"><span className="mg-live-label"><i/> ROOM LOBBY · {connection === "connected" ? "CONNECTED" : connection.toUpperCase()}</span><h2>Waiting for challengers</h2><p>Share this code with your friend to join the battle.</p><button className="mg-room-code" onClick={() => navigator.clipboard?.writeText(roomCode)}>{roomCode} <Copy size={17}/></button>
      <div className="mg-lobby-players">{Array.from({length: settings.maxPlayers}, (_, slot) => { const player = playerList[slot]; return <div className={player ? "mg-lobby-player joined" : "mg-lobby-player"} key={slot}><div>{player ? player.name.slice(0,1).toUpperCase() : "?"}</div><b>{player ? player.name : "Waiting for player"}</b><small>{player ? (player.user_id === userIdRef.current ? "You" : "Player") : "Open slot"}</small></div>; })}</div>
      {settings.battleMode === "team" && <div className="mg-team-setup">
        <h3>Team assignment · {settings.teamAssignment === "manual" ? "Manual" : "Automatic"}</h3>
        {playerList.map((player, index) => <div className="mg-team-player" key={player.user_id}>
          <span>{player.name}{player.user_id === userIdRef.current ? " (You)" : ""}</span>
          {isHost && settings.teamAssignment === "manual" ? <select aria-label={`Team for ${player.name}`} value={teams[player.user_id] || `Team ${(index % settings.teamCount) + 1}`} onChange={e => updatePlayerTeam(player.user_id, e.target.value)}>{Array.from({length: settings.teamCount}, (_, teamIndex) => <option key={teamIndex} value={`Team ${teamIndex + 1}`}>Team {teamIndex + 1}</option>)}</select> : <b>{teams[player.user_id] || (settings.teamAssignment === "auto" ? `Team ${(index % settings.teamCount) + 1}` : "Not assigned")}</b>}
        </div>)}
        {!isHost && <p className="mg-setup-note">The host controls team assignments.</p>}
      </div>}
      <button className="mg-primary-action" disabled={!isHost || players.length < 2} onClick={startMatch}>{isHost ? (players.length < 2 ? "Waiting for opponent…" : `Start battle · ${players.length} players`) : "Waiting for host to start"}</button>
      {message && <p className="mg-multi-message">{message}</p>}
      {CommunicationPanel()}
    </div>
  </section>;

  const ranked = [...playerList].sort((a,b) => b.score-a.score);
  // Derived directly instead of using a hook here: this section is reached
  // only in the playing/result render, while menu and lobby return earlier.
  // Keeping hooks above conditional returns avoids React hook-order errors.
  const teamTotalsMap = new Map();
  playerList.forEach((player) => {
    const team = teams[player.user_id];
    if (team) teamTotalsMap.set(team, (teamTotalsMap.get(team) || 0) + player.score);
  });
  const teamTotals = [...teamTotalsMap.entries()]
    .map(([name, score]) => ({ name, score }))
    .sort((a, b) => b.score - a.score);
  const teamBattle = settings.battleMode === "team";
  const topTeam = teamTotals[0];
  const teamDraw = teamTotals.length > 1 && teamTotals[0].score === teamTotals[1].score;
  const topPlayer = ranked[0];
  const playerDraw = ranked.length > 1 && ranked[0].score === ranked[1].score;
  const myTeam = teams[userIdRef.current];
  const myTeamRank = teamTotals.findIndex((team) => team.name === myTeam);
  const resultHeading = teamBattle
    ? (teamDraw ? "Team Draw! 🤝" : myTeam && topTeam?.name === myTeam ? "Your Team Wins! 🏆" : "Your Team Lost")
    : (playerDraw ? "It's a Draw! 🤝" : topPlayer?.user_id === userIdRef.current ? "Victory! 🎉" : "Defeat — Good Game!");

  return <section className="mg-multi-wrap">
    <button className="mg-back" onClick={leaveRoom}><ArrowLeft size={16}/> Leave battle</button>
    {finished ? <div className="mg-lobby-card mg-result-card"><span className="mg-live-label">MATCH COMPLETE</span><h2>{resultHeading}</h2><p>{teamBattle ? "Final team standings" : "Final player standings"}</p>{teamBattle && <div className="mg-final-teams">{teamTotals.map((team, index) => <div className={`mg-final-team ${index === 0 && !teamDraw ? "winner" : ""}`} key={team.name}><b>{team.name}{index === 0 && !teamDraw ? " · WINNER" : ""}</b><strong>{team.score} XP</strong></div>)}</div>}{ranked.map((p, index) => <div className="mg-score-row" key={p.user_id}><b>#{index + 1} {p.name}{p.user_id === userIdRef.current ? " (You)" : ""}{teams[p.user_id] ? ` · ${teams[p.user_id]}` : ""}</b><strong>{p.score} XP</strong></div>)}<div className="mg-result-history"><h3>Your recent matches</h3>{matchHistory.length === 0 ? <p>No saved matches on this device yet.</p> : matchHistory.slice(0, 5).map((item) => <div className="mg-score-row" key={item.id}><span>{item.mode} · {item.subject} · {item.result}</span><b>{item.myScore} XP</b></div>)}<small>Signed-in match history syncs across devices after the Phase 6 database migration is applied. Local history remains available as a fallback.</small></div><div className="mg-result-actions">{isHost && <button className="mg-primary-action" onClick={startMatch}>Play rematch</button>}<button className="mg-secondary-action" onClick={leaveRoom}>Back to Games</button></div>{!isHost && <p className="mg-wait-host">The host can start a rematch while both players remain connected.</p>}</div> : <>
      <div className="mg-battle-top"><div><span>LIVE BATTLE · ROOM {roomCode}</span><h2>{currentQuestion.subject} Showdown</h2></div><div className="mg-timer">00:{String(seconds).padStart(2,"0")}</div></div>
      <div className="mg-battle-layout"><div className="mg-question-card"><div className="mg-question-meta">QUESTION {questionIndex+1} OF {questionOrder.length}<span>{currentQuestion.subject}</span></div><h3>{currentQuestion.question}</h3><div className="mg-answer-grid">{currentQuestion.options.map((option,index) => <button key={option} disabled={selected !== null} className={selected === index ? (answerResult ? (answerResult.correct ? "correct" : "wrong") : "") : selected !== null && answerResult?.correctOption === index ? "correct" : ""} onClick={() => submitAnswer(index)}>{String.fromCharCode(65+index)} <span>{option}</span></button>)}</div>{selected !== null && <div className="mg-explanation"><b>{Boolean(answerResult?.correct) ? "Correct! +100 points" : selected === -1 ? "Time's up!" : "Not quite"}</b><p>{currentQuestion.explanation}</p></div>}</div>
      <aside className="mg-live-scores"><h3><Users size={17}/> Live scores</h3>{teamBattle && <div className="mg-live-team-scores"><b>Team standings</b>{teamTotals.map(team => <div className="mg-score-row" key={team.name}><span>{team.name}</span><b>{team.score}</b></div>)}</div>}{ranked.map(p => <div className="mg-score-row" key={p.user_id}><span>{p.name}{p.user_id === userIdRef.current ? " (You)" : ""}</span><b>{p.score}</b></div>)}<div className="mg-score-hint">Correct answer: +100 points</div>{message && <p className="mg-multi-message" role="status">{message}</p>}{isHost && <button className="mg-primary-action" disabled={(selected === null && seconds > 0) || advanceLockRef.current} onClick={nextQuestion}>{advanceLockRef.current ? "Advancing…" : questionIndex === questionOrder.length-1 ? "Finish match" : "Next question"}</button>}{!isHost && <p className="mg-wait-host">Waiting for host to continue…</p>}</aside></div>{CommunicationPanel()}
    </>}
  </section>;
}

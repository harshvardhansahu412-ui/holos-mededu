import React, { useEffect, useRef, useState } from "react";
import { supabase, supabaseReady } from "./supabase";
import { BookOpen, FileText, GraduationCap, LayoutDashboard, LogOut, ShieldCheck, ClipboardList, Search, LockKeyhole, Upload, Clock, FileCheck, UserRound, Bell, Megaphone, CalendarDays, CheckCircle2, Trash2, Bookmark, RotateCcw } from "lucide-react";

const SUBJECTS = ["Anatomy", "Physiology", "Biochemistry", "Pathology", "Microbiology"];
const ACADEMIC_YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year", "5th Year", "Internship", "Other"];

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [courseOptions, setCourseOptions] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedAcademicYear, setSelectedAcademicYear] = useState("");
  const [courseSubjects, setCourseSubjects] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState("Dashboard");
  const [subject, setSubject] = useState("Anatomy");
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [notesSubjectFilter, setNotesSubjectFilter] = useState("All subjects");
  const [notesChapterFilter, setNotesChapterFilter] = useState("All chapters");
  const [chapters, setChapters] = useState([]);
  const [completedChapterIds, setCompletedChapterIds] = useState([]);
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressSaving, setProgressSaving] = useState("");
  const [bookmarks, setBookmarks] = useState({ chapters: [], notes: [] });
  const [revisionChapterIds, setRevisionChapterIds] = useState([]);
  const [learningLoadedFor, setLearningLoadedFor] = useState("");

  useEffect(() => {
    if (!session?.user?.id) { setLearningLoadedFor(""); setBookmarks({chapters:[],notes:[]}); setRevisionChapterIds([]); return; }
    setLearningLoadedFor("");
    try {
      const saved = JSON.parse(localStorage.getItem(`holos_learning_${session.user.id}`) || "{}");
      setBookmarks({chapters: saved.bookmarks?.chapters || [], notes: saved.bookmarks?.notes || []});
      setRevisionChapterIds(saved.revisionChapterIds || []);
    } catch { setBookmarks({chapters:[],notes:[]}); setRevisionChapterIds([]); }
    setLearningLoadedFor(session.user.id);
  }, [session?.user?.id]);

  useEffect(() => {
    if (!session?.user?.id || learningLoadedFor !== session.user.id) return;
    localStorage.setItem(`holos_learning_${session.user.id}`, JSON.stringify({bookmarks, revisionChapterIds}));
  }, [session?.user?.id, bookmarks, revisionChapterIds, learningLoadedFor]);

  function toggleBookmark(type, id) {
    setBookmarks(current => ({...current, [type]: current[type].includes(id) ? current[type].filter(x=>x!==id) : [...current[type], id]}));
  }
  function toggleRevision(id) {
    setRevisionChapterIds(current => current.includes(id) ? current.filter(x=>x!==id) : [...current, id]);
  }

  useEffect(() => {
    if (!supabaseReady) return;
    loadCourses();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadProfile();
    else setProfile(null);
  }, [session]);

  useEffect(() => {
    if (session?.user && profile?.course_id) {
      loadCourseSubjects(profile.course_id, profile.academic_year);
    } else if (session?.user) {
      setCourseSubjects([]);
      setNotes([]);
      setChapters([]);
    }
  }, [session, profile?.course_id, profile?.academic_year]);

  useEffect(() => {
    if (session?.user && profile?.course_id && profile?.academic_year) {
      loadNotes(profile.course_id, profile.academic_year);
      loadStudyProgress(profile.course_id, profile.academic_year);
    } else if (session?.user) {
      setNotes([]); setChapters([]); setCompletedChapterIds([]);
    }
  }, [session, profile?.course_id, profile?.academic_year, courseSubjects]);

  async function loadCourseSubjects(courseId, academicYear) {
    if (!courseId || !academicYear) { setCourseSubjects([]); setNotes([]); setChapters([]); return; }
    setSubjectsLoading(true);
    const { data, error } = await supabase.from("subjects")
      .select("id,name").eq("course_id", courseId).eq("academic_year", academicYear).eq("is_active", true).order("name");
    if (error) setNotice("Subjects could not be loaded: " + error.message);
    else {
      setCourseSubjects(data || []);
      setSubject(current => (data || []).some(item => item.name === current) ? current : (data?.[0]?.name || ""));
      setNotesSubjectFilter("All subjects");
      setNotesChapterFilter("All chapters");
    }
    setSubjectsLoading(false);
  }

  async function loadCourses() {
    const { data, error } = await supabase.from("courses").select("id,name,category,slug").eq("is_active", true).order("name");
    if (error) { setNotice("Courses could not be loaded: " + error.message); return; }
    setCourseOptions(data || []);
  }

  async function loadProfile() {
    const { data } = await supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
    const metadata = session.user.user_metadata || {};
    setProfile(data ? {
      ...data,
      course_id: data.course_id || metadata.course_id || "",
      academic_year: data.academic_year || metadata.academic_year || ""
    } : data);
  }

  async function loadNotes(courseId, academicYear) {
    if (!courseId || !academicYear) { setNotes([]); return; }
    const { data, error } = await supabase.from("notes")
      .select("id,title,description,file_path,is_premium,chapter_id,chapters(title,subjects(id,name,course_id,academic_year))")
      .eq("is_published", true).order("created_at", { ascending: false });
    if (error) { setNotice(error.message); return; }
    setNotes((data || []).filter(note => note.chapters?.subjects?.course_id === courseId && note.chapters?.subjects?.academic_year === academicYear));
  }

  async function loadStudyProgress(courseId, academicYear) {
    if (!session?.user?.id) return;
    setProgressLoading(true);
    const [{ data: chapterData, error: chapterError }, { data: progressData, error: progressError }] = await Promise.all([
      supabase.from("chapters").select("id,title,subject_id,sort_order,subjects(id,name,course_id,academic_year)").order("sort_order"),
      supabase.from("student_chapter_progress").select("chapter_id").eq("user_id", session.user.id)
    ]);
    if (chapterError) setNotice("Chapters load error: " + chapterError.message);
    else setChapters((chapterData || []).filter(chapter => chapter.subjects?.course_id === courseId && chapter.subjects?.academic_year === academicYear));
    if (progressError) setNotice("Progress load error: " + progressError.message);
    else setCompletedChapterIds((progressData || []).map(item => item.chapter_id));
    setProgressLoading(false);
  }

  async function toggleChapterProgress(chapterId) {
    if (!session?.user?.id || progressSaving) return;
    setProgressSaving(chapterId);
    const isCompleted = completedChapterIds.includes(chapterId);
    if (isCompleted) {
      const { error } = await supabase.from("student_chapter_progress").delete()
        .eq("user_id", session.user.id).eq("chapter_id", chapterId);
      if (error) setNotice("Could not update progress: " + error.message);
      else setCompletedChapterIds(current => current.filter(id => id !== chapterId));
    } else {
      const { error } = await supabase.from("student_chapter_progress").insert({
        user_id: session.user.id, chapter_id: chapterId
      });
      if (error) setNotice("Could not update progress: " + error.message);
      else setCompletedChapterIds(current => [...current, chapterId]);
    }
    setProgressSaving("");
  }

  async function handleAuth(e) {
    e.preventDefault(); setLoading(true); setNotice("");
    try {
      if (authMode === "signup") {
        if (!selectedCourseId || !selectedAcademicYear) throw new Error("Please select your course and academic year.");
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { data: { full_name: fullName, course_id: selectedCourseId, academic_year: selectedAcademicYear } }
        });
        if (error) throw error;
        setNotice("Account request submitted. Check your email if confirmation is enabled, then sign in. Your course and academic year are saved in your signup details.");
        setAuthMode("login");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) { setNotice(err.message || "Something went wrong."); }
    finally { setLoading(false); }
  }

  async function signOut() { await supabase.auth.signOut(); setTab("Dashboard"); }

  async function openNote(note) {
    // Premium PDFs must be explicitly granted to the signed-in student.
    if (note.is_premium && profile?.role !== "admin") {
      const { data: access, error: accessError } = await supabase
        .from("note_access")
        .select("note_id")
        .eq("user_id", session.user.id)
        .eq("note_id", note.id)
        .maybeSingle();
      if (accessError) {
        setNotice("Could not verify Premium access: " + accessError.message);
        return;
      }
      if (!access) {
        setNotice("This is a Premium PDF. Please request access from the administrator or upgrade your membership.");
        return;
      }
    }
    const { data, error } = await supabase.storage.from("medical-notes").createSignedUrl(note.file_path, 300);
    if (error) { setNotice(error.message); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  if (!supabaseReady) return <SetupScreen />;
  if (!session) return <AuthScreen {...{authMode,setAuthMode,email,setEmail,password,setPassword,fullName,setFullName,courseOptions,selectedCourseId,setSelectedCourseId,selectedAcademicYear,setSelectedAcademicYear,handleAuth,loading,notice}} />;

  const isAdmin = profile?.role === "admin";
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">H</div><div><b>HOLOS <span>MedEdu</span></b><small>SIMPLIFYING MEDICAL SCIENCES</small></div></div>
      <div className="nav-label">LEARNING</div>
      <button className={tab==="Dashboard"?"nav active":"nav"} onClick={()=>setTab("Dashboard")}><LayoutDashboard size={18}/> Dashboard</button>
      <button className={tab==="Profile"?"nav active":"nav"} onClick={()=>setTab("Profile")}><UserRound size={18}/> My Profile</button>
      <button className={tab==="Announcements"?"nav active":"nav"} onClick={()=>setTab("Announcements")}><Bell size={18}/> Announcements</button>
      <button className={tab==="Subjects"?"nav active":"nav"} onClick={()=>setTab("Subjects")}><BookOpen size={18}/> Subject Library</button>
      <button className={tab==="PDF Notes"?"nav active":"nav"} onClick={()=>setTab("PDF Notes")}><FileText size={18}/> PDF Notes</button>
      <button className={tab==="Progress"?"nav active":"nav"} onClick={()=>setTab("Progress")}><ClipboardList size={18}/> My Progress</button>
      <button className={tab==="Revision Centre"?"nav active":"nav"} onClick={()=>setTab("Revision Centre")}><RotateCcw size={18}/> Revision Centre</button>
      <button className={tab==="Bookmarks"?"nav active":"nav"} onClick={()=>setTab("Bookmarks")}><Bookmark size={18}/> Bookmarks</button>
      <button className={tab==="Study Planner"?"nav active":"nav"} onClick={()=>setTab("Study Planner")}><CalendarDays size={18}/> Study Planner</button>
      <button className={tab==="MCQ Practice"?"nav active":"nav"} onClick={()=>setTab("MCQ Practice")}><ClipboardList size={18}/> MCQ Practice</button>
      <button className={tab==="Exams"?"nav active":"nav"} onClick={()=>setTab("Exams")}><FileCheck size={18}/> Online Exams</button>
      <button className={tab==="Performance"?"nav active":"nav"} onClick={()=>setTab("Performance")}><GraduationCap size={18}/> Performance</button>
      {isAdmin && <><div className="nav-label">MANAGEMENT</div>
      <button className={tab==="Admin"?"nav active":"nav"} onClick={()=>setTab("Admin")}><ShieldCheck size={18}/> Admin Panel</button>
      <button className={tab==="Student Performance"?"nav active":"nav"} onClick={()=>setTab("Student Performance")}><GraduationCap size={18}/> Student Performance</button>
      <button className={tab==="Exam Management"?"nav active":"nav"} onClick={()=>setTab("Exam Management")}><FileCheck size={18}/> Exam Management</button></>}
      <div className="sidebar-bottom"><div className="user-chip"><div className="avatar">{(profile?.full_name || session.user.email || "S")[0].toUpperCase()}</div><div className="user-text"><b>{profile?.full_name || "Student"}</b><small>{isAdmin ? "Administrator" : "Student account"}</small></div></div><button className="nav logout" onClick={signOut}><LogOut size={17}/> Sign out</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div><span className="eyebrow">MEDICAL LEARNING PLATFORM</span><h1>{tab}</h1></div><div className="top-actions"><span className="plan">FREE MEMBER</span><div className="avatar">{(profile?.full_name || "S")[0].toUpperCase()}</div></div></header>
      {notice && <div className="notice">{notice}<button onClick={()=>setNotice("")}>×</button></div>}
      {tab==="Profile" && <ProfilePage profile={profile} session={session} courses={courseOptions} onSaved={loadProfile} setNotice={setNotice}/>}
      {tab==="Announcements" && <AnnouncementsPage isAdmin={isAdmin} userId={session.user.id} setNotice={setNotice}/>}
      {tab==="Dashboard" && <DashboardOverview profile={profile} notes={notes} chapters={chapters} completedChapterIds={completedChapterIds} userId={session.user.id} setTab={setTab} setSubject={setSubject} subjectNames={courseSubjects.map(item=>item.name)} courseName={courseOptions.find(c=>c.id===profile?.course_id)?.name || "Course not selected"}/> }
      {tab==="Subjects" && <>
        {!profile?.course_id ? <div className="empty"><b>Select your course first</b><p>Open My Profile and choose your course and academic year to view the correct syllabus.</p><button className="primary" onClick={()=>setTab("Profile")}>Open My Profile</button></div> : subjectsLoading ? <div className="empty">Loading course subjects...</div> : courseSubjects.length===0 ? <div className="empty"><b>No subjects added for this course yet</b><p>Your administrator needs to add subjects for {courseOptions.find(c=>c.id===profile.course_id)?.name || "your course"}.</p></div> : <CourseSubjectLibrary courseSubjects={courseSubjects} selectedSubject={subject} setSelectedSubject={setSubject} chapters={chapters} notes={notes} completedChapterIds={completedChapterIds} onToggleChapter={toggleChapterProgress} savingId={progressSaving} openNote={openNote} bookmarks={bookmarks} onToggleBookmark={toggleBookmark} revisionChapterIds={revisionChapterIds} onToggleRevision={toggleRevision}/ >}
      </>}
      {tab==="PDF Notes" && <>
        <div className="content-heading"><div><h2>PDF Notes Library</h2><p>Search and filter published study materials across all subjects.</p></div><span className="count">{notes.filter(n=>{const q=search.trim().toLowerCase();const sub=n.chapters?.subjects?.name||"";const ch=n.chapters?.title||"";return (!q||n.title.toLowerCase().includes(q)||sub.toLowerCase().includes(q)||ch.toLowerCase().includes(q)||(n.description||"").toLowerCase().includes(q))&&(notesSubjectFilter==="All subjects"||sub===notesSubjectFilter)&&(notesChapterFilter==="All chapters"||ch===notesChapterFilter)}).length} results</span></div>
        <div className="notes-filter-panel">
          <label className="notes-search"><Search size={18}/><input placeholder="Search by note title, chapter or keyword..." value={search} onChange={e=>{setSearch(e.target.value);setNotesChapterFilter("All chapters")}}/></label>
          <label><span>Subject</span><select value={notesSubjectFilter} onChange={e=>{setNotesSubjectFilter(e.target.value);setNotesChapterFilter("All chapters")}}><option>All subjects</option>{courseSubjects.map(item=><option key={item.id}>{item.name}</option>)}</select></label>
          <label><span>Chapter</span><select value={notesChapterFilter} onChange={e=>setNotesChapterFilter(e.target.value)}><option>All chapters</option>{[...new Set(notes.filter(n=>notesSubjectFilter==="All subjects"||n.chapters?.subjects?.name===notesSubjectFilter).map(n=>n.chapters?.title).filter(Boolean))].sort().map(c=><option key={c}>{c}</option>)}</select></label>
          <button className="secondary" onClick={()=>{setSearch("");setNotesSubjectFilter("All subjects");setNotesChapterFilter("All chapters")}}>Clear filters</button>
        </div>
        <NotesList notes={notes.filter(n=>{const q=search.trim().toLowerCase();const sub=n.chapters?.subjects?.name||"";const ch=n.chapters?.title||"";return (!q||n.title.toLowerCase().includes(q)||sub.toLowerCase().includes(q)||ch.toLowerCase().includes(q)||(n.description||"").toLowerCase().includes(q))&&(notesSubjectFilter==="All subjects"||sub===notesSubjectFilter)&&(notesChapterFilter==="All chapters"||ch===notesChapterFilter)})} openNote={openNote}/>
        <style>{`.notes-filter-panel{display:grid;grid-template-columns:minmax(220px,2fr) minmax(150px,1fr) minmax(150px,1fr) auto;gap:12px;align-items:end;background:#fff;border:1px solid #e5eaf2;border-radius:14px;padding:16px;margin:16px 0 20px}.notes-filter-panel label{display:flex;flex-direction:column;gap:7px;color:#526176;font-size:13px;font-weight:600}.notes-filter-panel input,.notes-filter-panel select{box-sizing:border-box;width:100%;min-width:0;height:43px;border:1px solid #d8e1ec;border-radius:9px;background:#fff;padding:0 12px;color:#26364b;font:inherit}.notes-filter-panel .notes-search{position:relative;display:flex;flex-direction:row;align-items:center;gap:8px;height:43px;border:1px solid #d8e1ec;border-radius:9px;padding:0 11px;color:#718096}.notes-filter-panel .notes-search input{border:0;padding:0;outline:none}.notes-filter-panel button{height:43px;white-space:nowrap}@media(max-width:850px){.notes-filter-panel{grid-template-columns:1fr 1fr}.notes-filter-panel .notes-search{grid-column:1/-1}}@media(max-width:520px){.notes-filter-panel{grid-template-columns:1fr}.notes-filter-panel .notes-search{grid-column:auto}}`}</style>
      </>}
      {tab==="Revision Centre" && <LearningCollection title="Revision Centre" description="Chapters you have marked for revision." emptyText="No chapters added for revision yet. Open Subject Library and select Add to revision." chapters={chapters.filter(ch=>revisionChapterIds.includes(ch.id))} notes={[]} onRemove={toggleRevision} actionLabel="Remove"/>}
      {tab==="Bookmarks" && <LearningCollection title="Your Bookmarks" description="Saved chapters and PDF notes for quick access." emptyText="No bookmarks yet. Save a chapter or PDF from Subject Library." chapters={chapters.filter(ch=>bookmarks.chapters.includes(ch.id))} notes={notes.filter(n=>bookmarks.notes.includes(n.id))} onRemove={(type,id)=>toggleBookmark(type,id)} openNote={openNote} actionLabel="Remove"/>}
      {tab==="Progress" && <ProgressTracker chapters={chapters} completedChapterIds={completedChapterIds} loading={progressLoading} savingId={progressSaving} onToggle={toggleChapterProgress} onRefresh={()=>loadStudyProgress(profile?.course_id, profile?.academic_year)} subjectNames={courseSubjects.map(item=>item.name)}/>}
      {tab==="Study Planner" && <StudyPlanner userId={session.user.id} setNotice={setNotice}/> }
      {tab==="MCQ Practice" && <MCQPractice userId={session.user.id} courseId={profile?.course_id} courseSubjects={courseSubjects}/>}
      {tab==="Exams" && <ExamCenter userId={session.user.id} courseId={profile?.course_id}/>}
      {tab==="Performance" && <PerformanceDashboard userId={session.user.id} completedChapterIds={completedChapterIds} chapters={chapters}/>}
      {tab==="Admin" && isAdmin && <AdminPanel userId={session.user.id} courseId={profile?.course_id} courseOptions={courseOptions} onUploaded={()=>loadNotes(profile?.course_id, profile?.academic_year)} setNotice={setNotice}/>} 
      {tab==="Student Performance" && isAdmin && <AdminStudentPerformance/>}
      {tab==="Exam Management" && isAdmin && <AdminExamManagement userId={session.user.id} courseId={profile?.course_id}/>}
    </main>
  </div>;
}




function DashboardOverview({profile,notes,chapters,completedChapterIds,userId,setTab,setSubject,subjectNames=[],courseName=""}) {
  const [mcqCount,setMcqCount]=useState(0);
  const [mcqAccuracy,setMcqAccuracy]=useState(0);
  const [examAverage,setExamAverage]=useState(null);
  const [announcements,setAnnouncements]=useState([]);
  const [lastActivity,setLastActivity]=useState(null);
  const [studyDays,setStudyDays]=useState([]);
  const [busy,setBusy]=useState(true);

  useEffect(()=>{
    let active=true;
    async function load(){
      setBusy(true);
      const since = new Date(); since.setDate(since.getDate()-365);
      const [mcqRes,examRes,noticeRes,progressRes]=await Promise.all([
        supabase.from("mcq_test_attempts").select("score,total_questions,attempted_at").eq("user_id",userId).order("attempted_at",{ascending:false}).limit(50),
        supabase.from("exam_attempts").select("percentage,submitted_at,started_at").eq("user_id",userId).order("submitted_at",{ascending:false}).limit(20),
        supabase.from("announcements").select("id,title,message,announcement_type,is_important,created_at").eq("is_published",true).order("created_at",{ascending:false}).limit(3),
        supabase.from("student_chapter_progress").select("completed_at").eq("user_id",userId).gte("completed_at",since.toISOString())
      ]);
      if(!active)return;
      if(!mcqRes.error){
        const rows=mcqRes.data||[];
        const q=rows.reduce((s,x)=>s+(Number(x.total_questions)||0),0);
        const c=rows.reduce((s,x)=>s+(Number(x.score)||0),0);
        setMcqCount(rows.length);
        setMcqAccuracy(q?Math.round(c/q*100):0);
        if(rows[0])setLastActivity(rows[0].attempted_at);
      }
      if(!examRes.error && (examRes.data||[]).length){
        const rows=examRes.data;
        setExamAverage(Math.round(rows.reduce((s,x)=>s+(Number(x.percentage)||0),0)/rows.length));
        if(!lastActivity && rows[0])setLastActivity(rows[0].submitted_at);
      }
      if(!noticeRes.error)setAnnouncements(noticeRes.data||[]);
      // A study day counts only when a chapter is completed or a test/exam is attempted.
      const activityDates = [
        ...((progressRes.data||[]).map(x=>x.completed_at)),
        ...((mcqRes.data||[]).map(x=>x.attempted_at)),
        ...((examRes.data||[]).map(x=>x.submitted_at))
      ].filter(Boolean).map(value=>{
        const d=new Date(value); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
      });
      setStudyDays([...new Set(activityDates)].sort());
      setBusy(false);
    }
    load();
    return()=>{active=false;};
  },[userId]);

  const pct=chapters.length?Math.round(completedChapterIds.filter(id=>chapters.some(ch=>ch.id===id)).length/chapters.length*100):0;
  const subjectProgress=subjectNames.map(name=>{
    const subjectChapters=chapters.filter(ch=>ch.subjects?.name===name);
    const done=subjectChapters.filter(ch=>completedChapterIds.includes(ch.id)).length;
    return {name,total:subjectChapters.length,done,pct:subjectChapters.length?Math.round(done/subjectChapters.length*100):0};
  });
  const dayKey=(d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const today=new Date();
  const todayKey=dayKey(today);
  const yesterday=new Date(today); yesterday.setDate(yesterday.getDate()-1);
  const activeSet=new Set(studyDays);
  let currentStreak=0;
  const streakCursor=new Date(today);
  if(!activeSet.has(todayKey)) streakCursor.setDate(streakCursor.getDate()-1);
  while(activeSet.has(dayKey(streakCursor))){ currentStreak++; streakCursor.setDate(streakCursor.getDate()-1); }
  let longestStreak=0,run=0,previous=null;
  for(const key of studyDays){ const d=new Date(key+"T12:00:00"); const gap=previous?(d-previous)/86400000:0; run=previous&&gap===1?run+1:1; longestStreak=Math.max(longestStreak,run); previous=d; }
  const weekDays=Array.from({length:7},(_,i)=>{const d=new Date(today);d.setDate(today.getDate()-((today.getDay()+6)%7)+i);return d;});
  const cards=[
    {label:"Published Notes",value:notes.length,sub:"Study resources",icon:"📚",action:()=>setTab("PDF Notes")},
    {label:"Completed Chapters",value:`${completedChapterIds.length}/${chapters.length}`,sub:"Your syllabus progress",icon:"✓",action:()=>setTab("Progress")},
    {label:"Study Progress",value:`${pct}%`,sub:"Across all subjects",icon:"📈",action:()=>setTab("Progress")},
    {label:"MCQ Accuracy",value:busy?"…":`${mcqAccuracy}%`,sub:`${mcqCount} practice tests`,icon:"🎯",action:()=>setTab("Performance")},
    {label:"Exam Average",value:busy?"…":examAverage===null?"—":`${examAverage}%`,sub:"Online exam results",icon:"🏆",action:()=>setTab("Performance")}
  ];
  return <div className="dashboard-v2">
    <style>{`.dashboard-v2 .welcome{margin-bottom:22px}.dashboard-v2 .analytics-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:18px 0 24px}.dashboard-v2 .metric{background:#fff;border:1px solid #e5eaf2;border-radius:14px;padding:16px;min-width:0;cursor:pointer;text-align:left;color:#26364b}.dashboard-v2 .metric:hover{border-color:#9bb5d5;transform:translateY(-1px)}.dashboard-v2 .metric-icon{font-size:22px}.dashboard-v2 .metric strong{display:block;font-size:25px;margin:10px 0 4px;color:#102b50}.dashboard-v2 .metric span{display:block;font-size:12px;color:#718096}.dashboard-v2 .dashboard-columns{display:grid;grid-template-columns:1.35fr 1fr;gap:16px;margin-top:18px}.dashboard-v2 .dash-panel{background:#fff;border:1px solid #e5eaf2;border-radius:14px;padding:18px;min-width:0}.dashboard-v2 .dash-panel h3{margin:0 0 14px;color:#183454}.dashboard-v2 .notice-row{padding:12px 0;border-top:1px solid #edf0f5}.dashboard-v2 .notice-row:first-of-type{border-top:0}.dashboard-v2 .notice-row p{margin:5px 0;color:#526176;line-height:1.45;font-size:13px}.dashboard-v2 .notice-row small{color:#8290a3}.dashboard-v2 .subject-grid{margin-bottom:18px}@media(max-width:1100px){.dashboard-v2 .analytics-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:700px){.dashboard-v2 .analytics-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.dashboard-v2 .dashboard-columns{grid-template-columns:1fr}}`}</style>
    <section className="welcome"><div><span className="eyebrow light">WELCOME TO HOLOS MEDEDU</span><h2>Learn smarter.<br/>Build stronger foundations.</h2><p>{profile?.full_name?`Welcome back, ${profile.full_name}.`:"Your medical sciences learning space starts here."}</p><div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"12px 0 16px"}}><span className="count">{courseName}</span><span className="count">{profile?.academic_year || "Academic year not selected"}</span></div><button className="primary" onClick={()=>setTab("Subjects")}>Explore subjects</button></div><div className="welcome-icon"><GraduationCap size={92}/></div></section>
    <h2 className="section-title">Your learning overview</h2>
    <div className="analytics-grid">{cards.map(c=><button className="metric" key={c.label} onClick={c.action}><div className="metric-icon">{c.icon}</div><strong>{c.value}</strong><b>{c.label}</b><span>{c.sub}</span></button>)}</div>
    <section className="dash-panel streak-panel" style={{marginBottom:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
        <div><h3 style={{marginBottom:5}}>🔥 Study streak</h3><p className="muted" style={{margin:0}}>Complete a chapter or attempt a test to keep your learning streak alive.</p></div>
        <div style={{display:"flex",gap:24}}><div><strong style={{fontSize:25,color:"#163b67"}}>{currentStreak} days</strong><small className="muted" style={{display:"block"}}>Current streak</small></div><div><strong style={{fontSize:25,color:"#163b67"}}>{longestStreak} days</strong><small className="muted" style={{display:"block"}}>Longest streak</small></div></div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(7,minmax(0,1fr))",gap:10,marginTop:18}}>{weekDays.map(d=>{const active=activeSet.has(dayKey(d));return <div key={dayKey(d)} style={{textAlign:"center"}}><small className="muted">{d.toLocaleDateString(undefined,{weekday:"short"})}</small><div title={active?"Study activity recorded":"No activity recorded"} style={{margin:"7px auto 0",width:30,height:30,borderRadius:9,display:"grid",placeItems:"center",background:active?"#d8f3e5":"#eef2f7",color:active?"#18794e":"#8793a4",fontWeight:700}}>{active?"✓":d.getDate()}</div></div>})}</div>
      <small className="muted" style={{display:"block",marginTop:12}}>Activity is based on completed chapters, MCQ tests and submitted exams. Opening the app alone does not count.</small>
    </section>
    <h2 className="section-title">Your subject-wise progress</h2>
    {subjectNames.length===0 ? <div className="dash-panel"><p className="muted">No subjects are assigned to your course and academic year yet. Please check My Profile or contact the administrator.</p><button className="secondary" onClick={()=>setTab("Profile")}>Check my profile</button></div> : <div className="subject-grid">{subjectProgress.map((item,i)=><button className="subject-card" key={item.name} onClick={()=>{setSubject(item.name);setTab("Subjects")}}><div className={"subject-icon tone"+i}>{["✳","♥","⚛","◉","▦"][i%5]}</div><b>{item.name}</b><small>{item.done} of {item.total} chapters · {item.pct}% complete</small><div style={{height:7,background:"#e8edf4",borderRadius:10,overflow:"hidden",marginTop:10}}><div style={{width:`${item.pct}%`,height:"100%",background:"#2563a6",borderRadius:10}}/></div><small>Open subject <span>→</span></small></button>)}</div>}
    <div className="dashboard-columns">
      <section className="dash-panel"><h3>Latest announcements</h3>{announcements.length===0?<p className="muted">No published announcements yet.</p>:announcements.map(a=><article className="notice-row" key={a.id}><b>{a.is_important?"⭐ ":""}{a.title}</b><p>{a.message.length>150?a.message.slice(0,150)+"…":a.message}</p><small>{new Date(a.created_at).toLocaleDateString()}</small></article>)}<button className="secondary" style={{marginTop:10}} onClick={()=>setTab("Announcements")}>View all announcements</button></section>
      <section className="dash-panel"><h3>Continue your learning</h3><p className="muted">Pick up where you left off and keep your syllabus moving.</p><button className="primary" onClick={()=>setTab("Progress")}>Continue study progress</button><div style={{marginTop:18}}><b>Overall completion</b><div style={{height:9,background:"#e8edf4",borderRadius:10,overflow:"hidden",marginTop:8}}><div style={{width:`${pct}%`,height:"100%",background:"#2563a6",borderRadius:10}}/></div><small className="muted">{completedChapterIds.length} of {chapters.length} chapters completed · {pct}%</small></div><div style={{marginTop:14}}><b>Recent learning activity</b><p className="muted">{lastActivity?`Last test activity: ${new Date(lastActivity).toLocaleDateString()}`:"Complete a practice test to start building your activity history."}</p></div></section>
    </div>
  </div>;
}

function AnnouncementsPage({isAdmin,userId,setNotice}) {
  const [items,setItems] = useState([]);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [editingId,setEditingId] = useState(null);
  const [title,setTitle] = useState("");
  const [message,setMessage] = useState("");
  const [type,setType] = useState("general");
  const [important,setImportant] = useState(false);
  const [published,setPublished] = useState(true);

  async function loadAnnouncements() {
    setLoading(true);
    const {data,error} = await supabase.from("announcements")
      .select("id,title,message,announcement_type,is_important,is_published,created_at")
      .order("created_at",{ascending:false});
    if (error) setNotice("Announcements load error: " + error.message);
    else setItems(data || []);
    setLoading(false);
  }
  useEffect(()=>{ loadAnnouncements(); },[]);

  function resetForm() {
    setEditingId(null); setTitle(""); setMessage(""); setType("general");
    setImportant(false); setPublished(true);
  }
  async function saveAnnouncement(e) {
    e.preventDefault();
    if (!title.trim() || !message.trim()) { setNotice("Enter both announcement title and message."); return; }
    setSaving(true);
    const payload = {title:title.trim(),message:message.trim(),announcement_type:type,is_important:important,is_published:published};
    const result = editingId
      ? await supabase.from("announcements").update(payload).eq("id",editingId)
      : await supabase.from("announcements").insert({...payload,created_by:userId});
    if (result.error) setNotice("Save error: " + result.error.message);
    else { setNotice(editingId ? "Announcement updated." : "Announcement created."); resetForm(); await loadAnnouncements(); }
    setSaving(false);
  }
  function startEdit(item) {
    setEditingId(item.id); setTitle(item.title); setMessage(item.message);
    setType(item.announcement_type || "general"); setImportant(!!item.is_important); setPublished(!!item.is_published);
    window.scrollTo({top:0,behavior:"smooth"});
  }
  async function deleteAnnouncement(id) {
    if (!window.confirm("Delete this announcement permanently?")) return;
    const {error} = await supabase.from("announcements").delete().eq("id",id);
    if (error) setNotice("Delete error: " + error.message);
    else { setNotice("Announcement deleted."); await loadAnnouncements(); }
  }
  async function togglePublish(item) {
    const {error} = await supabase.from("announcements").update({is_published:!item.is_published}).eq("id",item.id);
    if (error) setNotice("Publish update error: " + error.message);
    else await loadAnnouncements();
  }
  const visibleItems = isAdmin ? items : items.filter(item=>item.is_published);
  return <section className="panel-section announcements-page">
    <style>{`.announcements-page .announcement-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 20px;padding:22px}.announcements-page .announcement-form h3{grid-column:1/-1;margin:0 0 2px}.announcements-page .announcement-form>label:not(.check-row){display:flex;flex-direction:column;gap:7px;font-weight:600;color:#26364b}.announcements-page .announcement-form input:not([type=checkbox]),.announcements-page .announcement-form textarea,.announcements-page .announcement-form select{box-sizing:border-box;width:100%;min-width:0;padding:11px 12px;border:1px solid #d8e1ec;border-radius:9px;background:#fff;color:#26364b;font:inherit}.announcements-page .announcement-form textarea{min-height:105px;resize:vertical}.announcements-page .announcement-form .check-row{display:flex;align-items:center;gap:9px;font-weight:500}.announcements-page .announcement-form .form-actions{grid-column:1/-1;display:flex;gap:10px;flex-wrap:wrap}.announcements-page .announcement-card{background:#fff;border:1px solid #e5eaf2;border-radius:14px;padding:20px;margin-top:14px}.announcements-page .announcement-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.announcements-page .announcement-top small{margin-left:auto;color:#718096}.announcements-page .announcement-card h3{margin:14px 0 6px}.announcements-page .announcement-card p{white-space:pre-wrap;line-height:1.6}.announcements-page .important-badge{color:#9a3412;background:#ffedd5;padding:4px 9px;border-radius:20px;font-size:12px;font-weight:700}@media(max-width:650px){.announcements-page .announcement-form{grid-template-columns:1fr}.announcements-page .announcement-form h3,.announcements-page .announcement-form .form-actions{grid-column:1}}`}</style>
    <div className="content-heading"><div><h2><Megaphone size={22} style={{verticalAlign:"middle",marginRight:8}}/>Announcements</h2><p>Important updates and learning notices from HOLOS MedEdu.</p></div><button className="secondary" onClick={loadAnnouncements}>Refresh</button></div>
    {isAdmin && <form className="form-card announcement-form" onSubmit={saveAnnouncement} style={{marginBottom:22}}>
      <h3>{editingId ? "Edit announcement" : "Create announcement"}</h3>
      <label>Announcement title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. New study material available" required/></label>
      <label>Message<textarea value={message} onChange={e=>setMessage(e.target.value)} rows="4" placeholder="Write the announcement details..." required/></label>
      <label>Category<select value={type} onChange={e=>setType(e.target.value)}><option value="general">General</option><option value="academic">Academic</option><option value="exam">Exam Update</option><option value="event">Event</option></select></label>
      <label className="check-row"><input type="checkbox" checked={important} onChange={e=>setImportant(e.target.checked)}/> Mark as important</label>
      <label className="check-row"><input type="checkbox" checked={published} onChange={e=>setPublished(e.target.checked)}/> Publish immediately</label>
      <div className="form-actions"><button className="primary" disabled={saving}>{saving ? "Saving..." : editingId ? "Update announcement" : "Create announcement"}</button>{editingId && <button type="button" className="secondary" onClick={resetForm}>Cancel edit</button>}</div>
    </form>}
    {loading ? <div className="empty">Loading announcements...</div> : visibleItems.length===0 ? <div className="empty"><Bell size={32}/><b>No announcements yet</b><p>New notices from HOLOS MedEdu will appear here.</p></div> : <div className="announcement-list">{visibleItems.map(item=><article className="announcement-card" key={item.id}>
      <div className="announcement-top"><span className="badge">{(item.announcement_type || "general").replace("_"," ")}</span>{item.is_important && <span className="important-badge">Important</span>}<small>{new Date(item.created_at).toLocaleDateString()}</small></div>
      <h3>{item.title}</h3><p>{item.message}</p>
      {isAdmin && <div className="form-actions"><span className="muted">{item.is_published ? "Published" : "Draft"}</span><button className="secondary" onClick={()=>togglePublish(item)}>{item.is_published ? "Unpublish" : "Publish"}</button><button className="secondary" onClick={()=>startEdit(item)}>Edit</button><button className="danger" onClick={()=>deleteAnnouncement(item.id)}>Delete</button></div>}
    </article>)}</div>}
  </section>;
}

function ProfilePage({profile,session,courses,onSaved,setNotice}) {
  const [fullName,setFullName] = useState(profile?.full_name || "");
  const [courseId,setCourseId] = useState(profile?.course_id || session?.user?.user_metadata?.course_id || "");
  const [academicYear,setAcademicYear] = useState(profile?.academic_year || session?.user?.user_metadata?.academic_year || "");
  const [saving,setSaving] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name || "");
    setCourseId(profile?.course_id || session?.user?.user_metadata?.course_id || "");
    setAcademicYear(profile?.academic_year || session?.user?.user_metadata?.academic_year || "");
  }, [profile?.full_name,profile?.course_id,profile?.academic_year,session?.user?.id]);

  async function saveProfile(e) {
    e.preventDefault();
    const cleanName = fullName.trim();
    if (!cleanName) { setNotice("Please enter your full name."); return; }
    if (!courseId || !academicYear) { setNotice("Please select your course and academic year."); return; }
    setSaving(true); setNotice("");
    const {error} = await supabase.from("profiles")
      .update({full_name:cleanName,course_id:courseId,academic_year:academicYear})
      .eq("id",session.user.id);
    if (error) {
      setNotice("Profile update failed: " + error.message);
    } else {
      await supabase.auth.updateUser({data:{full_name:cleanName,course_id:courseId,academic_year:academicYear}});
      setNotice("Profile updated successfully.");
      await onSaved();
    }
    setSaving(false);
  }

  const field = {display:"block",width:"100%",boxSizing:"border-box",padding:"12px",marginTop:7,border:"1px solid #d8deea",borderRadius:9,fontSize:14,background:"#fff"};
  const label = {display:"block",fontWeight:600,fontSize:13,marginBottom:18,color:"#24324a"};
  const email = session?.user?.email || "";
  const role = profile?.role === "admin" ? "Administrator" : "Student";

  return <section style={{maxWidth:760}}>
    <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:16,padding:24}}>
      <div style={{display:"flex",alignItems:"center",gap:15,marginBottom:24}}>
        <div className="avatar" style={{width:58,height:58,fontSize:22}}>{(fullName || email || "H")[0].toUpperCase()}</div>
        <div><h2 style={{margin:"0 0 5px"}}>My Profile</h2><p className="muted" style={{margin:0}}>Manage your HOLOS MedEdu account details.</p></div>
      </div>
      <form onSubmit={saveProfile}>
        <label style={label}>Full name<input style={field} value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Enter your full name" maxLength={80} required/></label>
        <label style={label}>Course<select style={field} value={courseId} onChange={e=>setCourseId(e.target.value)} required><option value="">Select your course</option>{(courses||[]).map(course=><option key={course.id} value={course.id}>{course.name}</option>)}</select></label>
        <label style={label}>Academic Year<select style={field} value={academicYear} onChange={e=>setAcademicYear(e.target.value)} required><option value="">Select academic year</option>{ACADEMIC_YEARS.map(year=><option key={year} value={year}>{year}</option>)}</select></label>
        <label style={label}>Email address<input style={{...field,background:"#f4f6fa",color:"#718096"}} value={email} readOnly/><small className="muted">Email address is linked to your sign-in and cannot be changed here.</small></label>
        <label style={label}>Account type<input style={{...field,background:"#f4f6fa",color:"#718096"}} value={role} readOnly/></label>
        <button className="primary" type="submit" disabled={saving}>{saving ? "Saving..." : "Save Profile"}</button>
      </form>
    </div>
  </section>;
}

function ProgressTracker({chapters,completedChapterIds,loading,savingId,onToggle,onRefresh,subjectNames=[]}) {
  const completed = completedChapterIds.length;
  const total = chapters.length;
  const percentage = total ? Math.round((completed / total) * 100) : 0;
  const groups = subjectNames.map(name => ({
    name,
    chapters: chapters.filter(chapter => chapter.subjects?.name === name)
  }));
  return <section style={{maxWidth:900}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:18}}>
      <div><h2 style={{marginBottom:5}}>Your Learning Progress</h2><p className="muted" style={{marginTop:0}}>Tick a chapter when you have completed studying it.</p></div>
      <button className="primary" onClick={onRefresh} disabled={loading}>{loading ? "Refreshing..." : "Refresh progress"}</button>
    </div>
    <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:20,marginBottom:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}>
        <div><span className="eyebrow">OVERALL COMPLETION</span><h2 style={{fontSize:32,margin:"6px 0"}}>{percentage}%</h2><p className="muted" style={{margin:0}}>{completed} of {total} chapters completed</p></div>
        <div style={{fontSize:34}}>🎯</div>
      </div>
      <div style={{height:10,background:"#edf1f7",borderRadius:20,overflow:"hidden",marginTop:16}}><div style={{height:"100%",width:`${percentage}%`,background:"#2765a8",borderRadius:20,transition:"width .2s"}}/></div>
    </div>
    {loading ? <div className="empty">Loading your progress...</div> : total===0 ? <div className="empty"><BookOpen size={30}/><b>No chapters added yet</b><p>Chapters added by the administrator will appear here.</p></div> :
      <div style={{display:"grid",gap:16}}>
        {groups.filter(group=>group.chapters.length>0).map(group=>{
          const done=group.chapters.filter(chapter=>completedChapterIds.includes(chapter.id)).length;
          const pct=Math.round(done/group.chapters.length*100);
          return <div key={group.name} style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:18}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",marginBottom:12}}>
              <div><h3 style={{margin:"0 0 4px"}}>{group.name}</h3><small className="muted">{done}/{group.chapters.length} completed · {pct}%</small></div>
              <div style={{width:100,height:7,background:"#edf1f7",borderRadius:10,overflow:"hidden"}}><div style={{height:"100%",width:`${pct}%`,background:"#2765a8"}}/></div>
            </div>
            <div style={{display:"grid",gap:8}}>
              {group.chapters.map(chapter=><label key={chapter.id} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",border:"1px solid #edf0f5",borderRadius:9,cursor:"pointer"}}>
                <input type="checkbox" checked={completedChapterIds.includes(chapter.id)} disabled={savingId===chapter.id} onChange={()=>onToggle(chapter.id)}/>
                <span style={{flex:1,color:completedChapterIds.includes(chapter.id)?"#718096":"#24324a",textDecoration:completedChapterIds.includes(chapter.id)?"line-through":"none"}}>{chapter.title}</span>
                {savingId===chapter.id && <small className="muted">Saving...</small>}
              </label>)}
            </div>
          </div>;
        })}
      </div>}
  </section>;
}


function CourseSubjectLibrary({courseSubjects,selectedSubject,setSelectedSubject,chapters,notes,completedChapterIds,onToggleChapter,savingId,openNote,bookmarks={chapters:[],notes:[]},onToggleBookmark=()=>{},revisionChapterIds=[],onToggleRevision=()=>{}}) {
  const activeSubject = courseSubjects.find(item=>item.name===selectedSubject) || courseSubjects[0];
  const subjectChapters = chapters.filter(chapter=>chapter.subject_id===activeSubject?.id);
  const completed = subjectChapters.filter(chapter=>completedChapterIds.includes(chapter.id)).length;
  const percent = subjectChapters.length ? Math.round(completed/subjectChapters.length*100) : 0;
  return <section>
    <div className="subject-tabs">{courseSubjects.map(item=><button className={activeSubject?.id===item.id?"selected":""} onClick={()=>setSelectedSubject(item.name)} key={item.id}>{item.name}</button>)}</div>
    <div className="content-heading"><div><h2>{activeSubject?.name}</h2><p>Explore chapters, study PDFs and track your learning.</p></div><span className="count">{subjectChapters.length} chapters</span></div>
    <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:18,marginBottom:18}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",flexWrap:"wrap"}}><div><b>Subject completion</b><p className="muted" style={{margin:"5px 0 0"}}>{completed} of {subjectChapters.length} chapters completed</p></div><strong style={{fontSize:24,color:"#2765a8"}}>{percent}%</strong></div>
      <div style={{height:9,background:"#edf1f7",borderRadius:20,overflow:"hidden",marginTop:12}}><div style={{height:"100%",width:`${percent}%`,background:"#2765a8",transition:"width .2s"}}/></div>
    </div>
    {!subjectChapters.length ? <div className="empty"><BookOpen size={30}/><b>No chapters added yet</b><p>Chapter content for this subject will appear here when the administrator adds it.</p></div> : <div style={{display:"grid",gap:14}}>
      {subjectChapters.map((chapter,index)=>{
        const chapterNotes=notes.filter(note=>note.chapter_id===chapter.id);
        const done=completedChapterIds.includes(chapter.id);
        return <article key={chapter.id} style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:17}}>
          <div style={{display:"flex",alignItems:"flex-start",gap:12}}>
            <div style={{width:34,height:34,flexShrink:0,borderRadius:10,background:"#edf4fc",color:"#2765a8",display:"grid",placeItems:"center",fontWeight:700}}>{index+1}</div>
            <div style={{flex:1,minWidth:0}}><h3 style={{margin:"2px 0 5px"}}>{chapter.title}</h3><small className="muted">{chapterNotes.length} published {chapterNotes.length===1?"resource":"resources"}</small></div>
            <div style={{display:"flex",flexWrap:"wrap",gap:8,alignItems:"center",justifyContent:"flex-end"}}>
              <button className="secondary" onClick={()=>onToggleBookmark("chapters",chapter.id)}><Bookmark size={14}/> {bookmarks.chapters.includes(chapter.id)?"Saved":"Bookmark"}</button>
              <button className="secondary" onClick={()=>onToggleRevision(chapter.id)}><RotateCcw size={14}/> {revisionChapterIds.includes(chapter.id)?"In revision":"Add to revision"}</button>
              <label style={{display:"flex",alignItems:"center",gap:7,fontSize:13,whiteSpace:"nowrap",cursor:"pointer",color:done?"#16804a":"#526176"}}><input type="checkbox" checked={done} disabled={savingId===chapter.id} onChange={()=>onToggleChapter(chapter.id)}/>{savingId===chapter.id?"Saving…":done?"Completed":"Mark done"}</label>
            </div>
          </div>
          {chapterNotes.length>0 ? <div style={{display:"grid",gap:8,marginTop:14}}>{chapterNotes.map(note=><div key={note.id} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",background:"#f8fafc",borderRadius:9}}><FileText size={18} color="#2765a8"/><div style={{flex:1,minWidth:0}}><b style={{display:"block",fontSize:14}}>{note.title}</b><small className="muted">{note.is_premium?"Premium PDF":"Study PDF"}</small></div><button className="secondary" onClick={()=>onToggleBookmark("notes",note.id)}><Bookmark size={14}/> {bookmarks.notes.includes(note.id)?"Saved":"Save"}</button><button className="secondary" onClick={()=>openNote(note)}>Read PDF ↗</button></div>)}</div> : <p className="muted" style={{margin:"14px 0 0"}}>No published PDFs for this chapter yet.</p>}
        </article>;
      })}
    </div>}
  </section>;
}

function LearningCollection({title,description,emptyText,chapters=[],notes=[],onRemove,openNote,actionLabel="Remove"}) {
  if (!chapters.length && !notes.length) return <section><div className="content-heading"><div><h2>{title}</h2><p>{description}</p></div></div><div className="empty"><Bookmark size={30}/><b>{emptyText}</b></div></section>;
  return <section><div className="content-heading"><div><h2>{title}</h2><p>{description}</p></div><span className="count">{chapters.length+notes.length} saved</span></div><div style={{display:"grid",gap:12}}>
    {chapters.map(ch=><article key={ch.id} style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:12,padding:16,display:"flex",gap:12,alignItems:"center"}}><BookOpen color="#2765a8"/><div style={{flex:1}}><b>{ch.title}</b><p className="muted" style={{margin:"4px 0 0"}}>{ch.subjects?.name || "Chapter"}</p></div><button className="secondary" onClick={()=>onRemove(ch.id)}> {actionLabel}</button></article>)}
    {notes.map(n=><article key={n.id} style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:12,padding:16,display:"flex",gap:12,alignItems:"center"}}><FileText color="#2765a8"/><div style={{flex:1}}><b>{n.title}</b><p className="muted" style={{margin:"4px 0 0"}}>{n.chapters?.title || "PDF note"}</p></div><button className="secondary" onClick={()=>openNote(n)}>Read PDF</button><button className="secondary" onClick={()=>onRemove("notes",n.id)}>{actionLabel}</button></article>)}
  </div></section>;
}

function NotesList({notes,openNote}) {
  if (!notes.length) return <div className="empty"><FileText size={32}/><b>No published notes yet</b><p>When an administrator publishes PDF notes, they will appear here.</p></div>;
  return <div className="notes-grid">{notes.map(n=><div className="note-card" key={n.id}><div className="pdf-icon"><FileText size={23}/></div><div className="note-copy"><b>{n.title}</b><small>{n.chapters?.title || "Study note"}</small><p>{n.description || "PDF study material"}</p></div><button onClick={()=>openNote(n)}>Read PDF ↗</button></div>)}</div>;
}
function EmptyState({title,text}) { return <div className="empty large"><ClipboardList size={38}/><h2>{title}</h2><p>{text}</p><span className="coming">CONTENT MODULE — IN DEVELOPMENT</span></div>; }
function AdminPanel({userId,courseId,courseOptions=[],onUploaded,setNotice}) {
  const [subjects,setSubjects] = useState([]);
  const [managedCourseId,setManagedCourseId] = useState(courseId || "");
  const [managedAcademicYear,setManagedAcademicYear] = useState("3rd Year");
  useEffect(() => { if (courseId && !managedCourseId) setManagedCourseId(courseId); }, [courseId,managedCourseId]);
  const [newSubjectName,setNewSubjectName] = useState("");
  const [editingSubjectId,setEditingSubjectId] = useState("");
  const [subjectSaving,setSubjectSaving] = useState(false);
  const [chapters,setChapters] = useState([]);
  const [subjectId,setSubjectId] = useState("");
  const [chapterId,setChapterId] = useState("");
  const [title,setTitle] = useState("");
  const [description,setDescription] = useState("");
  const [premium,setPremium] = useState(false);
  const [published,setPublished] = useState(true);
  const [file,setFile] = useState(null);
  const [uploading,setUploading] = useState(false);
  const [adminNotes,setAdminNotes] = useState([]);
  const [notesLoading,setNotesLoading] = useState(false);
  const [students,setStudents] = useState([]);
  const [selectedStudent,setSelectedStudent] = useState("");
  const [selectedPremiumNote,setSelectedPremiumNote] = useState("");
  const [accessRecords,setAccessRecords] = useState([]);
  const [accessLoading,setAccessLoading] = useState(false);
  const [chapterManagerSubject,setChapterManagerSubject] = useState("");
  const [chapterManagerRows,setChapterManagerRows] = useState([]);
  const [newChapterTitle,setNewChapterTitle] = useState("");
  const [chapterSaving,setChapterSaving] = useState(false);
  const [mcqSubjectId,setMcqSubjectId] = useState("");
  const [mcqQuestion,setMcqQuestion] = useState("");
  const [mcqOptions,setMcqOptions] = useState(["","","",""]);
  const [mcqCorrect,setMcqCorrect] = useState("0");
  const [mcqExplanation,setMcqExplanation] = useState("");
  const [mcqSaving,setMcqSaving] = useState(false);
  const [adminMcqs,setAdminMcqs] = useState([]);
  const [mcqLoading,setMcqLoading] = useState(false);


  async function loadAdminMcqs() {
    setMcqLoading(true);
    const {data,error} = await supabase.from("mcqs")
      .select("id,question,is_published,subjects(name)").order("created_at",{ascending:false});
    if (error) setNotice("MCQ list error: " + error.message);
    else setAdminMcqs(data || []);
    setMcqLoading(false);
  }

  async function addMcq(e) {
    e.preventDefault();
    if (!mcqSubjectId || !mcqQuestion.trim() || mcqOptions.some(option=>!option.trim())) {
      setNotice("Select a subject and complete the question and all four options.");
      return;
    }
    setMcqSaving(true);
    const {data, error} = await supabase.rpc("admin_create_mcq", {
      p_subject_id: mcqSubjectId,
      p_question: mcqQuestion.trim(),
      p_options: mcqOptions.map(option => option.trim()),
      p_correct_option: Number(mcqCorrect),
      p_explanation: mcqExplanation.trim() || null
    });
    if (error) setNotice("Add MCQ failed: " + error.message);
    else {
      setNotice("MCQ added and published successfully.");
      setMcqQuestion(""); setMcqOptions(["","","",""]); setMcqCorrect("0"); setMcqExplanation("");
      await loadAdminMcqs();
    }
    setMcqSaving(false);
  }

  async function deleteMcq(id) {
    if (!window.confirm("Delete this MCQ permanently?")) return;
    const {error} = await supabase.from("mcqs").delete().eq("id",id);
    if (error) setNotice("Delete MCQ failed: " + error.message);
    else { setNotice("MCQ deleted."); await loadAdminMcqs(); }
  }

  async function toggleMcqPublished(mcq) {
    const {error} = await supabase.from("mcqs").update({is_published:!mcq.is_published}).eq("id",mcq.id);
    if (error) setNotice("MCQ status update failed: " + error.message);
    else { setNotice(mcq.is_published ? "MCQ unpublished." : "MCQ published."); await loadAdminMcqs(); }
  }

  async function loadAdminNotes() {
    setNotesLoading(true);
    const {data,error} = await supabase.from("notes")
      .select("id,title,description,file_path,is_premium,is_published,created_at,chapters(title,subjects(name,course_id))")
      .order("created_at",{ascending:false});
    if (error) {
      setNotice("Manage PDFs error: " + error.message);
    } else {
      setAdminNotes((data || []).filter(note => note.chapters?.subjects?.course_id === managedCourseId));
    }
    setNotesLoading(false);
  }

  useEffect(() => {
    loadAdminNotes();
    loadStudents();
    loadAccessRecords();
    loadAdminMcqs();
  }, []);

  async function loadStudents() {
    const {data,error} = await supabase.rpc("admin_list_students");
    if (error) { setNotice("Student list error: " + error.message); return; }
    setStudents(data || []);
  }

  async function loadAccessRecords() {
    const {data,error} = await supabase.from("note_access").select("user_id,note_id");
    if (error) { setNotice("Premium access list error: " + error.message); return; }
    setAccessRecords(data || []);
  }

  async function grantAccess() {
    if (!selectedStudent || !selectedPremiumNote) {
      setNotice("Please select a student and a premium PDF.");
      return;
    }
    setAccessLoading(true);
    const {data,error} = await supabase.rpc("admin_grant_note_access", {
      p_user_id: selectedStudent,
      p_note_id: selectedPremiumNote
    });
    if (error) setNotice("Grant access failed: " + error.message);
    else setNotice(data || "Premium access granted.");
    await loadAccessRecords();
    setAccessLoading(false);
  }

  async function revokeAccess(userId,noteId) {
    const confirmed = window.confirm("Revoke this student's access to this PDF?");
    if (!confirmed) return;
    setAccessLoading(true);
    const {data,error} = await supabase.rpc("admin_revoke_note_access", {
      p_user_id: userId,
      p_note_id: noteId
    });
    if (error) setNotice("Revoke access failed: " + error.message);
    else setNotice(data || "Premium access revoked.");
    await loadAccessRecords();
    setAccessLoading(false);
  }

  async function togglePublished(note) {
    const nextValue = !note.is_published;
    const {error} = await supabase.from("notes").update({is_published:nextValue}).eq("id",note.id);
    if (error) { setNotice("Publish status update failed: " + error.message); return; }
    setNotice(nextValue ? "PDF published." : "PDF unpublished.");
    await loadAdminNotes();
    await onUploaded();
  }

  async function togglePremium(note) {
    const nextValue = !note.is_premium;
    const {error} = await supabase.from("notes").update({is_premium:nextValue}).eq("id",note.id);
    if (error) { setNotice("Access status update failed: " + error.message); return; }
    setNotice(nextValue ? "PDF marked as Premium." : "PDF marked as Free.");
    await loadAdminNotes();
  }

  async function editNote(note) {
    const nextTitle = window.prompt("Edit PDF title:", note.title);
    if (nextTitle === null) return;
    if (!nextTitle.trim()) { setNotice("PDF title cannot be empty."); return; }
    const nextDescription = window.prompt("Edit description (leave blank for none):", note.description || "");
    if (nextDescription === null) return;
    const {error} = await supabase.from("notes").update({
      title:nextTitle.trim(),
      description:nextDescription.trim() || null
    }).eq("id",note.id);
    if (error) { setNotice("Edit failed: " + error.message); return; }
    setNotice("PDF details updated.");
    await loadAdminNotes();
    await onUploaded();
  }

  async function previewNote(note) {
    const { data, error } = await supabase.storage.from("medical-notes").createSignedUrl(note.file_path, 300);
    if (error) { setNotice("PDF preview failed: " + error.message); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function deleteNote(note) {
    const confirmed = window.confirm(`Delete "${note.title}" permanently? This will delete its PDF file too.`);
    if (!confirmed) return;
    const {error:rowError} = await supabase.from("notes").delete().eq("id",note.id);
    if (rowError) { setNotice("PDF record delete failed: " + rowError.message); return; }
    const {error:storageError} = await supabase.storage.from("medical-notes").remove([note.file_path]);
    if (storageError) {
      setNotice("PDF record deleted, but the storage file could not be removed: " + storageError.message + ". Please remove the orphaned file from Storage.");
    } else {
      setNotice("PDF and its record deleted.");
    }
    await loadAdminNotes();
    await onUploaded();
  }

  useEffect(() => {
    async function loadSubjects() {
      if (!managedCourseId || !managedAcademicYear) {
        setSubjects([]);
        setSubjectId("");
        setChapterManagerSubject("");
        return;
      }
      const {data,error} = await supabase.from("subjects").select("id,name,is_active").eq("course_id",managedCourseId).eq("academic_year",managedAcademicYear).order("name");
      if (error) { setNotice("Subjects load error: " + error.message); return; }
      setSubjects(data || []);
      const anatomy = (data || []).find(s => s.name === "Anatomy");
      const firstSubjectId = anatomy?.id || data?.[0]?.id || "";
      setSubjectId(firstSubjectId);
      setChapterManagerSubject(firstSubjectId);
      setMcqSubjectId(firstSubjectId);
    }
    loadSubjects();
  }, [managedCourseId,managedAcademicYear]);

  async function saveSubject(e) {
    e.preventDefault();
    const cleanName = newSubjectName.trim();
    if (!managedCourseId || !managedAcademicYear) { setNotice("Select a course and academic year first."); return; }
    if (!cleanName) { setNotice("Enter a subject name."); return; }
    setSubjectSaving(true);
    // subjects.slug is NOT NULL; generate a stable, course-scoped slug on save.
    const baseSlug = cleanName.toLowerCase()
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "subject";
    const subjectSlug = `${baseSlug}-${String(managedCourseId).slice(0, 8)}`;
    const result = editingSubjectId
      ? await supabase.from("subjects").update({ name: cleanName, slug: subjectSlug, academic_year: managedAcademicYear }).eq("id", editingSubjectId).eq("course_id", managedCourseId)
      : await supabase.from("subjects").insert({ name: cleanName, slug: subjectSlug, course_id: managedCourseId, academic_year: managedAcademicYear, is_active: true });
    if (result.error) {
      setNotice("Subject save failed: " + result.error.message);
    } else {
      setNotice(editingSubjectId ? "Subject updated." : "Subject added.");
      setNewSubjectName("");
      setEditingSubjectId("");
      await reloadCourseSubjects();
    }
    setSubjectSaving(false);
  }

  async function reloadCourseSubjects() {
    if (!managedCourseId || !managedAcademicYear) return;
    const { data, error } = await supabase.from("subjects")
      .select("id,name,is_active").eq("course_id", managedCourseId).eq("academic_year", managedAcademicYear).order("name");
    if (error) { setNotice("Subjects refresh error: " + error.message); return; }
    setSubjects(data || []);
    if (!(data || []).some(item => item.id === subjectId)) {
      const nextId = data?.[0]?.id || "";
      setSubjectId(nextId);
      setChapterManagerSubject(nextId);
      setMcqSubjectId(nextId);
    }
  }

  async function toggleSubjectActive(item) {
    const { error } = await supabase.from("subjects")
      .update({ is_active: item.is_active === false }).eq("id", item.id).eq("course_id", managedCourseId);
    if (error) setNotice("Subject status update failed: " + error.message);
    else { setNotice(item.is_active === false ? "Subject activated." : "Subject hidden from students."); await reloadCourseSubjects(); }
  }

  async function deleteSubject(item) {
    const [{ count: chapterCount, error: chapterError }, { count: mcqCount, error: mcqError }] = await Promise.all([
      supabase.from("chapters").select("id", { count: "exact", head: true }).eq("subject_id", item.id),
      supabase.from("mcqs").select("id", { count: "exact", head: true }).eq("subject_id", item.id)
    ]);
    if (chapterError || mcqError) { setNotice("Could not check subject dependencies: " + (chapterError?.message || mcqError?.message)); return; }
    if ((chapterCount || 0) > 0 || (mcqCount || 0) > 0) {
      setNotice(`Cannot delete ${item.name}: it has ${chapterCount || 0} chapter(s) and ${mcqCount || 0} MCQ(s). Hide it instead to preserve student data.`);
      return;
    }
    if (!window.confirm(`Delete subject "${item.name}"? This subject has no chapters or MCQs.`)) return;
    const { error } = await supabase.from("subjects").delete().eq("id", item.id).eq("course_id", managedCourseId);
    if (error) setNotice("Subject delete failed: " + error.message);
    else { setNotice("Subject deleted."); await reloadCourseSubjects(); }
  }

  useEffect(() => {
    if (!subjectId) { setChapters([]); setChapterId(""); return; }
    async function loadChapters() {
      const {data,error} = await supabase.from("chapters").select("id,title,subject_id").eq("subject_id",subjectId).order("sort_order");
      if (error) { setNotice("Chapters load error: " + error.message); return; }
      setChapters(data || []);
      setChapterId("");
    }
    loadChapters();
  }, [subjectId]);

  useEffect(() => {
    if (chapterManagerSubject) loadChapterManagerRows();
    else setChapterManagerRows([]);
  }, [chapterManagerSubject]);

  async function loadChapterManagerRows() {
    if (!chapterManagerSubject) return;
    const { data, error } = await supabase.from("chapters")
      .select("id,title,sort_order")
      .eq("subject_id", chapterManagerSubject)
      .order("sort_order", { ascending: true });
    if (error) { setNotice("Chapter manager error: " + error.message); return; }
    setChapterManagerRows(data || []);
  }

  async function addChapter(e) {
    e.preventDefault();
    if (!chapterManagerSubject || !newChapterTitle.trim()) {
      setNotice("Select a subject and enter a chapter name.");
      return;
    }
    const duplicate = chapterManagerRows.some(item => item.title.trim().toLowerCase() === newChapterTitle.trim().toLowerCase());
    if (duplicate) { setNotice("This chapter already exists for the selected subject."); return; }
    setChapterSaving(true);
    const nextOrder = chapterManagerRows.reduce((max, item) => Math.max(max, Number(item.sort_order) || 0), 0) + 1;
    const { error } = await supabase.from("chapters").insert({
      subject_id: chapterManagerSubject,
      title: newChapterTitle.trim(),
      sort_order: nextOrder
    });
    if (error) setNotice("Add chapter failed: " + error.message);
    else {
      setNewChapterTitle("");
      setNotice("Chapter added successfully.");
      await loadChapterManagerRows();
      await loadStudyChaptersForUpload();
    }
    setChapterSaving(false);
  }

  async function loadStudyChaptersForUpload() {
    if (!subjectId) return;
    const { data, error } = await supabase.from("chapters")
      .select("id,title,subject_id").eq("subject_id", subjectId).order("sort_order");
    if (error) { setNotice("Upload chapter list error: " + error.message); return; }
    setChapters(data || []);
  }

  async function moveChapter(index, direction) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= chapterManagerRows.length) return;
    const reordered = [...chapterManagerRows];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
    setChapterSaving(true);
    for (let position = 0; position < reordered.length; position++) {
      const { error } = await supabase.from("chapters")
        .update({ sort_order: position + 1 })
        .eq("id", reordered[position].id);
      if (error) {
        setNotice("Reorder failed: " + error.message);
        await loadChapterManagerRows();
        setChapterSaving(false);
        return;
      }
    }
    setNotice("Chapter order updated.");
    await loadChapterManagerRows();
    await loadStudyChaptersForUpload();
    setChapterSaving(false);
  }

  async function renameChapter(chapter) {
    const nextTitle = window.prompt("Edit chapter name:", chapter.title);
    if (nextTitle === null) return;
    if (!nextTitle.trim()) { setNotice("Chapter name cannot be empty."); return; }
    const duplicate = chapterManagerRows.some(item => item.id !== chapter.id && item.title.trim().toLowerCase() === nextTitle.trim().toLowerCase());
    if (duplicate) { setNotice("Another chapter with this name already exists for the selected subject."); return; }
    const { error } = await supabase.from("chapters")
      .update({ title: nextTitle.trim() }).eq("id", chapter.id);
    if (error) setNotice("Rename chapter failed: " + error.message);
    else {
      setNotice("Chapter name updated.");
      await loadChapterManagerRows();
      await loadStudyChaptersForUpload();
      await onUploaded();
    }
  }

  async function deleteChapter(chapter) {
    setChapterSaving(true);
    try {
      const [{ count: noteCount, error: noteCheckError }, { count: progressCount, error: progressCheckError }] = await Promise.all([
        supabase.from("notes").select("id", { count: "exact", head: true }).eq("chapter_id", chapter.id),
        supabase.from("student_chapter_progress").select("id", { count: "exact", head: true }).eq("chapter_id", chapter.id)
      ]);
      if (noteCheckError) throw noteCheckError;
      if (progressCheckError) throw progressCheckError;
      if ((noteCount || 0) > 0 || (progressCount || 0) > 0) {
        setNotice(`Cannot delete "${chapter.title}" yet. It has ${noteCount || 0} PDF note(s) and ${progressCount || 0} student progress record(s). Move or remove those records first.`);
        return;
      }
      const confirmed = window.confirm(`Delete chapter "${chapter.title}" permanently? This chapter has no PDFs or student progress records.`);
      if (!confirmed) return;
      const { error } = await supabase.from("chapters").delete().eq("id", chapter.id);
      if (error) throw error;
      setNotice("Chapter deleted successfully.");
      await loadChapterManagerRows();
      await loadStudyChaptersForUpload();
    } catch (error) {
      setNotice("Delete chapter failed: " + (error.message || "Please try again."));
    } finally {
      setChapterSaving(false);
    }
  }

  async function handleUpload(e) {
    e.preventDefault();
    setNotice("");
    if (!file) { setNotice("Please choose a PDF file."); return; }
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) { setNotice("Only PDF files are allowed."); return; }
    if (file.size > 20 * 1024 * 1024) { setNotice("PDF must be 20 MB or smaller."); return; }
    if (!subjectId || !chapterId) { setNotice("Please select a subject and chapter."); return; }
    if (!title.trim()) { setNotice("Please enter a PDF title."); return; }

    setUploading(true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${subjectId}/${chapterId}/${Date.now()}-${safeName}`;
    try {
      const {error:uploadError} = await supabase.storage.from("medical-notes").upload(filePath,file,{contentType:"application/pdf",upsert:false});
      if (uploadError) throw uploadError;
      const {error:insertError} = await supabase.from("notes").insert({
        chapter_id:chapterId, title:title.trim(), description:description.trim() || null,
        file_path:filePath, is_premium:premium, is_published:published, created_by:userId
      });
      if (insertError) {
        await supabase.storage.from("medical-notes").remove([filePath]);
        throw insertError;
      }
      setNotice("PDF uploaded successfully!");
      setTitle(""); setDescription(""); setFile(null); setPremium(false); setPublished(true);
      const input=document.getElementById("holos-pdf-file");
      if (input) input.value="";
      await onUploaded();
      await loadAdminNotes();
    } catch(err) {
      setNotice("Upload failed: " + (err.message || "Please try again."));
    } finally { setUploading(false); }
  }

  const field={display:"block",width:"100%",boxSizing:"border-box",padding:"11px 12px",marginTop:6,border:"1px solid #d8deea",borderRadius:9,background:"#fff",fontSize:14};
  const label={display:"block",fontWeight:600,fontSize:13,marginBottom:16,color:"#24324a"};
  return <section className="admin-panel">
    <div className="admin-head"><ShieldCheck size={30}/><div><h2>Admin workspace</h2><p>Upload and publish PDF study materials</p></div></div>
    <div style={{maxWidth:680,background:"#fff",padding:22,borderRadius:14,border:"1px solid #e5eaf2",marginTop:20}}>
      <h3 style={{marginTop:0}}>Subject Management</h3>
      <p style={{fontSize:13,color:"#718096",marginTop:-8}}>Manage subjects for your selected course. Existing chapters, notes and progress are preserved.</p>
      {!managedCourseId ? <p className="muted">Select a course to manage subjects.</p> : <>
        <label style={label}>Course
          <select style={field} value={managedCourseId} onChange={e=>{setManagedCourseId(e.target.value);setEditingSubjectId("");setNewSubjectName("");}}>
            <option value="">Select course</option>{courseOptions.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label style={label}>Academic Year
          <select style={field} value={managedAcademicYear} onChange={e=>{setManagedAcademicYear(e.target.value);setEditingSubjectId("");setNewSubjectName("");}}>
            {ACADEMIC_YEARS.map(y=><option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <form onSubmit={saveSubject} style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:16}}>
          <input style={{...field,flex:"1 1 240px",marginTop:0}} value={newSubjectName} onChange={e=>setNewSubjectName(e.target.value)} placeholder="Enter subject name" required/>
          <button className="primary" type="submit" disabled={subjectSaving}>{subjectSaving ? "Saving..." : editingSubjectId ? "Update Subject" : "Add Subject"}</button>
          {editingSubjectId && <button type="button" className="secondary" onClick={()=>{setEditingSubjectId("");setNewSubjectName("");}}>Cancel</button>}
        </form>
        {subjects.length===0 ? <p className="muted">No subjects configured for this course yet.</p> :
          <div style={{display:"grid",gap:8}}>
            {subjects.map(item=><div key={item.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap",border:"1px solid #edf0f5",borderRadius:9,padding:"10px 12px"}}>
              <div><b>{item.name}</b><small style={{display:"block",color:item.is_active===false?"#a45b18":"#18794e"}}>{item.is_active===false?"Hidden":"Active"}</small></div>
              <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                <button type="button" onClick={()=>{setEditingSubjectId(item.id);setNewSubjectName(item.name);}}>Edit</button>
                <button type="button" onClick={()=>toggleSubjectActive(item)}>{item.is_active===false?"Activate":"Hide"}</button>
                <button type="button" onClick={()=>deleteSubject(item)} style={{color:"#b42318"}}>Delete</button>
              </div>
            </div>)}
          </div>}
      </>}
    </div>

    <form onSubmit={handleUpload} style={{maxWidth:680,background:"#fff",padding:22,borderRadius:14,border:"1px solid #e5eaf2",marginTop:20}}>
      <h3 style={{marginTop:0,marginBottom:18}}>Upload new PDF</h3>
      <label style={label}>Subject
        <select style={field} value={subjectId} onChange={e=>setSubjectId(e.target.value)} required>
          <option value="">Select subject</option>
          {subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <label style={label}>Chapter
        <select style={field} value={chapterId} onChange={e=>setChapterId(e.target.value)} required>
          <option value="">Select chapter</option>
          {chapters.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        {subjectId && chapters.length===0 && <small style={{color:"#a45b18"}}>No chapter found for this subject. Add a chapter in Supabase first.</small>}
      </label>
      <label style={label}>PDF title
        <input style={field} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Popliteal Fossa" required/>
      </label>
      <label style={label}>Description (optional)
        <textarea style={{...field,minHeight:80,resize:"vertical"}} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Short description of this PDF"/>
      </label>
      <label style={label}>Choose PDF (maximum 20 MB)
        <input id="holos-pdf-file" style={field} type="file" accept="application/pdf,.pdf" onChange={e=>setFile(e.target.files?.[0] || null)} required/>
        {file && <small style={{display:"block",marginTop:7,color:"#526176"}}>Selected: {file.name} · {(file.size/1024/1024).toFixed(2)} MB</small>}
      </label>
      <div style={{display:"flex",gap:22,flexWrap:"wrap",marginBottom:20}}>
        <label style={{display:"flex",alignItems:"center",gap:8,fontSize:14}}><input type="checkbox" checked={premium} onChange={e=>setPremium(e.target.checked)}/> Premium note</label>
        <label style={{display:"flex",alignItems:"center",gap:8,fontSize:14}}><input type="checkbox" checked={published} onChange={e=>setPublished(e.target.checked)}/> Publish immediately</label>
      </div>
      <button className="primary" type="submit" disabled={uploading || !chapters.length} style={{display:"inline-flex",alignItems:"center",gap:8}}>
        <Upload size={17}/>{uploading ? "Uploading..." : "Upload PDF"}
      </button>
    </form>

    <div style={{maxWidth:680,background:"#fff",padding:22,borderRadius:14,border:"1px solid #e5eaf2",marginTop:20}}>
      <h3 style={{marginTop:0}}>Chapter Management</h3>
      <p style={{fontSize:13,color:"#718096",marginTop:-8}}>Add chapters to a subject and update chapter names.</p>
      <label style={label}>Select subject
        <select style={field} value={chapterManagerSubject} onChange={e=>setChapterManagerSubject(e.target.value)}>
          <option value="">Choose a subject</option>
          {subjects.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <form onSubmit={addChapter} style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap",marginBottom:16}}>
        <input style={{...field,flex:"1 1 240px",marginTop:0}} value={newChapterTitle} onChange={e=>setNewChapterTitle(e.target.value)} placeholder="Enter new chapter name" />
        <button className="primary" type="submit" disabled={chapterSaving || !chapterManagerSubject}>{chapterSaving ? "Adding..." : "Add Chapter"}</button>
      </form>
      {!chapterManagerSubject ? <p className="muted">Choose a subject to manage its chapters.</p> : chapterManagerRows.length===0 ? <p className="muted">No chapters added for this subject yet.</p> :
        <div style={{display:"grid",gap:8}}>
          {chapterManagerRows.map((chapter,index)=><div key={chapter.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,border:"1px solid #edf0f5",borderRadius:9,padding:"10px 12px"}}>
            <div><b style={{color:"#24324a"}}>{index+1}. {chapter.title}</b><small style={{display:"block",color:"#718096"}}>Order: {chapter.sort_order ?? index+1}</small></div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",justifyContent:"flex-end"}}>
              <button type="button" onClick={()=>moveChapter(index,-1)} disabled={chapterSaving || index===0} aria-label="Move chapter up">↑</button>
              <button type="button" onClick={()=>moveChapter(index,1)} disabled={chapterSaving || index===chapterManagerRows.length-1} aria-label="Move chapter down">↓</button>
              <button type="button" onClick={()=>renameChapter(chapter)} disabled={chapterSaving}>Edit name</button>
              <button type="button" onClick={()=>deleteChapter(chapter)} disabled={chapterSaving} style={{color:"#b42318"}}>Delete</button>
            </div>
          </div>)}
        </div>}
    </div>

    <div style={{maxWidth:680,background:"#fff",padding:22,borderRadius:14,border:"1px solid #e5eaf2",marginTop:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
        <div>
          <h3 style={{margin:0}}>Manage PDFs</h3>
          <p style={{margin:"6px 0 0",fontSize:13,color:"#718096"}}>Uploaded study materials</p>
        </div>
        <button type="button" className="primary" onClick={loadAdminNotes} disabled={notesLoading}>
          {notesLoading ? "Refreshing..." : "Refresh list"}
        </button>
      </div>
      {notesLoading ? <p style={{marginTop:18}}>Loading PDFs...</p> :
        adminNotes.length===0 ? <p style={{marginTop:18,color:"#718096"}}>No PDFs found yet.</p> :
        <div style={{display:"grid",gap:12,marginTop:18}}>
          {adminNotes.map(note=><div key={note.id} style={{border:"1px solid #e5eaf2",borderRadius:10,padding:14}}>
            <div style={{fontWeight:700,color:"#203653"}}>{note.title}</div>
            <div style={{fontSize:13,color:"#718096",marginTop:5}}>
              {note.chapters?.subjects?.name || "Subject"} · {note.chapters?.title || "Chapter"}
            </div>
            {note.description && <div style={{fontSize:13,marginTop:7,color:"#526174"}}>{note.description}</div>}
            <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>
              <span style={{fontSize:11,padding:"4px 8px",borderRadius:20,background:note.is_published?"#e8f7ef":"#fff3df",color:note.is_published?"#207448":"#946200"}}>
                {note.is_published ? "Published" : "Unpublished"}
              </span>
              <span style={{fontSize:11,padding:"4px 8px",borderRadius:20,background:note.is_premium?"#f1eaff":"#edf4ff",color:note.is_premium?"#6841a5":"#315f91"}}>
                {note.is_premium ? "Premium" : "Free"}
              </span>
            </div>
            <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}>
              <button type="button" onClick={()=>previewNote(note)}>Preview PDF</button>
              <button type="button" onClick={()=>editNote(note)}>Edit details</button>
              <button type="button" onClick={()=>togglePublished(note)}>{note.is_published ? "Unpublish" : "Publish"}</button>
              <button type="button" onClick={()=>togglePremium(note)}>{note.is_premium ? "Make Free" : "Make Premium"}</button>
              <button type="button" onClick={()=>deleteNote(note)} style={{color:"#b42318"}}>Delete</button>
            </div>
          </div>)}
        </div>
      }
    </div>

    <div style={{maxWidth:680,background:"#fff",padding:22,borderRadius:14,border:"1px solid #e5eaf2",marginTop:20}}>
      <h3 style={{marginTop:0}}>Premium Access Manager</h3>
      <p style={{fontSize:13,color:"#718096",marginTop:-8}}>Grant or revoke access to individual premium PDFs.</p>
      <label style={label}>Select student
        <select style={field} value={selectedStudent} onChange={e=>setSelectedStudent(e.target.value)}>
          <option value="">Choose a student</option>
          {students.map(student=><option key={student.user_id} value={student.user_id}>{student.full_name || "Student"} — {student.email}</option>)}
        </select>
      </label>
      <label style={label}>Select premium PDF
        <select style={field} value={selectedPremiumNote} onChange={e=>setSelectedPremiumNote(e.target.value)}>
          <option value="">Choose a published premium PDF</option>
          {adminNotes.filter(note=>note.is_premium && note.is_published).map(note=><option key={note.id} value={note.id}>{note.title}</option>)}
        </select>
      </label>
      <button type="button" className="primary" onClick={grantAccess} disabled={accessLoading || !students.length || !adminNotes.some(note=>note.is_premium && note.is_published)}>
        {accessLoading ? "Please wait..." : "Grant Premium Access"}
      </button>
      {!students.length && <p style={{fontSize:13,color:"#a45b18"}}>No student accounts found yet.</p>}
      {adminNotes.filter(note=>note.is_premium && note.is_published).length===0 && <p style={{fontSize:13,color:"#a45b18"}}>No published premium PDFs. Mark a PDF as Premium and Published first.</p>}
      <h4 style={{marginBottom:8,marginTop:22}}>Active access</h4>
      {accessRecords.length===0 ? <p style={{fontSize:13,color:"#718096"}}>No premium access granted yet.</p> :
        <div style={{display:"grid",gap:9}}>
          {accessRecords.map(record=>{
            const student=students.find(item=>item.user_id===record.user_id);
            const note=adminNotes.find(item=>item.id===record.note_id);
            return <div key={`${record.user_id}-${record.note_id}`} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap",borderTop:"1px solid #edf0f5",paddingTop:9}}>
              <div style={{fontSize:13}}><b>{student?.full_name || student?.email || "Student"}</b><div style={{color:"#718096"}}>{note?.title || "PDF"}</div></div>
              <button type="button" onClick={()=>revokeAccess(record.user_id,record.note_id)} disabled={accessLoading} style={{color:"#b42318"}}>Revoke</button>
            </div>;
          })}
        </div>
      }
    </div>


    <div style={{maxWidth:680,background:"#fff",padding:22,borderRadius:14,border:"1px solid #e5eaf2",marginTop:20}}>
      <h3 style={{marginTop:0}}>MCQ Question Bank</h3>
      <p style={{fontSize:13,color:"#718096",marginTop:-8}}>Create subject-wise multiple-choice questions for students.</p>
      <form onSubmit={addMcq}>
        <label style={label}>Subject
          <select style={field} value={mcqSubjectId} onChange={e=>setMcqSubjectId(e.target.value)} required>
            <option value="">Select subject</option>
            {subjects.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label style={label}>Question
          <textarea style={{...field,minHeight:75}} value={mcqQuestion} onChange={e=>setMcqQuestion(e.target.value)} placeholder="Enter your MCQ question" required/>
        </label>
        {mcqOptions.map((option,index)=><label style={label} key={index}>Option {String.fromCharCode(65+index)}
          <input style={field} value={option} onChange={e=>setMcqOptions(current=>current.map((value,i)=>i===index?e.target.value:value))} placeholder={`Enter option ${String.fromCharCode(65+index)}`} required/>
        </label>)}
        <label style={label}>Correct answer
          <select style={field} value={mcqCorrect} onChange={e=>setMcqCorrect(e.target.value)}>{mcqOptions.map((_,index)=><option key={index} value={index}>Option {String.fromCharCode(65+index)}</option>)}</select>
        </label>
        <label style={label}>Explanation (optional)
          <textarea style={{...field,minHeight:65}} value={mcqExplanation} onChange={e=>setMcqExplanation(e.target.value)} placeholder="Explain why this answer is correct"/>
        </label>
        <button className="primary" type="submit" disabled={mcqSaving}>{mcqSaving?"Saving...":"Add & Publish MCQ"}</button>
      </form>
      <h4 style={{marginTop:24}}>Existing MCQs</h4>
      {mcqLoading ? <p>Loading MCQs...</p> : adminMcqs.length===0 ? <p className="muted">No MCQs added yet.</p> : <div style={{display:"grid",gap:9}}>
        {adminMcqs.map(item=><div key={item.id} style={{borderTop:"1px solid #edf0f5",paddingTop:10}}>
          <b>{item.question}</b><small style={{display:"block",color:"#718096"}}>{item.subjects?.name || "Subject"} · {item.is_published?"Published":"Unpublished"}</small>
          <div style={{display:"flex",gap:8,marginTop:7}}><button type="button" onClick={()=>toggleMcqPublished(item)}>{item.is_published?"Unpublish":"Publish"}</button><button type="button" onClick={()=>deleteMcq(item.id)} style={{color:"#b42318"}}>Delete</button></div>
        </div>)}
      </div>}
    </div>

    <div className="admin-checks" style={{marginTop:20}}>
      <span>✓ Five core subjects configured</span><span>✓ Private PDF storage bucket: medical-notes</span>
      <span>✓ PDF links are generated securely when opened</span>
    </div>
  </section>;
}


function MCQPractice({userId,courseId,courseSubjects=[]}) {
  const [subject,setSubject] = useState("");
  const [questions,setQuestions] = useState([]);
  const [loading,setLoading] = useState(false);
  const [notice,setNotice] = useState("");
  const [questionLimit,setQuestionLimit] = useState("10");
  const [testMode,setTestMode] = useState("exam");
  const [practiceRevealed,setPracticeRevealed] = useState(false);
  const [practiceFeedback,setPracticeFeedback] = useState({});
  const [serverResult,setServerResult] = useState(null);
  const [checkingAnswer,setCheckingAnswer] = useState(false);
  const [submittingTest,setSubmittingTest] = useState(false);
  const [testQuestions,setTestQuestions] = useState([]);
  const [answers,setAnswers] = useState({});
  const [index,setIndex] = useState(0);
  const [secondsLeft,setSecondsLeft] = useState(0);
  const [testState,setTestState] = useState("setup");
  const [reviewOpen,setReviewOpen] = useState(false);
  const [history,setHistory] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      const {data,error} = await supabase.from("mcq_test_attempts")
        .select("id,subject,score,total_questions,percentage,attempted_at")
        .eq("user_id", userId)
        .order("attempted_at", {ascending:false})
        .limit(20);
      if (!active) return;
      if (error) {
        setNotice("Online test history could not load: " + error.message);
        try {
          const saved = JSON.parse(localStorage.getItem("holos_mcq_history") || "[]");
          setHistory(Array.isArray(saved) ? saved : []);
        } catch { setHistory([]); }
      } else {
        setHistory((data || []).map(item => ({
          id:item.id, subject:item.subject, score:item.score,
          total:item.total_questions, percentage:Number(item.percentage),
          date:new Date(item.attempted_at).toLocaleString()
        })));
      }
    }
    loadHistory();
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (courseSubjects.length && !courseSubjects.some(item=>item.name===subject)) setSubject(courseSubjects[0].name);
    if (!courseSubjects.length) { setQuestions([]); setSubject(""); }
  }, [courseId,courseSubjects]);

  useEffect(() => {
    if (courseId && subject) loadQuestions();
    else setQuestions([]);
  }, [subject,courseId]);

  useEffect(() => {
    if (testState !== "running" || testMode !== "exam") return;
    const timer = window.setInterval(() => {
      setSecondsLeft(value => {
        if (value <= 1) {
          window.clearInterval(timer);
          finishTest();
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [testState, answers, testQuestions, testMode]);

  async function loadQuestions() {
    setLoading(true);
    setNotice("");
    setTestState("setup");
    setAnswers({});
    setIndex(0);
    setReviewOpen(false);
    setPracticeRevealed(false);
    const selectedSubject = courseSubjects.find(item => item.name === subject);
    if (!selectedSubject) { setQuestions([]); setLoading(false); return; }
    const {data,error} = await supabase.from("student_mcqs")
      .select("id,question,options,subject_id")
      .eq("is_published",true).eq("subject_id",selectedSubject.id).order("created_at",{ascending:true});
    if (error) {
      setNotice(error.message);
      setQuestions([]);
    } else {
      setQuestions(data || []);
    }
    setLoading(false);
  }

  function startTest(mode = testMode) {
    setTestMode(mode);
    setPracticeRevealed(false);
    const count = Math.min(Number(questionLimit), questions.length);
    const selectedQuestions = questions.slice(0, count);
    if (!selectedQuestions.length) return;
    setTestQuestions(selectedQuestions);
    setAnswers({});
    setPracticeFeedback({});
    setServerResult(null);
    setIndex(0);
    setReviewOpen(false);
    setSecondsLeft(mode === "exam" ? selectedQuestions.length * 60 : 0);
    setTestState("running");
  }

  async function chooseAnswer(optionIndex) {
    if (testState !== "running" || checkingAnswer) return;
    if (testMode === "practice" && practiceRevealed) return;
    const question = testQuestions[index];
    setAnswers(current => ({...current, [question.id]: optionIndex}));
    if (testMode === "practice") {
      setCheckingAnswer(true);
      const {data,error} = await supabase.rpc("check_mcq_answer", {
        p_question_id: question.id,
        p_selected_option: optionIndex
      });
      setCheckingAnswer(false);
      if (error) {
        setNotice("Answer verification failed: " + error.message);
        return;
      }
      setPracticeFeedback(current => ({...current, [question.id]: data}));
      setPracticeRevealed(true);
    }
  }

  function nextPracticeQuestion() {
    if (index + 1 < testQuestions.length) {
      setIndex(value => value + 1);
      setPracticeRevealed(false);
    } else {
      finishTest();
    }
  }

  async function finishTest(finalAnswers = answers, finalQuestions = testQuestions) {
    if (testState !== "running" || !finalQuestions.length || submittingTest) return;
    setSubmittingTest(true);
    const payload = finalQuestions.map(question => ({
      question_id: question.id,
      selected_option: finalAnswers[question.id] === undefined ? null : Number(finalAnswers[question.id])
    }));
    const {data,error} = await supabase.rpc("submit_mcq_test", {p_answers: payload});
    if (error) {
      setSubmittingTest(false);
      setNotice("Server-side grading failed: " + error.message + ". Your test is still open; please try submitting again.");
      return;
    }
    const result = {
      id: data.attempt_id || Date.now(),
      subject: data.subject || subject,
      date: new Date().toLocaleString(),
      score: Number(data.score),
      total: Number(data.total_questions),
      percentage: Number(data.percentage)
    };
    setServerResult(result);
    setSubmittingTest(false);
    setTestState("result");
    setNotice("Test result calculated and saved by the server.");
    const {data:historyData} = await supabase.from("mcq_test_attempts")
      .select("id,subject,score,total_questions,percentage,attempted_at")
      .eq("user_id",userId).order("attempted_at",{ascending:false}).limit(20);
    if (historyData) setHistory(historyData.map(item=>({
      id:item.id,subject:item.subject,score:item.score,total:item.total_questions,
      percentage:Number(item.percentage),date:new Date(item.attempted_at).toLocaleString()
    })));
  }

  function formatTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2,"0")}:${String(seconds).padStart(2,"0")}`;
  }

  const current = testQuestions[index];
  const score = Number(serverResult?.score || 0);
  const attempted = testQuestions.filter(question =>
    answers[question.id] !== undefined
  ).length;

  return <section style={{maxWidth:820}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:18}}>
      <div><h2 style={{marginBottom:4}}>MCQ Practice</h2><p className="muted" style={{marginTop:0}}>Choose a subject and test your knowledge.</p></div>
      <select value={subject} onChange={e=>setSubject(e.target.value)} style={{padding:11,border:"1px solid #d8deea",borderRadius:9}} disabled={testState==="running"}>
        {courseSubjects.map(item=><option key={item.id}>{item.name}</option>)}
      </select>
    </div>
    {!courseId ? <div className="empty">Please select your course in My Profile first.</div> : !courseSubjects.length ? <div className="empty">No subjects are configured for your course yet.</div> : notice && <div className="notice">{notice}</div>}
    {courseId && courseSubjects.length>0 && (loading ? <div className="empty">Loading questions...</div> :
      questions.length===0 ? <div className="empty"><ClipboardList size={30}/><b>No questions available</b><p>Questions for {subject} will appear here when the administrator publishes them.</p></div> :
      testState==="setup" ? <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:22}}>
        <h3 style={{marginTop:0}}>Prepare your test</h3>
        <p className="muted">{questions.length} published question(s) available in {subject}.</p>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",margin:"16px 0"}}>
          <button type="button" className={testMode==="practice"?"primary":"secondary"} onClick={()=>setTestMode("practice")}>Practice Mode</button>
          <button type="button" className={testMode==="exam"?"primary":"secondary"} onClick={()=>setTestMode("exam")}>Exam Mode</button>
        </div>
        <p className="muted">{testMode==="practice"?"Get instant feedback and explanations after every answer. No timer.":"Answer all questions under a timer. Review answers after submitting."}</p>
        <label style={{display:"block",fontWeight:600,fontSize:14,margin:"18px 0"}}>
          Number of questions
          <select value={questionLimit} onChange={e=>setQuestionLimit(e.target.value)} style={{display:"block",width:"100%",padding:11,marginTop:7,border:"1px solid #d8deea",borderRadius:9}}>
            <option value="10">10 Questions</option>
            <option value="20">20 Questions</option>
            <option value="30">30 Questions</option>
            <option value="50">50 Questions</option>
          </select>
        </label>
        <p className="muted">{testMode==="practice"?"No time limit. Feedback appears after each answer.":"Time limit: 1 minute per question."} The session will use up to {Math.min(Number(questionLimit),questions.length)} available question(s).</p>
        <button className="primary" onClick={()=>startTest(testMode)}>{testMode==="practice"?"Start Practice":"Start Exam"}</button>
      </div> :
      testState==="running" && current ? <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:22}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",marginBottom:18}}>
          <b>Question {index+1} of {testQuestions.length}</b>
          {testMode==="exam" ? <span style={{fontWeight:700,color:secondsLeft<=60?"#b42318":"#2765a8"}}>Time left: {formatTime(secondsLeft)}</span> : <span style={{fontWeight:700,color:"#207448"}}>Practice Mode · Instant feedback</span>}
        </div>
        <div style={{height:7,background:"#edf1f7",borderRadius:10,overflow:"hidden",marginBottom:18}}>
          <div style={{height:"100%",width:`${((index+1)/testQuestions.length)*100}%`,background:"#2765a8"}}/>
        </div>
        <h3 style={{lineHeight:1.5}}>{current.question}</h3>
        <div style={{display:"grid",gap:10,marginTop:18}}>
          {(Array.isArray(current.options)?current.options:[]).map((option,i)=><button key={i} type="button" onClick={()=>chooseAnswer(i)} disabled={checkingAnswer || (testMode === "practice" && practiceRevealed)} style={{textAlign:"left",padding:13,borderRadius:9,border:answers[current.id]===i?"2px solid #2765a8":"1px solid #dfe5ee",background:answers[current.id]===i?"#edf4ff":"#fff",color:"#24324a"}}>{String.fromCharCode(65+i)}. {option}</button>)}
        </div>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,marginTop:20,flexWrap:"wrap"}}>
          <button type="button" onClick={()=>setIndex(value=>Math.max(0,value-1))} disabled={index===0}>Previous</button>
          {testMode === "practice" ?
            <button className="primary" disabled={!practiceRevealed} onClick={nextPracticeQuestion}>{index+1<testQuestions.length?"Next Question":"Finish Practice"}</button> :
            index+1<testQuestions.length ?
              <button className="primary" onClick={()=>setIndex(value=>value+1)}>Next Question</button> :
              <button className="primary" onClick={()=>finishTest()}>Submit Test</button>}
        </div>
        {testMode === "practice" && checkingAnswer && <p className="muted">Checking your answer securely...</p>}
        {testMode === "practice" && practiceRevealed && current && practiceFeedback[current.id] && <div style={{marginTop:18,padding:14,borderRadius:10,background:practiceFeedback[current.id].is_correct?"#ecfdf3":"#fff1f0",border:"1px solid #dfe5ee"}}>
          <b style={{color:practiceFeedback[current.id].is_correct?"#207448":"#b42318"}}>{practiceFeedback[current.id].is_correct?"Correct answer!":"Not quite. Keep learning!"}</b>
          <p style={{margin:"8px 0"}}>Correct answer: {String.fromCharCode(65+Number(practiceFeedback[current.id].correct_option))}. {current.options?.[Number(practiceFeedback[current.id].correct_option)]}</p>
          {practiceFeedback[current.id].explanation && <p className="muted" style={{marginBottom:0}}>{practiceFeedback[current.id].explanation}</p>}
        </div>}
        <p className="muted" style={{marginBottom:0}}>Attempted: {attempted} / {testQuestions.length}</p>
      </div> :
      <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:22}}>
        <div style={{textAlign:"center",padding:"12px 0 22px"}}>
          <h2>Test completed!</h2>
          <p className="muted">Your result in {subject}</p>
          <h1 style={{fontSize:44,color:"#2765a8",margin:"8px 0"}}>{serverResult?.score ?? 0} / {serverResult?.total ?? testQuestions.length}</h1>
          <h3>{serverResult?.percentage ?? 0}% correct</h3>
          <p className="muted">Attempted {attempted} of {testQuestions.length} questions · Correct {score} · Incorrect {attempted-score} · Unanswered {testQuestions.length-attempted}</p>
        </div>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",justifyContent:"center"}}>
          {testMode === "practice" && <button className="primary" onClick={()=>setReviewOpen(value=>!value)}>{reviewOpen?"Hide Answer Review":"Review Answers"}</button>}
          <button onClick={()=>{setTestState("setup");setReviewOpen(false);setServerResult(null);setPracticeFeedback({});}}>New Test</button>
        </div>
        {reviewOpen && testMode === "practice" && <div style={{display:"grid",gap:14,marginTop:22}}>
          {testQuestions.map((question,i)=>{
            const chosen=answers[question.id];
            const feedback=practiceFeedback[question.id];
            const correct=Number(feedback?.correct_option);
            const isRight=Boolean(feedback?.is_correct);
            return <div key={question.id} style={{borderTop:"1px solid #edf0f5",paddingTop:14}}>
              <b>{i+1}. {question.question}</b>
              <p style={{margin:"8px 0",color:isRight?"#207448":"#b42318"}}>{chosen===undefined?"Not answered":isRight?"Your answer is correct":`Your answer: ${String.fromCharCode(65+Number(chosen))}. ${question.options[Number(chosen)]}`}</p>
              {feedback && <><p style={{margin:"6px 0",color:"#207448"}}>Correct answer: {String.fromCharCode(65+correct)}. {question.options[correct]}</p>{feedback.explanation && <p className="muted" style={{margin:"6px 0"}}>{feedback.explanation}</p>}</>}
            </div>;
          })}
        </div>}
      </div>)}
    <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:18,marginTop:18}}>
      <h3 style={{marginTop:0}}>Recent Test History</h3>
      {history.length===0 ? <p className="muted">Your completed tests saved to your account will appear here.</p> :
        <div style={{display:"grid",gap:9}}>
          {history.map(item=><div key={item.id} style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",borderTop:"1px solid #edf0f5",paddingTop:9}}>
            <div><b>{item.subject}</b><small style={{display:"block",color:"#718096"}}>{item.date}</small></div>
            <b>{item.score}/{item.total} · {item.percentage}%</b>
          </div>)}
        </div>}
    </div>
  </section>;
}

function PerformanceDashboard({userId,completedChapterIds,chapters}) {
  const [history,setHistory] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadHistory() {
      const {data,error} = await supabase.from("mcq_test_attempts")
        .select("id,subject,score,total_questions,percentage,attempted_at")
        .eq("user_id",userId)
        .order("attempted_at",{ascending:false})
        .limit(20);
      if (!active) return;
      if (error) {
        try {
          const saved = JSON.parse(localStorage.getItem("holos_mcq_history") || "[]");
          setHistory(Array.isArray(saved) ? saved : []);
        } catch { setHistory([]); }
      } else {
        setHistory((data || []).map(item=>({
          id:item.id,subject:item.subject,score:item.score,total:item.total_questions,
          percentage:Number(item.percentage),date:new Date(item.attempted_at).toLocaleString()
        })));
      }
    }
    loadHistory();
    return () => { active = false; };
  }, [userId]);

  const totalTests = history.length;
  const totalQuestions = history.reduce((sum,item)=>sum+(Number(item.total)||0),0);
  const totalCorrect = history.reduce((sum,item)=>sum+(Number(item.score)||0),0);
  const overallAccuracy = totalQuestions ? Math.round(totalCorrect/totalQuestions*100) : 0;
  const averageScore = totalTests ? Math.round(history.reduce((sum,item)=>sum+(Number(item.percentage)||0),0)/totalTests) : 0;
  const subjectNames = [...new Set([...SUBJECTS,...history.map(item=>item.subject)])];
  const subjectStats = subjectNames.map(name => {
    const tests = history.filter(item=>item.subject===name);
    const questions = tests.reduce((sum,item)=>sum+(Number(item.total)||0),0);
    const correct = tests.reduce((sum,item)=>sum+(Number(item.score)||0),0);
    return {name,tests:tests.length,questions,correct,accuracy:questions?Math.round(correct/questions*100):0};
  }).filter(item=>item.tests>0);
  const chapterTotal = chapters.length;
  const chapterDone = completedChapterIds.length;
  const chapterPercent = chapterTotal ? Math.round(chapterDone/chapterTotal*100) : 0;
  const card = {background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:18};
  const metric = (title,value,caption) => <div style={card}><small className="muted">{title}</small><h2 style={{fontSize:30,margin:"8px 0",color:"#203653"}}>{value}</h2><small className="muted">{caption}</small></div>;

  return <section style={{maxWidth:900}}>
    <div style={{marginBottom:18}}>
      <h2 style={{marginBottom:4}}>Student Performance</h2>
      <p className="muted" style={{marginTop:0}}>Review your MCQ results and study progress.</p>
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))",gap:12,marginBottom:18}}>
      {metric("Tests completed",totalTests,"Synced to your account")}
      {metric("Questions attempted",totalQuestions,`${totalCorrect} correct answers`)}
      {metric("Overall accuracy",`${overallAccuracy}%`,"Across all recorded tests")}
      {metric("Average test score",`${averageScore}%`,"Average of test percentages")}
    </div>
    <div style={{...card,marginBottom:18}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"center",flexWrap:"wrap"}}>
        <div><h3 style={{margin:"0 0 5px"}}>Chapter Study Progress</h3><small className="muted">{chapterDone} of {chapterTotal} chapters completed</small></div>
        <b style={{fontSize:22,color:"#2765a8"}}>{chapterPercent}%</b>
      </div>
      <div style={{height:10,background:"#edf1f7",borderRadius:20,overflow:"hidden",marginTop:14}}>
        <div style={{height:"100%",width:`${chapterPercent}%`,background:"#2765a8",borderRadius:20}}/>
      </div>
    </div>
    <div style={{...card,marginBottom:18}}>
      <h3 style={{marginTop:0}}>Subject-wise Performance</h3>
      {subjectStats.length===0 ? <p className="muted">Complete an MCQ test to see subject-wise performance.</p> :
        <div style={{display:"grid",gap:14}}>
          {subjectStats.map(item=><div key={item.name}>
            <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",marginBottom:6}}>
              <b>{item.name}</b><span>{item.accuracy}% accuracy · {item.tests} test(s)</span>
            </div>
            <div style={{height:9,background:"#edf1f7",borderRadius:20,overflow:"hidden"}}>
              <div style={{height:"100%",width:`${item.accuracy}%`,background:"#2765a8",borderRadius:20}}/>
            </div>
            <small className="muted">{item.correct} correct out of {item.questions} questions</small>
          </div>)}
        </div>}
    </div>
    <div style={card}>
      <h3 style={{marginTop:0}}>Recent Test History</h3>
      {history.length===0 ? <p className="muted">No tests recorded yet. Complete your first MCQ test to begin tracking.</p> :
        <div style={{display:"grid",gap:10}}>
          {history.slice(0,10).map(item=><div key={item.id} style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap",borderTop:"1px solid #edf0f5",paddingTop:10}}>
            <div><b>{item.subject}</b><small style={{display:"block",color:"#718096"}}>{item.date}</small></div>
            <div style={{textAlign:"right"}}><b>{item.score}/{item.total} · {item.percentage}%</b><small style={{display:"block",color:"#718096"}}>{item.percentage>=80?"Strong result":item.percentage>=50?"Keep practising":"Needs revision"}</small></div>
          </div>)}
        </div>}
    </div>
    <p className="muted" style={{fontSize:12,marginTop:12}}>Your MCQ test history is saved to your account and can be viewed when you sign in on another device.</p>
  </section>;
}

function AdminStudentPerformance() {
  const [students,setStudents] = useState([]);
  const [attempts,setAttempts] = useState([]);
  const [selectedStudent,setSelectedStudent] = useState("all");
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      setError("");
      const [{data:studentData,error:studentError},{data:attemptData,error:attemptError}] = await Promise.all([
        supabase.rpc("admin_list_students"),
        supabase.from("mcq_test_attempts")
          .select("id,user_id,subject,score,total_questions,percentage,attempted_at")
          .order("attempted_at",{ascending:false})
          .limit(1000)
      ]);
      if (!active) return;
      if (studentError) setError("Student list could not load: " + studentError.message);
      else setStudents(studentData || []);
      if (attemptError) setError(current => current ? current + " | Test results could not load: " + attemptError.message : "Test results could not load: " + attemptError.message);
      else setAttempts(attemptData || []);
      setLoading(false);
    }
    loadData();
    return () => { active = false; };
  }, []);

  const filteredAttempts = selectedStudent==="all"
    ? attempts
    : attempts.filter(item=>item.user_id===selectedStudent);
  const studentRows = students.map(student=>{
    const rows=attempts.filter(item=>item.user_id===student.user_id);
    const questions=rows.reduce((sum,item)=>sum+(Number(item.total_questions)||0),0);
    const correct=rows.reduce((sum,item)=>sum+(Number(item.score)||0),0);
    return {
      ...student,
      tests:rows.length,
      questions,
      correct,
      accuracy:questions?Math.round(correct/questions*100):0,
      lastAttempt:rows[0]?.attempted_at || null
    };
  }).sort((a,b)=>b.tests-a.tests || a.full_name?.localeCompare(b.full_name||""));

  const totalQuestions=filteredAttempts.reduce((sum,item)=>sum+(Number(item.total_questions)||0),0);
  const totalCorrect=filteredAttempts.reduce((sum,item)=>sum+(Number(item.score)||0),0);
  const overallAccuracy=totalQuestions?Math.round(totalCorrect/totalQuestions*100):0;
  const selectedName=selectedStudent==="all"?"All students":
    (students.find(item=>item.user_id===selectedStudent)?.full_name || "Selected student");
  const card={background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:18};
  const metric=(title,value,caption)=><div style={card}><small className="muted">{title}</small><h2 style={{fontSize:29,margin:"8px 0",color:"#203653"}}>{value}</h2><small className="muted">{caption}</small></div>;

  return <section style={{maxWidth:1100}}>
    <div style={{marginBottom:18}}>
      <h2 style={{marginBottom:4}}>Admin Student Performance</h2>
      <p className="muted" style={{marginTop:0}}>Monitor student MCQ activity and results across HOLOS MedEdu.</p>
    </div>
    {error && <div className="notice">{error}</div>}
    {loading ? <div className="empty">Loading student performance...</div> : <>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:12,marginBottom:18}}>
        {metric("Registered students",students.length,"Non-admin accounts")}
        {metric("Test attempts",filteredAttempts.length,selectedName)}
        {metric("Questions answered",totalQuestions,`${totalCorrect} correct answers`)}
        {metric("Overall accuracy",`${overallAccuracy}%`,"For current selection")}
      </div>
      <div style={{...card,marginBottom:18}}>
        <label style={{display:"block",fontWeight:600,fontSize:14}}>
          Filter by student
          <select value={selectedStudent} onChange={e=>setSelectedStudent(e.target.value)} style={{display:"block",width:"100%",maxWidth:520,padding:11,marginTop:7,border:"1px solid #d8deea",borderRadius:9}}>
            <option value="all">All students</option>
            {students.map(student=><option key={student.user_id} value={student.user_id}>{student.full_name || "Student"} — {student.email}</option>)}
          </select>
        </label>
      </div>
      <div style={{...card,marginBottom:18}}>
        <h3 style={{marginTop:0}}>Student Overview</h3>
        {studentRows.length===0 ? <p className="muted">No student accounts found.</p> :
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",fontSize:14,minWidth:650}}>
              <thead><tr style={{textAlign:"left",borderBottom:"1px solid #e9edf3"}}>
                <th style={{padding:10}}>Student</th><th style={{padding:10}}>Tests</th><th style={{padding:10}}>Questions</th><th style={{padding:10}}>Accuracy</th><th style={{padding:10}}>Last attempt</th>
              </tr></thead>
              <tbody>{studentRows.filter(student=>selectedStudent==="all" || student.user_id===selectedStudent).map(student=><tr key={student.user_id} style={{borderBottom:"1px solid #edf0f5"}}>
                <td style={{padding:10}}><b>{student.full_name || "Student"}</b><small style={{display:"block",color:"#718096"}}>{student.email}</small></td>
                <td style={{padding:10}}>{student.tests}</td>
                <td style={{padding:10}}>{student.correct}/{student.questions}</td>
                <td style={{padding:10}}>{student.accuracy}%</td>
                <td style={{padding:10}}>{student.lastAttempt?new Date(student.lastAttempt).toLocaleString():"—"}</td>
              </tr>)}</tbody>
            </table>
          </div>}
      </div>
      <div style={card}>
        <h3 style={{marginTop:0}}>Recent Test Attempts</h3>
        {filteredAttempts.length===0 ? <p className="muted">No test attempts found for this selection.</p> :
          <div style={{display:"grid",gap:9}}>
            {filteredAttempts.slice(0,100).map(item=>{
              const student=students.find(person=>person.user_id===item.user_id);
              return <div key={item.id} style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap",borderTop:"1px solid #edf0f5",paddingTop:10}}>
                <div><b>{student?.full_name || student?.email || "Student"}</b><small style={{display:"block",color:"#718096"}}>{item.subject} · {new Date(item.attempted_at).toLocaleString()}</small></div>
                <b>{item.score}/{item.total_questions} · {Math.round(Number(item.percentage))}%</b>
              </div>;
            })}
          </div>}
      </div>
    </>}
    <p className="muted" style={{fontSize:12,marginTop:12}}>Only administrators can access this page. Student results are read from the Supabase test-attempt records.</p>
  </section>;
}


function AdminExamManagement({userId,courseId}) {
  const [subjects,setSubjects] = useState([]);
  const [newSubjectName,setNewSubjectName] = useState("");
  const [editingSubjectId,setEditingSubjectId] = useState("");
  const [subjectSaving,setSubjectSaving] = useState(false);
  const [subjectId,setSubjectId] = useState("");
  const [title,setTitle] = useState("");
  const [description,setDescription] = useState("");
  const [duration,setDuration] = useState(30);
  const [negativeMarking,setNegativeMarking] = useState(0);
  const [availableMcqs,setAvailableMcqs] = useState([]);
  const [selectedMcqs,setSelectedMcqs] = useState([]);
  const [exams,setExams] = useState([]);
  const [saving,setSaving] = useState(false);
  const [loading,setLoading] = useState(false);
  const [message,setMessage] = useState("");

  useEffect(() => {
    if (courseId) { loadSubjects(); loadExams(); }
    else { setSubjects([]); setExams([]); setSubjectId(""); }
  }, [courseId]);

  useEffect(() => {
    if (subjectId) loadMcqs();
    else { setAvailableMcqs([]); setSelectedMcqs([]); }
  }, [subjectId]);

  async function loadSubjects() {
    const {data,error} = await supabase.from("subjects").select("id,name,is_active").eq("course_id",courseId).order("name");
    if (error) setMessage("Subjects load failed: " + error.message);
    else {
      setSubjects(data || []);
      if (data?.length) setSubjectId(data[0].id);
    }
  }

  async function loadMcqs() {
    setLoading(true);
    const {data,error} = await supabase.from("mcqs")
      .select("id,question,subjects(name)")
      .eq("subject_id",subjectId)
      .eq("is_published",true)
      .order("created_at",{ascending:false});
    if (error) setMessage("Question bank load failed: " + error.message);
    else { setAvailableMcqs(data || []); setSelectedMcqs([]); }
    setLoading(false);
  }

  async function loadExams() {
    const {data,error} = await supabase.from("exams")
      .select("id,title,duration_minutes,is_published,created_at,subjects!inner(name,course_id),exam_questions(id)")
      .eq("subjects.course_id",courseId).order("created_at",{ascending:false});
    if (error) setMessage("Exam list load failed: " + error.message);
    else setExams(data || []);
  }

  function toggleMcq(id) {
    setSelectedMcqs(current => current.includes(id) ? current.filter(item=>item!==id) : [...current,id]);
  }

  async function createExam(e) {
    e.preventDefault();
    if (!subjectId || !title.trim() || !selectedMcqs.length) {
      setMessage("Select a subject, enter an exam title, and choose at least one question.");
      return;
    }
    setSaving(true);
    setMessage("");
    const {data:exam,error:examError} = await supabase.from("exams").insert({
      title:title.trim(),
      description:description.trim() || null,
      subject_id:subjectId,
      duration_minutes:Number(duration),
      negative_marking:Number(negativeMarking),
      is_published:false,
      created_by:userId
    }).select("id").single();

    if (examError) {
      setMessage("Exam creation failed: " + examError.message);
      setSaving(false);
      return;
    }

    const rows = selectedMcqs.map((mcqId,index)=>({
      exam_id:exam.id,
      mcq_id:mcqId,
      sort_order:index+1,
      marks:1,
      negative_marks:Number(negativeMarking)
    }));
    const {error:questionError} = await supabase.from("exam_questions").insert(rows);
    if (questionError) {
      await supabase.from("exams").delete().eq("id",exam.id);
      setMessage("Could not attach questions: " + questionError.message);
      setSaving(false);
      return;
    }

    const {error:publishError} = await supabase.from("exams").update({is_published:true}).eq("id",exam.id);
    if (publishError) setMessage("Exam saved but could not be published: " + publishError.message);
    else setMessage("Exam created and published successfully.");
    setTitle(""); setDescription(""); setSelectedMcqs([]);
    await loadExams();
    setSaving(false);
  }

  async function togglePublished(exam) {
    const {error} = await supabase.from("exams")
      .update({is_published:!exam.is_published}).eq("id",exam.id);
    if (error) setMessage("Exam status update failed: " + error.message);
    else { setMessage(exam.is_published ? "Exam unpublished." : "Exam published."); await loadExams(); }
  }

  async function deleteExam(exam) {
    const {count,error:checkError} = await supabase.from("exam_attempts")
      .select("id",{count:"exact",head:true}).eq("exam_id",exam.id);
    if (checkError) { setMessage("Could not check exam history: " + checkError.message); return; }
    if ((count || 0) > 0) {
      setMessage("This exam already has student attempts. Unpublish it instead so the exam and its history remain preserved.");
      return;
    }
    if (!window.confirm(`Delete "${exam.title}" and its exam-question links?`)) return;
    const {error} = await supabase.from("exams").delete().eq("id",exam.id);
    if (error) setMessage("Delete failed: " + error.message);
    else { setMessage("Exam deleted."); await loadExams(); }
  }

  const field={display:"block",width:"100%",boxSizing:"border-box",padding:11,marginTop:6,border:"1px solid #d8deea",borderRadius:9,background:"#fff"};
  const label={display:"block",fontWeight:600,fontSize:13,marginBottom:14};
  return <section style={{maxWidth:900}}>
    <h2>Exam Management</h2>
    <p className="muted">Create timed subject-wise exams using questions from your published MCQ bank.</p>
    {message && <div className="notice">{message}</div>}
    <form onSubmit={createExam} style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:20,marginBottom:20}}>
      <h3 style={{marginTop:0}}>Create New Exam</h3>
      <label style={label}>Exam title<input style={field} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Upper Limb Anatomy Test" required/></label>
      <label style={label}>Description (optional)<textarea style={{...field,minHeight:65}} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Instructions for students"/></label>
      <label style={label}>Subject<select style={field} value={subjectId} onChange={e=>setSubjectId(e.target.value)}><option value="">Select subject</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12}}>
        <label style={label}>Duration (minutes)<input style={field} type="number" min="1" max="240" value={duration} onChange={e=>setDuration(e.target.value)} required/></label>
        <label style={label}>Negative marking per wrong answer<input style={field} type="number" min="0" max="1" step="0.25" value={negativeMarking} onChange={e=>setNegativeMarking(e.target.value)}/></label>
      </div>
      <h4>Select Questions ({selectedMcqs.length} selected)</h4>
      {loading ? <p className="muted">Loading questions...</p> : availableMcqs.length===0 ? <p className="muted">No published MCQs for this subject. Add questions in MCQ Question Bank first.</p> :
        <div style={{display:"grid",gap:8,maxHeight:300,overflowY:"auto",border:"1px solid #edf0f5",borderRadius:10,padding:12}}>
          {availableMcqs.map((mcq,index)=><label key={mcq.id} style={{display:"flex",gap:9,alignItems:"flex-start",fontSize:13,fontWeight:400}}>
            <input type="checkbox" checked={selectedMcqs.includes(mcq.id)} onChange={()=>toggleMcq(mcq.id)} style={{marginTop:3}}/>
            <span>{index+1}. {mcq.question}</span>
          </label>)}
        </div>}
      <button className="primary" type="submit" disabled={saving || !availableMcqs.length} style={{marginTop:18}}>{saving?"Creating...":"Create & Publish Exam"}</button>
    </form>
    <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:20}}>
      <h3 style={{marginTop:0}}>Existing Exams</h3>
      {exams.length===0 ? <p className="muted">No exams created yet.</p> :
        <div style={{display:"grid",gap:10}}>
          {exams.map(exam=><div key={exam.id} style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap",borderTop:"1px solid #edf0f5",paddingTop:12}}>
            <div><b>{exam.title}</b><small style={{display:"block",color:"#718096"}}>{exam.subjects?.name || "Subject"} · {exam.duration_minutes} min · {exam.exam_questions?.length || 0} questions · {exam.is_published?"Published":"Unpublished"}</small></div>
            <div style={{display:"flex",gap:7}}><button type="button" onClick={()=>togglePublished(exam)}>{exam.is_published?"Unpublish":"Publish"}</button><button type="button" onClick={()=>deleteExam(exam)} style={{color:"#b42318"}}>Delete</button></div>
          </div>)}
        </div>}
    </div>
  </section>;
}

function ExamCenter({userId,courseId}) {
  const [exams,setExams] = useState([]);
  const [loading,setLoading] = useState(true);
  const [selectedExam,setSelectedExam] = useState(null);
  const [questions,setQuestions] = useState([]);
  const [answers,setAnswers] = useState({});
  const [index,setIndex] = useState(0);
  const [secondsLeft,setSecondsLeft] = useState(0);
  const [state,setState] = useState("list");
  const [result,setResult] = useState(null);
  const [history,setHistory] = useState([]);
  const [message,setMessage] = useState("");
  const [attemptId,setAttemptId] = useState(null);
  const deadlineRef = useRef(null);
  const submittingRef = useRef(false);

  useEffect(() => { if (courseId) loadExams(); else { setExams([]); setLoading(false); } loadHistory(); }, [userId,courseId]);

  async function loadExams() {
    setLoading(true);
    // Students can read published exam metadata, but not exam_questions directly.
    const {data,error} = await supabase.from("exams")
      .select("id,title,description,duration_minutes,negative_marking,created_at,subjects!inner(name,course_id)")
      .eq("is_published",true).eq("subjects.course_id",courseId).order("created_at",{ascending:false});
    if (error) setMessage("Exams could not load: " + error.message);
    else setExams(data || []);
    setLoading(false);
  }

  async function loadHistory() {
    const {data,error} = await supabase.from("exam_attempts")
      .select("id,exam_id,score,max_score,percentage,submitted_at,exams(title,subjects(name))")
      .eq("user_id",userId).not("submitted_at","is",null)
      .order("submitted_at",{ascending:false}).limit(20);
    if (error) setMessage("Exam history could not load: " + error.message);
    else setHistory(data || []);
  }

  async function beginExam(exam) {
    if (submittingRef.current) return;
    setMessage("");
    const {data:startData,error:startError} = await supabase.rpc("start_secure_exam", {p_exam_id:exam.id});
    if (startError) { setMessage("Could not start exam: " + startError.message); return; }
    const newAttemptId = startData?.attempt_id;
    if (!newAttemptId || !startData?.deadline) { setMessage("Secure exam start returned incomplete details. Please contact the administrator."); return; }

    const {data:questionData,error:questionError} = await supabase.rpc("get_secure_exam_questions", {p_attempt_id:newAttemptId});
    if (questionError) { setMessage("Could not load secure exam questions: " + questionError.message); return; }
    const loaded = (Array.isArray(questionData) ? questionData : []).map(row=>({
      id:row.id,
      question:row.question,
      options:row.options,
      marks:Number(row.marks || 0),
      negative_marks:Number(row.negative_marks || 0),
      sort_order:row.sort_order
    }));
    if (!loaded.length) { setMessage("This exam has no available questions."); return; }

    const deadline = new Date(startData.deadline).getTime();
    deadlineRef.current = deadline;
    setAttemptId(newAttemptId);
    setSelectedExam(exam);
    setQuestions(loaded);
    setAnswers({});
    setIndex(0);
    setResult(null);
    setSecondsLeft(Math.max(0,Math.ceil((deadline-Date.now())/1000)));
    submittingRef.current = false;
    setState("running");
  }

  async function submitExam() {
    if (state!=="running" || !attemptId || !questions.length || submittingRef.current) return;
    submittingRef.current = true;
    setMessage("Submitting your exam securely...");
    const answerPayload = questions.map(q=>({
      question_id:q.id,
      selected_option:Object.prototype.hasOwnProperty.call(answers,q.id) ? Number(answers[q.id]) : null
    }));
    const {data,error} = await supabase.rpc("submit_secure_exam", {
      p_attempt_id:attemptId,
      p_answers:answerPayload
    });
    if (error) {
      submittingRef.current = false;
      setMessage("Exam submission failed: " + error.message + ". Please try submitting again.");
      return;
    }
    const summary = {
      correct:Number(data?.correct_count || 0),
      wrong:Number(data?.incorrect_count || 0),
      unanswered:Number(data?.unanswered_count || 0),
      score:Number(data?.score || 0),
      maxScore:Number(data?.max_score || 0),
      percentage:Number(data?.percentage || 0),
      timeExpired:!!data?.time_expired
    };
    setResult(summary);
    setState("result");
    setSecondsLeft(0);
    setMessage(summary.timeExpired ? "Time expired. The server finalized the exam using unanswered responses." : "Exam submitted and result saved securely.");
    await loadHistory();
  }

  useEffect(() => {
    if (state!=="running" || !deadlineRef.current) return;
    const updateClock = () => {
      const remaining = Math.max(0,Math.ceil((deadlineRef.current-Date.now())/1000));
      setSecondsLeft(remaining);
      if (remaining<=0) submitExam();
    };
    updateClock();
    const timer=window.setInterval(updateClock,500);
    return ()=>window.clearInterval(timer);
  },[state,attemptId,questions,answers]);

  function timeLabel(value) {
    return `${String(Math.floor(value/60)).padStart(2,"0")}:${String(value%60).padStart(2,"0")}`;
  }

  const current=questions[index];
  return <section style={{maxWidth:900}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap",marginBottom:16}}>
      <div><h2 style={{marginBottom:4}}>Online Examination</h2><p className="muted" style={{marginTop:0}}>Timed exams assigned by HOLOS MedEdu.</p></div>
      {state==="running" && <b style={{fontSize:20,color:secondsLeft<60?"#b42318":"#2765a8"}}><Clock size={17} style={{verticalAlign:"middle"}}/> {timeLabel(secondsLeft)}</b>}
    </div>
    {message && <div className="notice">{message}</div>}
    {loading ? <div className="empty">Loading exams...</div> :
      state==="list" ? <>
        {exams.length===0 ? <div className="empty"><FileCheck size={32}/><b>No published exams</b><p>Published exams will appear here.</p></div> :
          <div style={{display:"grid",gap:12}}>
            {exams.map(exam=><div key={exam.id} style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:18}}>
              <h3 style={{margin:"0 0 6px"}}>{exam.title}</h3><p className="muted" style={{margin:"0 0 12px"}}>{exam.description || exam.subjects?.name}</p>
              <div style={{display:"flex",gap:18,flexWrap:"wrap",fontSize:13,color:"#66758b",marginBottom:14}}><span>{exam.subjects?.name}</span><span>{exam.duration_minutes} minutes</span><span>Negative marking: {exam.negative_marking}</span></div>
              <button className="primary" onClick={()=>beginExam(exam)}>Start Exam</button>
            </div>)}
          </div>}
        <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:18,marginTop:18}}>
          <h3 style={{marginTop:0}}>My Exam History</h3>
          {history.length===0?<p className="muted">No completed exams yet.</p>:history.map(item=><div key={item.id} style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",borderTop:"1px solid #edf0f5",paddingTop:10,marginTop:10}}>
            <div><b>{item.exams?.title || "Exam"}</b><small style={{display:"block",color:"#718096"}}>{item.exams?.subjects?.name} · {item.submitted_at?new Date(item.submitted_at).toLocaleString():""}</small></div><b>{Number(item.score).toFixed(2)}/{Number(item.max_score).toFixed(2)} · {Math.round(Number(item.percentage))}%</b>
          </div>)}
        </div>
      </> :
      state==="running" && current ? <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:22}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><b>{selectedExam.title}</b><span>Question {index+1} of {questions.length}</span></div>
        <div style={{height:7,background:"#edf1f7",borderRadius:10,overflow:"hidden",margin:"15px 0"}}><div style={{height:"100%",width:`${(index+1)/questions.length*100}%`,background:"#2765a8"}}/></div>
        <h3 style={{lineHeight:1.5}}>{current.question}</h3>
        <div style={{display:"grid",gap:10,marginTop:18}}>
          {(Array.isArray(current.options)?current.options:[]).map((option,i)=><button key={i} onClick={()=>setAnswers(old=>({...old,[current.id]:i}))} style={{textAlign:"left",padding:13,borderRadius:9,border:answers[current.id]===i?"2px solid #2765a8":"1px solid #dfe5ee",background:answers[current.id]===i?"#edf4ff":"#fff"}}>{String.fromCharCode(65+i)}. {option}</button>)}
        </div>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,marginTop:20,flexWrap:"wrap"}}>
          <button onClick={()=>setIndex(i=>Math.max(0,i-1))} disabled={index===0}>Previous</button>
          {index+1<questions.length?<button className="primary" onClick={()=>setIndex(i=>i+1)}>Next</button>:<button className="primary" onClick={()=>submitExam()} disabled={submittingRef.current}>Submit Exam</button>}
        </div>
        <p className="muted">Answered: {Object.keys(answers).length}/{questions.length}</p>
        <button type="button" onClick={()=>{if(window.confirm("Submit the exam now?")) submitExam();}} disabled={submittingRef.current} style={{color:"#b42318"}}>Finish exam now</button>
      </div> :
      <div style={{background:"#fff",border:"1px solid #e5eaf2",borderRadius:14,padding:24,textAlign:"center"}}>
        <h2>Exam submitted</h2>
        <h1 style={{fontSize:44,color:"#2765a8"}}>{result?.score?.toFixed(2)} / {result?.maxScore?.toFixed(2)}</h1>
        <h3>{result?.percentage}%</h3>
        <p className="muted">Correct: {result?.correct} · Incorrect: {result?.wrong} · Unanswered: {result?.unanswered}</p>
        <button className="primary" onClick={()=>{setState("list");setSelectedExam(null);setQuestions([]);setAnswers({});setAttemptId(null);deadlineRef.current=null;submittingRef.current=false;setResult(null);loadExams();}}>Back to Exams</button>
      </div>}
    <p className="muted" style={{fontSize:12,marginTop:12}}>Exam questions and grading are handled through secure server functions. The server validates the exam deadline and stores the final result.</p>
  </section>;
}

function AuthScreen(p) {
  return <div className="auth-wrap"><div className="auth-card"><div className="brand auth-brand"><div className="brand-mark">H</div><div><b>HOLOS <span>MedEdu</span></b><small>SIMPLIFYING MEDICAL SCIENCES</small></div></div><span className="eyebrow">YOUR MEDICAL LEARNING SPACE</span><h1>{p.authMode==="login"?"Welcome back":"Create your account"}</h1><p className="muted">Access notes and practice medical sciences.</p><form onSubmit={p.handleAuth}>
    {p.authMode==="signup"&&<><label>Full name<input value={p.fullName} onChange={e=>p.setFullName(e.target.value)} required placeholder="Your name"/></label>
    <label>Course<select value={p.selectedCourseId} onChange={e=>p.setSelectedCourseId(e.target.value)} required><option value="">Select your course</option>{(p.courseOptions||[]).map(course=><option key={course.id} value={course.id}>{course.name} — {course.category}</option>)}</select></label>
    <label>Academic Year<select value={p.selectedAcademicYear} onChange={e=>p.setSelectedAcademicYear(e.target.value)} required><option value="">Select academic year</option>{ACADEMIC_YEARS.map(year=><option key={year} value={year}>{year}</option>)}</select></label></>}
    <label>Email address<input type="email" value={p.email} onChange={e=>p.setEmail(e.target.value)} required placeholder="you@example.com"/></label><label>Password<input type="password" value={p.password} onChange={e=>p.setPassword(e.target.value)} required minLength="6" placeholder="At least 6 characters"/></label><button className="primary full" disabled={p.loading}>{p.loading?"Please wait...":p.authMode==="login"?"Sign in":"Create account"}</button></form>{p.notice&&<div className="notice">{p.notice}</div>}<p className="switch-auth">{p.authMode==="login"?"New to HOLOS MedEdu?":"Already have an account?"} <button onClick={()=>p.setAuthMode(p.authMode==="login"?"signup":"login")}>{p.authMode==="login"?"Create account":"Sign in"}</button></p><small className="secure"><LockKeyhole size={13}/> Secure sign-in powered by Supabase</small></div></div>;
}

function SetupScreen() { return <div className="auth-wrap"><div className="auth-card"><div className="brand auth-brand"><div className="brand-mark">H</div><div><b>HOLOS <span>MedEdu</span></b><small>SIMPLIFYING MEDICAL SCIENCES</small></div></div><h1>Connect your learning platform</h1><p className="muted">Add your Supabase project settings to the local environment file, then restart the app.</p><div className="setup-steps"><b>1. Copy <code>.env.example</code> to <code>.env</code></b><b>2. Add your Supabase URL and publishable key</b><b>3. Run the database setup SQL in Supabase</b><b>4. Start the app with <code>npm run dev</code></b></div><p className="muted">Do not put a Supabase service-role key in this frontend.</p></div></div>; }


function StudyPlanner({userId,setNotice}) {
  const today = new Date().toLocaleDateString("en-CA");
  const [tasks,setTasks] = useState([]);
  const [title,setTitle] = useState("");
  const [subject,setSubject] = useState(SUBJECTS[0]);
  const [dueDate,setDueDate] = useState(today);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);

  async function loadTasks() {
    setLoading(true);
    const {data,error} = await supabase.from("study_tasks").select("id,title,subject,due_date,is_completed,created_at").eq("user_id",userId).order("due_date",{ascending:true}).order("created_at",{ascending:false});
    if(error) setNotice("Study Planner load error: "+error.message);
    else setTasks(data || []);
    setLoading(false);
  }
  useEffect(()=>{loadTasks();},[userId]);

  async function addTask(e) {
    e.preventDefault();
    if(!title.trim()) return;
    setSaving(true);
    const {data,error} = await supabase.from("study_tasks").insert({user_id:userId,title:title.trim(),subject,due_date:dueDate}).select("id,title,subject,due_date,is_completed,created_at").single();
    if(error) setNotice("Could not add task: "+error.message);
    else {setTasks(old=>[...old,data].sort((a,b)=>a.due_date.localeCompare(b.due_date)));setTitle("");setNotice("Study task added successfully.");}
    setSaving(false);
  }
  async function toggleTask(task) {
    const {error}=await supabase.from("study_tasks").update({is_completed:!task.is_completed}).eq("id",task.id).eq("user_id",userId);
    if(error) setNotice("Could not update task: "+error.message);
    else setTasks(old=>old.map(t=>t.id===task.id?{...t,is_completed:!t.is_completed}:t));
  }
  async function deleteTask(id) {
    if(!window.confirm("Delete this study task?")) return;
    const {error}=await supabase.from("study_tasks").delete().eq("id",id).eq("user_id",userId);
    if(error) setNotice("Could not delete task: "+error.message);
    else setTasks(old=>old.filter(t=>t.id!==id));
  }
  const completed=tasks.filter(t=>t.is_completed).length;
  const percent=tasks.length?Math.round(completed/tasks.length*100):0;
  const todayTasks=tasks.filter(t=>t.due_date===today);
  const upcoming=tasks.filter(t=>!t.is_completed && t.due_date>today);
  const overdue=tasks.filter(t=>!t.is_completed && t.due_date<today);
  return <section className="study-planner-page">
    <style>{`
      .study-planner-page{max-width:1240px;margin:0 auto;padding-bottom:28px}
      .study-planner-page .planner-heading{display:flex;justify-content:space-between;align-items:center;gap:16px;margin:8px 0 22px}
      .study-planner-page .planner-heading h2{margin:0;color:#183454;font-size:23px;letter-spacing:-.3px}
      .study-planner-page .planner-heading p{margin:7px 0 0;color:#718096;font-size:14px}
      .study-planner-page .planner-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin:0 0 22px}
      .study-planner-page .planner-stat{background:#fff;border:1px solid #e5eaf2;border-radius:16px;padding:19px;box-shadow:0 5px 18px rgba(24,52,84,.045);min-width:0}
      .study-planner-page .stat-top{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#63758b;font-size:13px;font-weight:600}
      .study-planner-page .stat-icon{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:#edf4ff;color:#245b91;font-size:18px}
      .study-planner-page .planner-stat strong{display:block;font-size:29px;line-height:1.2;color:#17365b;margin:12px 0 4px}
      .study-planner-page .planner-stat small{color:#8290a3;font-size:12px}
      .study-planner-page .planner-progress{background:#fff;border:1px solid #e5eaf2;border-radius:16px;padding:20px;margin-bottom:22px}
      .study-planner-page .progress-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}
      .study-planner-page .progress-head h3{margin:0;color:#183454;font-size:16px}
      .study-planner-page .progress-head b{color:#245b91;font-size:15px}
      .study-planner-page .progress-track{height:10px;background:#edf1f7;border-radius:99px;overflow:hidden}
      .study-planner-page .progress-fill{height:100%;background:linear-gradient(90deg,#1b477b,#347fc0);border-radius:99px;transition:width .25s ease}
      .study-planner-page .planner-form{display:grid;grid-template-columns:minmax(220px,2fr) minmax(160px,1fr) minmax(165px,1fr) auto;gap:16px;align-items:end;background:#fff;border:1px solid #e5eaf2;border-radius:16px;padding:22px;margin-bottom:22px;box-shadow:0 5px 18px rgba(24,52,84,.035)}
      .study-planner-page .planner-form label{display:flex;flex-direction:column;gap:9px;color:#344b66;font-size:13px;font-weight:700;min-width:0}
      .study-planner-page .planner-form input,.study-planner-page .planner-form select{width:100%;min-width:0;box-sizing:border-box;height:46px;border:1px solid #d8e1ec;border-radius:10px;padding:0 13px;background:#fff;color:#26364b;font:inherit;font-weight:400;outline:none}
      .study-planner-page .planner-form input:focus,.study-planner-page .planner-form select:focus{border-color:#4a83b9;box-shadow:0 0 0 3px rgba(74,131,185,.12)}
      .study-planner-page .planner-form button{height:46px;white-space:nowrap}
      .study-planner-page .task-panel{background:#fff;border:1px solid #e5eaf2;border-radius:16px;padding:21px;margin-bottom:20px}
      .study-planner-page .task-panel h3{margin:0 0 15px;color:#183454;font-size:17px}
      .study-planner-page .task-list{display:grid;gap:11px}
      .study-planner-page .task-card{display:flex;align-items:center;gap:14px;padding:15px;border:1px solid #e8edf4;border-radius:12px;background:#fff;min-width:0;transition:border-color .2s,transform .2s}
      .study-planner-page .task-card:hover{border-color:#bfd0e3;transform:translateY(-1px)}
      .study-planner-page .task-card.is-done{background:#f8fbff}
      .study-planner-page .task-check{width:19px;height:19px;flex:0 0 auto;accent-color:#245b91}
      .study-planner-page .task-info{flex:1;min-width:0}
      .study-planner-page .task-info b{display:block;color:#263b55;font-size:14px;overflow-wrap:anywhere}
      .study-planner-page .task-info small{display:block;color:#8290a3;font-size:12px;margin-top:5px}
      .study-planner-page .task-status{font-size:11px;font-weight:700;padding:6px 10px;border-radius:99px;background:#edf4ff;color:#315f91;white-space:nowrap}
      .study-planner-page .task-status.done{background:#e8f7ef;color:#207448}
      .study-planner-page .task-status.late{background:#fff0ed;color:#b54735}
      .study-planner-page .task-delete{border:0;background:#fff1f0;color:#b42318;border-radius:9px;padding:9px 11px;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
      .study-planner-page .empty{padding:38px 18px;border:1px dashed #dce4ee;border-radius:13px;text-align:center;color:#8290a3}
      .study-planner-page .empty b{display:block;color:#344b66;margin:10px 0 5px}
      .study-planner-page .empty p{margin:0;font-size:13px}
      .study-planner-page .upcoming-row{padding:12px 0;border-top:1px solid #edf0f5;color:#344b66;font-size:13px}
      .study-planner-page .upcoming-row:first-of-type{border-top:0}
      @media(max-width:900px){.study-planner-page .planner-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.study-planner-page .planner-form{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:560px){.study-planner-page .planner-heading{align-items:flex-start}.study-planner-page .planner-stats{gap:10px}.study-planner-page .planner-stat{padding:14px}.study-planner-page .planner-stat strong{font-size:24px}.study-planner-page .planner-form{grid-template-columns:1fr;padding:16px}.study-planner-page .task-panel{padding:15px}.study-planner-page .task-card{align-items:flex-start;gap:10px;flex-wrap:wrap}.study-planner-page .task-info{flex-basis:calc(100% - 38px)}.study-planner-page .task-status{margin-left:29px}.study-planner-page .task-delete{margin-left:auto}}
    `}</style>
    <div className="planner-heading">
      <div><h2><CalendarDays size={22} style={{verticalAlign:"middle",marginRight:8}}/>My Study Planner</h2><p>Plan your study sessions, track tasks and stay consistent.</p></div>
      <button className="secondary" onClick={loadTasks} disabled={loading}>{loading?"Refreshing...":"Refresh"}</button>
    </div>
    <div className="planner-stats">
      <div className="planner-stat"><div className="stat-top">Total tasks <span className="stat-icon">▤</span></div><strong>{tasks.length}</strong><small>All your study plans</small></div>
      <div className="planner-stat"><div className="stat-top">Completed <span className="stat-icon">✓</span></div><strong>{completed}</strong><small>Tasks finished</small></div>
      <div className="planner-stat"><div className="stat-top">Completion <span className="stat-icon">↗</span></div><strong>{percent}%</strong><small>Overall task progress</small></div>
      <div className="planner-stat"><div className="stat-top">Today's tasks <span className="stat-icon">◷</span></div><strong>{todayTasks.length}</strong><small>Scheduled for today</small></div>
    </div>
    <div className="planner-progress">
      <div className="progress-head"><h3>Overall completion</h3><b>{completed} of {tasks.length} tasks</b></div>
      <div className="progress-track" role="progressbar" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100"><div className="progress-fill" style={{width:`${percent}%`}}/></div>
    </div>
    <form onSubmit={addTask} className="planner-form">
      <label>Study task<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Revise brachial plexus" required/></label>
      <label>Subject<select value={subject} onChange={e=>setSubject(e.target.value)}>{SUBJECTS.map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Due date<input type="date" value={dueDate} min={today} onChange={e=>setDueDate(e.target.value)} required/></label>
      <button className="primary" disabled={saving}>{saving?"Adding...":"+ Add task"}</button>
    </form>
    <div className="task-panel">
      <h3>My tasks <span style={{color:"#8290a3",fontWeight:500,fontSize:13}}>({tasks.length})</span></h3>
      {loading?<p className="muted">Loading your study plan...</p>:tasks.length===0?<div className="empty"><CalendarDays size={30}/><b>No study tasks yet</b><p>Add your first task above to start planning.</p></div>:<div className="task-list">{tasks.map(task=><div key={task.id} className={`task-card ${task.is_completed?"is-done":""}`}>
        <input className="task-check" aria-label="Mark task complete" type="checkbox" checked={task.is_completed} onChange={()=>toggleTask(task)}/>
        <div className="task-info"><b style={{textDecoration:task.is_completed?"line-through":"none",color:task.is_completed?"#8290a3":"#263b55"}}>{task.title}</b><small>{task.subject} · Due {new Date(task.due_date+"T00:00:00").toLocaleDateString()}</small></div>
        <span className={`task-status ${task.is_completed?"done":task.due_date<today?"late":""}`}>{task.is_completed?"Completed":task.due_date===today?"Today":task.due_date<today?"Overdue":"Upcoming"}</span>
        <button type="button" className="task-delete" onClick={()=>deleteTask(task.id)} aria-label="Delete task"><Trash2 size={15}/> Delete</button>
      </div>)}</div>}
    </div>
    <div className="task-panel"><h3>Upcoming study targets</h3>{upcoming.length===0&&overdue.length===0?<p className="muted">No upcoming incomplete tasks. Add a future target to plan ahead.</p>:<>{overdue.slice(0,3).map(t=><div className="upcoming-row" key={t.id}><b>{t.title}</b> <span className="muted">· {t.subject} · Overdue</span></div>)}{upcoming.slice(0,5).map(t=><div className="upcoming-row" key={t.id}><b>{t.title}</b> <span className="muted">· {t.subject} · {new Date(t.due_date+"T00:00:00").toLocaleDateString()}</span></div>)}</>}</div>
  </section>;
}

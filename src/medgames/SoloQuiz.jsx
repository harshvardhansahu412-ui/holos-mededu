import React, { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, CircleHelp, RotateCcw, Trophy, XCircle } from "lucide-react";
import "./solo-quiz.css";

const BANK = [
  { id: 1, subject: "Anatomy", question: "Which bone is commonly known as the collarbone?", options: ["Scapula", "Clavicle", "Sternum", "Humerus"], answer: 1, explanation: "The clavicle is the S-shaped bone that connects the upper limb to the trunk at the sternoclavicular and acromioclavicular joints.", level: "Easy" },
  { id: 2, subject: "Anatomy", question: "Which chamber of the heart pumps blood into the aorta?", options: ["Right atrium", "Right ventricle", "Left atrium", "Left ventricle"], answer: 3, explanation: "The left ventricle ejects oxygenated blood into the aorta for systemic circulation.", level: "Easy" },
  { id: 3, subject: "Anatomy", question: "The largest nerve in the human body is the:", options: ["Femoral nerve", "Sciatic nerve", "Vagus nerve", "Radial nerve"], answer: 1, explanation: "The sciatic nerve is the largest and longest nerve in the body. It arises from the sacral plexus.", level: "Easy" },
  { id: 4, subject: "Physiology", question: "The normal resting membrane potential of a typical neuron is approximately:", options: ["+30 mV", "0 mV", "−70 mV", "−120 mV"], answer: 2, explanation: "A typical neuron has a resting membrane potential near −70 mV, maintained by ion gradients and selective membrane permeability.", level: "Medium" },
  { id: 5, subject: "Physiology", question: "Which hormone lowers blood glucose concentration?", options: ["Glucagon", "Insulin", "Cortisol", "Adrenaline"], answer: 1, explanation: "Insulin promotes glucose uptake and storage, thereby lowering blood glucose concentration.", level: "Easy" },
  { id: 6, subject: "Physiology", question: "The primary respiratory rhythm-generating centres are located in the:", options: ["Cerebellum", "Medulla and pons", "Thalamus", "Spinal cord only"], answer: 1, explanation: "Respiratory control networks in the medulla generate the basic rhythm, while pontine centres modify breathing pattern.", level: "Medium" },
  { id: 7, subject: "Biochemistry", question: "The main storage form of carbohydrate in humans is:", options: ["Cellulose", "Glycogen", "Starch", "Lactose"], answer: 1, explanation: "Glycogen is the branched storage polysaccharide found mainly in the liver and skeletal muscles.", level: "Easy" },
  { id: 8, subject: "Biochemistry", question: "Which vitamin is required for normal collagen hydroxylation?", options: ["Vitamin A", "Vitamin C", "Vitamin D", "Vitamin K"], answer: 1, explanation: "Vitamin C is a cofactor for prolyl and lysyl hydroxylases involved in collagen maturation.", level: "Medium" },
  { id: 9, subject: "Microbiology", question: "Which stain is routinely used to identify acid-fast bacilli?", options: ["Gram stain", "Ziehl–Neelsen stain", "India ink", "Albert stain"], answer: 1, explanation: "Ziehl–Neelsen staining uses carbol fuchsin and acid-alcohol decolourisation to demonstrate acid-fast organisms such as Mycobacterium.", level: "Easy" },
  { id: 10, subject: "Microbiology", question: "Which structure is the primary target of beta-lactam antibiotics?", options: ["Bacterial cell wall synthesis", "DNA replication", "Folic acid synthesis", "50S ribosome"], answer: 0, explanation: "Beta-lactams bind penicillin-binding proteins and inhibit peptidoglycan cross-linking in the bacterial cell wall.", level: "Medium" },
  { id: 11, subject: "Anatomy", question: "The functional unit of the kidney is the:", options: ["Alveolus", "Neuron", "Nephron", "Lobule"], answer: 2, explanation: "Each nephron filters blood and modifies the filtrate through tubular reabsorption and secretion to form urine.", level: "Easy" },
  { id: 12, subject: "Physiology", question: "Which blood component is primarily responsible for oxygen transport?", options: ["Platelets", "Plasma proteins", "Erythrocytes", "Leukocytes"], answer: 2, explanation: "Haemoglobin inside erythrocytes binds and transports most oxygen in the blood.", level: "Easy" }
];

const shuffle = items => [...items].sort(() => Math.random() - 0.5);

export default function SoloQuiz({ onExit, language = "English" }) {
  const [subject, setSubject] = useState("All Subjects");
  const [count, setCount] = useState(10);
  const [quiz, setQuiz] = useState(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [answered, setAnswered] = useState(false);
  const [finished, setFinished] = useState(false);
  const questions = useMemo(() => subject === "All Subjects" ? BANK : BANK.filter(q => q.subject === subject), [subject]);
  const current = quiz?.[index];
  const score = answers.filter(a => a.correct).length;

  const start = () => {
    const pool = subject === "All Subjects" ? BANK : BANK.filter(q => q.subject === subject);
    setQuiz(shuffle(pool).slice(0, Math.min(count, pool.length)));
    setIndex(0); setAnswers([]); setSelected(null); setAnswered(false); setFinished(false);
  };
  const submit = () => {
    if (selected === null) return;
    const correct = selected === current.answer;
    setAnswers(prev => [...prev, { questionId: current.id, selected, correct }]);
    setAnswered(true);
  };
  const next = () => {
    if (index + 1 >= quiz.length) setFinished(true);
    else { setIndex(i => i + 1); setSelected(null); setAnswered(false); }
  };
  const restart = () => { setQuiz(null); setFinished(false); setAnswers([]); setSelected(null); setAnswered(false); };

  if (!quiz) return <section className="sq-shell">
    <button className="sq-back" onClick={onExit}><ArrowLeft size={17}/> Back to MedGames</button>
    <div className="sq-intro"><span className="sq-eyebrow">HOLOS MEDGAMES · SOLO MODE</span><h1>Solo <em>Practice</em></h1><p>Choose a subject and test your medical knowledge. Review explanations after every answer.</p></div>
    <div className="sq-setup"><div className="sq-setup-title"><CircleHelp size={20}/><div><b>Configure your practice</b><small>Starter question bank · instant feedback</small></div></div>
      <label>Choose subject<select value={subject} onChange={e => setSubject(e.target.value)}>{["All Subjects", "Anatomy", "Physiology", "Biochemistry", "Microbiology"].map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Number of questions<select value={count} onChange={e => setCount(Number(e.target.value))}><option value="5">5 questions</option><option value="10">10 questions</option><option value="15">15 questions (if available)</option></select></label>
      <div className="sq-bank-note">{questions.length} starter questions available for this selection. The quiz will use up to the selected number.</div>
      <button className="sq-primary" onClick={start}>Start Solo Practice <span>→</span></button>
    </div>
    <p className="sq-disclaimer">Educational practice content. Questions are starter examples and should be reviewed by the HOLOS academic team before formal exam use.</p>
  </section>;

  if (finished) return <section className="sq-shell sq-result"><button className="sq-back" onClick={onExit}><ArrowLeft size={17}/> Back to MedGames</button><div className="sq-result-card"><div className="sq-trophy"><Trophy size={34}/></div><span className="sq-eyebrow">PRACTICE COMPLETED</span><h1>{score >= quiz.length * .7 ? "Great work!" : "Keep learning!"}</h1><div className="sq-score">{score}<small>/{quiz.length}</small></div><p>You answered {score} correctly and {quiz.length - score} incorrectly.</p><div className="sq-score-track"><span style={{ width: `${score / quiz.length * 100}%` }}/></div><div className="sq-result-stats"><div><b>{Math.round(score / quiz.length * 100)}%</b><small>Accuracy</small></div><div><b>{quiz.length}</b><small>Questions</small></div><div><b>{score * 100}</b><small>Practice points*</small></div></div><button className="sq-primary" onClick={restart}><RotateCcw size={17}/> Practice again</button><small className="sq-small-note">*Practice points are displayed locally and are not saved to your account.</small></div></section>;

  return <section className="sq-shell"><button className="sq-back" onClick={onExit}><ArrowLeft size={17}/> Exit practice</button><div className="sq-quiz-head"><div><span className="sq-eyebrow">{current.subject.toUpperCase()} · {current.level.toUpperCase()}</span><h1>Question <em>{index + 1}</em><small> / {quiz.length}</small></h1></div><div className="sq-progress-label">{Math.round((index + 1) / quiz.length * 100)}% complete</div></div><div className="sq-progress"><span style={{ width: `${(index + 1) / quiz.length * 100}%` }}/></div>
    <article className="sq-question-card"><div className="sq-q-number">QUESTION {String(index + 1).padStart(2, "0")}</div><h2>{current.question}</h2><div className="sq-options">{current.options.map((option, i) => <button key={option} className={`sq-option ${selected === i ? "selected" : ""} ${answered && i === current.answer ? "correct" : ""} ${answered && selected === i && i !== current.answer ? "incorrect" : ""}`} disabled={answered} onClick={() => setSelected(i)}><span className="sq-option-letter">{String.fromCharCode(65 + i)}</span>{option}</button>)}</div>{answered && <div className={`sq-explanation ${answers[answers.length - 1]?.correct ? "is-correct" : "is-incorrect"}`}>{answers[answers.length - 1]?.correct ? <CheckCircle2 size={19}/> : <XCircle size={19}/>}<div><b>{answers[answers.length - 1]?.correct ? "Correct answer!" : `Correct answer: ${current.options[current.answer]}`}</b><p>{current.explanation}</p></div></div>}<button className="sq-primary sq-submit" disabled={!answered && selected === null} onClick={answered ? next : submit}>{answered ? (index + 1 === quiz.length ? "View results" : "Next question") : "Submit answer"} <span>→</span></button></article><p className="sq-hint">{answered ? "Review the explanation, then continue." : "Select one answer to submit."}</p>
    {answers.length > 0 && <div className="sq-last-answer">{answers[answers.length - 1].correct ? <CheckCircle2 size={16}/> : <XCircle size={16}/>} Previous answer recorded</div>}
  </section>;
}

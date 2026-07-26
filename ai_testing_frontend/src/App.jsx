// This project's exam paper export requires two extra packages:
//   npm install docx file-saver
// The AI proctoring system requires: npm install face-api.js
// (see ProctoringSystem.jsx for model-file setup instructions)

import React, { useState, useEffect, useRef } from 'react';
import {
  ACADEMIC_DATA, SUBJECT_ICONS, TYPE_CONFIG, TYPE_KEYS, ATTEMPT_LIMITABLE_TYPES,
  CURRICULUM_BANK, pickN, clampCount, EXAM_TYPES
} from './questionBank';
import { loadPersisted, savePersisted } from './storage';
import { calcTotalMarks, gradeFullExam } from './examGrading';
import { exportTestAsWord } from './examExport';
import QuestionSections from './QuestionSections';
import ExamAttempt from './ExamAttempt';


export default function App() {
  const [activeTab, setActiveTab] = useState('factory');
  const [selectedClass, setSelectedClass] = useState('Class 4');
  const [selectedSubject, setSelectedSubject] = useState('Mathematics');

  const [sidebarExpanded, setSidebarExpanded] = useState(true);

  const [schoolName, setSchoolName] = useState('');
  const [examTitle, setExamTitle] = useState('Mid Term Examination 2026');
  const [examSession, setExamSession] = useState('');
  const [examType, setExamType] = useState('mid_term');
  const [requireProctoring, setRequireProctoring] = useState(true);
  const [inputUnitNo, setInputUnitNo] = useState('1');
  const [inputUnitName, setInputUnitName] = useState('Introduction to Advanced Foundations');

  const [creationMode, setCreationMode] = useState('ai');
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [textContext, setTextContext] = useState('');
  const [timerCap, setTimerCap] = useState(15);
  const [isLoading, setIsLoading] = useState(false);

  const [enabledTypes, setEnabledTypes] = useState({ FIB: true, MCQ: true, TF: true, ShortQ: true, LongQ: true });
  const [questionDistribution, setQuestionDistribution] = useState({ FIB: 2, MCQ: 5, TF: 5, ShortQ: 4, LongQ: 2 });
  // Board-paper style "attempt only N of the total generated" for Short/Long questions.
  const [attemptRequired, setAttemptRequired] = useState({ ShortQ: 2, LongQ: 1 });
  const [bankFallbackNotice, setBankFallbackNotice] = useState(null);
  const [repeatNotice, setRepeatNotice] = useState(null);

  const [activeTest, setActiveTest] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const [scheduledTests, setScheduledTests] = useState(() => loadPersisted('examcore_scheduled', []));
  const [performanceHistory, setPerformanceHistory] = useState(() => loadPersisted('examcore_history', []));
  const [metricsSearch, setMetricsSearch] = useState('');

  const [isAttempting, setIsAttempting] = useState(false);
  const [currentAttemptTest, setCurrentAttemptTest] = useState(null);
  const [lastCompletedReview, setLastCompletedReview] = useState(null);

  const idCounterRef = useRef(0);
  const nextId = (prefix) => `${prefix}_${Date.now()}_${idCounterRef.current++}`;

  useEffect(() => savePersisted('examcore_scheduled', scheduledTests), [scheduledTests]);
  useEffect(() => savePersisted('examcore_history', performanceHistory), [performanceHistory]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setIsAttempting(false);
    setLastCompletedReview(null);
  };

  const handleTriggerEngine = () => {
    setIsLoading(true);
    setBankFallbackNotice(null);
    setRepeatNotice(null);

    setTimeout(() => {
      const items = [];
      const repeatedTypeLabels = [];

      if (creationMode === 'manual') {
        TYPE_KEYS.forEach((type) => {
          if (!enabledTypes[type]) return;
          const count = clampCount(questionDistribution[type]);
          for (let i = 0; i < count; i++) {
            const base = {
              id: nextId('q'),
              type,
              marks: TYPE_CONFIG[type].marks,
              questionText: `Enter manual ${TYPE_CONFIG[type].short} #${i + 1} prompt here...`,
              justification: "Provide scoring rubric notes."
            };
            if (type === 'MCQ') {
              base.options = ["Option Alpha", "Option Beta", "Option Gamma", "Option Delta"];
              base.correctAnswer = "A";
            } else if (type === 'TF') {
              base.options = ["True", "False"];
              base.correctAnswer = "True";
            } else if (type === 'FIB') {
              base.options = null;
              base.correctAnswer = "answer";
            } else {
              base.options = null;
              base.correctAnswer = "Teacher criteria / model answer.";
            }
            items.push(base);
          }
        });
      } else {
        const hasBank = Boolean(CURRICULUM_BANK[selectedSubject]);
        const key = hasBank ? selectedSubject : "General Science";
        if (!hasBank) {
          setBankFallbackNotice(
            `No dedicated question bank yet for "${selectedSubject}" — using General Science content as a placeholder.`
          );
        }
        const pool = CURRICULUM_BANK[key];
        const poolKeyMap = { FIB: 'fib', MCQ: 'mcqs', TF: 'tfPool', ShortQ: 'shortQs', LongQ: 'longQs' };

        TYPE_KEYS.forEach((type) => {
          if (!enabledTypes[type]) return;
          const bankPool = pool[poolKeyMap[type]];
          const count = clampCount(questionDistribution[type]);
          const { items: picked, repeated } = pickN(bankPool, count);
          if (repeated) repeatedTypeLabels.push(TYPE_CONFIG[type].short);

          picked.forEach((item) => {
            const q = {
              id: nextId('q'),
              type,
              marks: TYPE_CONFIG[type].marks,
              questionText: item.q,
              justification: item.j
            };
            if (type === 'MCQ') {
              q.options = [...item.o];
              q.correctAnswer = item.a;
            } else if (type === 'TF') {
              q.options = ["True", "False"];
              q.correctAnswer = item.a;
            } else if (type === 'FIB') {
              q.options = null;
              q.correctAnswer = item.a;
            } else {
              q.options = null;
              q.correctAnswer = "Model answer — graded manually against the rationale.";
            }
            items.push(q);
          });
        });
      }

      if (repeatedTypeLabels.length > 0) {
        setRepeatNotice(
          `The question bank ran out of unique items for: ${repeatedTypeLabels.join(', ')}. Some questions were repeated to reach your requested count.`
        );
      }

      // Attach attempt-limit rules for board-paper style "attempt N of M" —
      // only meaningful for enabled Short/Long question pools.
      const attemptRules = {};
      ATTEMPT_LIMITABLE_TYPES.forEach((type) => {
        if (!enabledTypes[type]) return;
        const total = clampCount(questionDistribution[type]);
        attemptRules[type] = Math.min(clampCount(attemptRequired[type], 1, total), total);
      });

      setActiveTest({
        id: nextId('test'),
        title: `${selectedSubject} Academic Blueprint Examination`,
        schoolName: schoolName.trim(),
        examTitle: examTitle.trim() || 'Examination',
        examSession: examSession.trim(),
        examType,
        examTypeLabel: EXAM_TYPES.find((t) => t.id === examType)?.label || 'Test',
        requireProctoring,
        unitNo: inputUnitNo.trim() || "1",
        unitName: inputUnitName.trim() || "General Syllabus Core",
        class: selectedClass,
        subject: selectedSubject,
        duration: timerCap,
        attemptRules,
        questions: items
      });
      setIsLoading(false);
    }, 500);
  };

  const appendManualQuestionType = (type) => {
    if (!activeTest) return;
    const newQ = {
      id: nextId('q_append'),
      type,
      marks: TYPE_CONFIG[type].marks,
      questionText: `Custom Manual ${TYPE_CONFIG[type].short} Entry.`,
      justification: "Provide scoring rubric notes."
    };

    if (type === 'MCQ') {
      newQ.options = ["Option Alpha", "Option Beta", "Option Gamma", "Option Delta"];
      newQ.correctAnswer = "A";
    } else if (type === 'TF') {
      newQ.options = ["True", "False"];
      newQ.correctAnswer = "True";
    } else if (type === 'FIB') {
      newQ.options = null;
      newQ.correctAnswer = "answer";
    } else {
      newQ.options = null;
      newQ.correctAnswer = "Teacher criteria / model answer.";
    }

    setActiveTest((prev) => ({ ...prev, questions: [...prev.questions, newQ] }));
  };

  const handleUpdateQuestionField = (qId, field, val) => {
    setActiveTest((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (q.id === qId ? { ...q, [field]: val } : q))
    }));
  };

  const handleUpdateOptionField = (qId, optIdx, val) => {
    setActiveTest((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== qId) return q;
        const opts = [...q.options];
        opts[optIdx] = val;
        return { ...q, options: opts };
      })
    }));
  };

  const handleScheduleTest = () => {
    if (!activeTest) return;
    setScheduledTests((prev) => [...prev, { ...activeTest, id: nextId('sched') }]);
    setActiveTest(null);
    switchTab('schedule');
  };

  const handleDeleteFromSchedule = (id) => {
    if (!window.confirm('Remove this test from the schedule? This cannot be undone.')) return;
    setScheduledTests((prev) => prev.filter((t) => t.id !== id));
  };

  const handleDeleteFromMetrics = (id) => {
    if (!window.confirm('Delete this performance record? This cannot be undone.')) return;
    setPerformanceHistory((prev) => prev.filter((h) => h.id !== id));
    setLastCompletedReview((prev) => (prev && prev.id === id ? null : prev));
  };

  const startExamSession = (test) => {
    setCurrentAttemptTest(test);
    setIsAttempting(true);
  };

  // Called once by ExamAttempt when the student submits (or the timer runs
  // out). Grading now lives in examGrading.js; this just builds and stores
  // the history entry, including the proctoring report.
  const handleExamSubmitted = (test, studentMetadata, studentAnswers, proctoringReport) => {
    const { autoEarned, autoTotal, manualTotal, score } = gradeFullExam(test, studentAnswers);

    const entry = {
      id: nextId('history'),
      title: test.title,
      unitNo: test.unitNo,
      unitName: test.unitName,
      class: test.class,
      subject: test.subject,
      examType: test.examType,
      examTypeLabel: test.examTypeLabel,
      score,
      autoEarned,
      autoTotal,
      manualTotal,
      student: studentMetadata,
      date: new Date().toLocaleDateString(),
      questions: test.questions,
      attemptRules: test.attemptRules,
      answersSubmitted: studentAnswers,
      proctoring: proctoringReport
    };

    setPerformanceHistory((prev) => [entry, ...prev]);
    setScheduledTests((prev) => prev.filter((t) => t.id !== test.id));
    setLastCompletedReview(entry);
    setIsAttempting(false);
    setCurrentAttemptTest(null);
    setActiveTab('metrics');
  };

  const anyTypeEnabled = Object.values(enabledTypes).some(Boolean);

  const totalPossibleMarks = TYPE_KEYS.reduce((sum, t) => {
    if (!enabledTypes[t]) return sum;
    const count = clampCount(questionDistribution[t]);
    if (ATTEMPT_LIMITABLE_TYPES.includes(t)) {
      const req = Math.min(clampCount(attemptRequired[t], 1, count), count);
      return sum + req * TYPE_CONFIG[t].marks;
    }
    return sum + count * TYPE_CONFIG[t].marks;
  }, 0);

  // --- Metrics: whole-school + class-wise + pending -------------------
  const classStats = {};
  Object.keys(ACADEMIC_DATA).forEach((cls) => {
    classStats[cls] = { attempts: 0, autoEarned: 0, autoTotal: 0, pendingManual: 0 };
  });
  performanceHistory.forEach((log) => {
    if (!classStats[log.class]) classStats[log.class] = { attempts: 0, autoEarned: 0, autoTotal: 0, pendingManual: 0 };
    classStats[log.class].attempts += 1;
    classStats[log.class].autoEarned += log.autoEarned;
    classStats[log.class].autoTotal += log.autoTotal;
    if (log.manualTotal > 0) classStats[log.class].pendingManual += 1;
  });
  const wholeSchool = Object.values(classStats).reduce(
    (acc, c) => ({
      attempts: acc.attempts + c.attempts,
      autoEarned: acc.autoEarned + c.autoEarned,
      autoTotal: acc.autoTotal + c.autoTotal,
      pendingManual: acc.pendingManual + c.pendingManual
    }),
    { attempts: 0, autoEarned: 0, autoTotal: 0, pendingManual: 0 }
  );
  const wholeSchoolAvg = wholeSchool.autoTotal > 0 ? Math.round((wholeSchool.autoEarned / wholeSchool.autoTotal) * 100) : null;
  const pendingScheduledCount = scheduledTests.length;

  const examTypeStats = {};
  EXAM_TYPES.forEach((t) => { examTypeStats[t.id] = { label: t.label, attempts: 0, autoEarned: 0, autoTotal: 0, pendingManual: 0 }; });
  performanceHistory.forEach((log) => {
    const key = log.examType || 'test';
    if (!examTypeStats[key]) examTypeStats[key] = { label: log.examTypeLabel || 'Test', attempts: 0, autoEarned: 0, autoTotal: 0, pendingManual: 0 };
    examTypeStats[key].attempts += 1;
    examTypeStats[key].autoEarned += log.autoEarned;
    examTypeStats[key].autoTotal += log.autoTotal;
    if (log.manualTotal > 0) examTypeStats[key].pendingManual += 1;
  });

  const filteredHistory = performanceHistory.filter((log) => {
    if (!metricsSearch.trim()) return true;
    const q = metricsSearch.trim().toLowerCase();
    return (
      log.student.studentName?.toLowerCase().includes(q) ||
      log.student.rollNumber?.toLowerCase().includes(q) ||
      log.subject?.toLowerCase().includes(q) ||
      log.examTypeLabel?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex h-screen w-screen bg-slate-950 text-slate-100 font-sans antialiased overflow-hidden text-base">

      {/* ---------------- SIDEBAR ---------------- */}
      <aside className={`border-r border-slate-900 bg-slate-950 flex flex-col h-full flex-shrink-0 transition-all duration-200 ${sidebarExpanded ? 'w-72' : 'w-[76px]'}`}>
        <div className={`h-16 flex items-center border-b border-slate-900 flex-shrink-0 ${sidebarExpanded ? 'justify-between px-4' : 'justify-center px-2'}`}>
          {sidebarExpanded && (
            <span className="font-black text-base tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400 truncate">
              EXAM.CORE AI
            </span>
          )}
          <button
            onClick={() => setSidebarExpanded((v) => !v)}
            title={sidebarExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            className="w-9 h-9 flex-shrink-0 flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 cursor-pointer transition-all"
          >
            <span className="block w-4 h-0.5 bg-slate-300 rounded"></span>
            <span className="block w-4 h-0.5 bg-slate-300 rounded"></span>
            <span className="block w-4 h-0.5 bg-slate-300 rounded"></span>
          </button>
        </div>

        <div className="p-2 space-y-1 border-b border-slate-900 flex-shrink-0">
          {[
            { id: 'factory', icon: '✨', label: 'AI Test Factory' },
            { id: 'schedule', icon: '📅', label: 'Schedules Hub' },
            { id: 'metrics', icon: '📊', label: 'Metrics Track' }
          ].map((nav) => (
            <button
              key={nav.id}
              onClick={() => switchTab(nav.id)}
              title={nav.label}
              className={`w-full flex items-center gap-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${sidebarExpanded ? 'px-3 py-2.5 justify-start' : 'px-0 py-2.5 justify-center'} ${activeTab === nav.id ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-900/60'}`}
            >
              <span className="text-lg leading-none">{nav.icon}</span>
              {sidebarExpanded && <span>{nav.label}</span>}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-3 scrollbar-none">
          {sidebarExpanded ? (
            <>
              <h3 className="text-xs font-bold tracking-widest text-slate-500 uppercase px-2">Academic Tiers</h3>
              {Object.entries(ACADEMIC_DATA).map(([className, subjects]) => (
                <div key={className} className="space-y-0.5">
                  <div className="text-sm font-bold text-slate-300 px-2 py-1.5 bg-slate-900/40 rounded flex items-center gap-1">
                    📚 {className}
                  </div>
                  <div className="pl-3 border-l border-slate-900 ml-2 space-y-0.5">
                    {subjects.map((sub) => (
                      <button
                        key={sub}
                        onClick={() => { setSelectedClass(className); setSelectedSubject(sub); setBankFallbackNotice(null); setRepeatNotice(null); }}
                        className={`w-full text-left text-sm px-2 py-1.5 rounded transition-all cursor-pointer truncate flex items-center gap-1.5 ${selectedClass === className && selectedSubject === sub ? 'bg-indigo-600/10 text-indigo-300 font-bold border-l border-indigo-500' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        <span>{SUBJECT_ICONS[sub] || '📘'}</span> {sub}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </>
          ) : (
            <div className="flex flex-col items-center gap-2 pt-1">
              {Object.keys(ACADEMIC_DATA).map((className) => {
                const num = className.replace('Class ', '');
                const active = selectedClass === className;
                return (
                  <button
                    key={className}
                    title={`${className} — click to expand`}
                    onClick={() => { setSidebarExpanded(true); setSelectedClass(className); }}
                    className={`w-11 h-11 rounded-lg flex items-center justify-center text-sm font-bold border transition-all cursor-pointer ${active ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300' : 'bg-slate-900/40 border-slate-800 text-slate-400 hover:text-slate-200'}`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* ---------------- MAIN ---------------- */}
      <main className="flex-1 flex flex-col h-full bg-slate-950 overflow-hidden">
        <header className="h-16 border-b border-slate-900 flex items-center justify-between px-6 flex-shrink-0">
          <div>
            <h1 className="text-base font-bold text-slate-100">Workspace Portal Layout</h1>
            <p className="text-sm text-slate-400 font-medium flex items-center gap-1.5">
              <span>{SUBJECT_ICONS[selectedSubject] || '📘'}</span> {selectedClass} — {selectedSubject}
            </p>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 scrollbar-none">

          {isAttempting && currentAttemptTest && (
            <ExamAttempt test={currentAttemptTest} onSubmit={handleExamSubmitted} />
          )}

          {activeTab === 'metrics' && lastCompletedReview && (
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-2xl space-y-4">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <span className="text-xs text-indigo-300 font-mono font-bold block">Unit {lastCompletedReview.unitNo}: {lastCompletedReview.unitName}</span>
                    <h2 className="text-base font-bold text-white mt-0.5">{lastCompletedReview.title} — Review Dashboard</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {lastCompletedReview.autoTotal > 0 && (
                      <span className="text-sm font-black px-3 py-1.5 bg-emerald-950/50 text-emerald-300 border border-emerald-800 rounded-lg">
                        Auto-graded: {lastCompletedReview.autoEarned}/{lastCompletedReview.autoTotal} ({lastCompletedReview.score}%)
                      </span>
                    )}
                    {lastCompletedReview.manualTotal > 0 && (
                      <span className="text-sm font-black px-3 py-1.5 bg-amber-950/40 text-amber-300 border border-amber-800 rounded-lg">
                        {lastCompletedReview.manualTotal} marks pending manual review
                      </span>
                    )}
                    {lastCompletedReview.proctoring && (
                      <span className={`text-sm font-black px-3 py-1.5 rounded-lg border ${lastCompletedReview.proctoring.trustScore >= 80 ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800' : lastCompletedReview.proctoring.trustScore >= 50 ? 'bg-amber-950/40 text-amber-300 border-amber-800' : 'bg-red-950/40 text-red-300 border-red-800'}`}>
                        🛡️ Trust Score: {lastCompletedReview.proctoring.trustScore} ({lastCompletedReview.proctoring.violations?.length || 0} flags)
                      </span>
                    )}
                  </div>
                </div>

                {lastCompletedReview.proctoring?.violations?.length > 0 && (
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs text-slate-300 space-y-2 max-h-72 overflow-y-auto">
                    <p className="font-bold text-slate-400 uppercase text-[11px] tracking-wide mb-1">Proctoring Log</p>
                    {lastCompletedReview.proctoring.violations.map((v, i) => (
                      <div key={i} className="flex items-center justify-between gap-3 border-b border-slate-900 pb-2 last:border-0 last:pb-0">
                        <div className="flex items-center gap-2 min-w-0">
                          {v.snapshot && (
                            <img src={v.snapshot} alt="Evidence snapshot" className="w-10 h-8 rounded object-cover border border-slate-800 flex-shrink-0" />
                          )}
                          <span className="truncate">{v.detail}</span>
                        </div>
                        <span className="text-slate-500 font-mono flex-shrink-0">{new Date(v.timestamp).toLocaleTimeString()}</span>
                      </div>
                    ))}
                  </div>
                )}

                <QuestionSections
                  questionsList={lastCompletedReview.questions}
                  staticAnswersMap={lastCompletedReview.answersSubmitted}
                  isReviewMode
                  attemptRules={lastCompletedReview.attemptRules}
                />

                <button onClick={() => setLastCompletedReview(null)} className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold rounded-lg transition-all cursor-pointer">
                  Return to Performance History Logs
                </button>
              </div>
            </div>
          )}

          {!isAttempting && activeTab === 'factory' && (
            <div className="max-w-4xl mx-auto space-y-6">

              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5 shadow-lg">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-3">
                  <h2 className="text-sm font-bold tracking-wider uppercase text-slate-200">Assessment Generation Deck</h2>
                  <div className="flex bg-slate-950 p-0.5 border border-slate-800 rounded text-sm">
                    <button onClick={() => setCreationMode('ai')} className={`px-3 py-1.5 rounded transition-all cursor-pointer ${creationMode === 'ai' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400'}`}>AI Smart Engine</button>
                    <button onClick={() => setCreationMode('manual')} className={`px-3 py-1.5 rounded transition-all cursor-pointer ${creationMode === 'manual' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400'}`}>Manual Draft Mode</button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-950 p-4 border border-slate-850 rounded-xl">
                  <div className="space-y-1 text-sm">
                    <label className="block font-bold text-slate-300 uppercase tracking-wide text-xs">School / Institute Name</label>
                    <input type="text" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="e.g. Modern Language School & College" className="w-full bg-slate-900 border border-slate-800 rounded px-3 py-2 text-slate-100 focus:outline-none focus:border-indigo-500" />
                  </div>
                  <div className="space-y-1 text-sm">
                    <label className="block font-bold text-slate-300 uppercase tracking-wide text-xs">Exam Title</label>
                    <input type="text" value={examTitle} onChange={(e) => setExamTitle(e.target.value)} placeholder="e.g. 1st Term Exam, Aug 2026-27" className="w-full bg-slate-900 border border-slate-800 rounded px-3 py-2 text-slate-100 focus:outline-none focus:border-indigo-500" />
                  </div>
                  <div className="space-y-1 text-sm">
                    <label className="block font-bold text-slate-300 uppercase tracking-wide text-xs">Session</label>
                    <input type="text" value={examSession} onChange={(e) => setExamSession(e.target.value)} placeholder="e.g. 2026-27" className="w-full bg-slate-900 border border-slate-800 rounded px-3 py-2 text-slate-100 focus:outline-none focus:border-indigo-500" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-950 p-4 border border-slate-850 rounded-xl">
                  <div className="space-y-1 text-sm">
                    <label className="block font-bold text-slate-300 uppercase tracking-wide text-xs">Exam Type</label>
                    <select
                      value={examType}
                      onChange={(e) => {
                        const next = e.target.value;
                        setExamType(next);
                        setRequireProctoring(EXAM_TYPES.find((t) => t.id === next)?.defaultRequireProctoring ?? true);
                      }}
                      className="w-full bg-slate-900 border border-slate-800 rounded px-3 py-2 text-slate-100 focus:outline-none focus:border-indigo-500"
                    >
                      {EXAM_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-200 cursor-pointer select-none">
                      <input type="checkbox" checked={requireProctoring} onChange={(e) => setRequireProctoring(e.target.checked)} className="rounded bg-slate-900 border-slate-700 text-indigo-600 h-4 w-4 cursor-pointer" />
                      Require camera proctoring for this test
                    </label>
                  </div>
                </div>
                <p className="text-xs text-slate-500 -mt-2">
                  {requireProctoring
                    ? '⚠️ Students must enable their camera and stay in fullscreen for the whole test.'
                    : 'No camera required — suited to quick, low-stakes tests.'}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-950 p-4 border border-slate-850 rounded-xl">
                  <div className="space-y-1 text-sm">
                    <label className="block font-bold text-slate-300 uppercase tracking-wide text-xs">Chapter / Unit No</label>
                    <input type="text" value={inputUnitNo} onChange={(e) => setInputUnitNo(e.target.value)} placeholder="e.g. 4" className="w-full bg-slate-900 border border-slate-800 rounded px-3 py-2 text-slate-100 focus:outline-none focus:border-indigo-500" />
                  </div>
                  <div className="md:col-span-2 space-y-1 text-sm">
                    <label className="block font-bold text-slate-300 uppercase tracking-wide text-xs">Chapter / Unit Title Name</label>
                    <input type="text" value={inputUnitName} onChange={(e) => setInputUnitName(e.target.value)} placeholder="e.g. Fundamental Linear Vectors & Parity" className="w-full bg-slate-900 border border-slate-800 rounded px-3 py-2 text-slate-100 focus:outline-none focus:border-indigo-500" />
                  </div>
                </div>

                {bankFallbackNotice && (
                  <div className="p-3 bg-amber-950/30 border border-amber-900/40 rounded-lg text-sm text-amber-300">
                    ⚠️ {bankFallbackNotice}
                  </div>
                )}
                {repeatNotice && (
                  <div className="p-3 bg-amber-950/30 border border-amber-900/40 rounded-lg text-sm text-amber-300">
                    ⚠️ {repeatNotice}
                  </div>
                )}

                {creationMode === 'ai' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="block text-sm font-bold text-slate-300 uppercase tracking-wide">Context Document Blueprint</label>
                      <div className="border border-dashed border-slate-800 hover:border-indigo-500/50 rounded-xl p-4 text-center relative bg-slate-950/40 group transition-all">
                        <input type="file" multiple accept="application/pdf,image/*" onChange={(e) => setUploadedFiles(Array.from(e.target.files))} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
                        <span className="text-sm text-slate-300 block group-hover:text-slate-100">Drop blueprint files or target chapter outlines</span>
                        <span className="text-xs text-slate-500 block mt-1">If empty, AI core uses standard syllabus content</span>
                      </div>
                      {uploadedFiles.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {uploadedFiles.map((f, idx) => (
                            <span key={idx} className="text-xs bg-slate-950 border border-slate-850 px-2 py-0.5 rounded text-indigo-300 max-w-[200px] truncate">📎 {f.name}</span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="block text-sm font-bold text-slate-300 uppercase tracking-wide">Dynamic Content Prompt Layer</label>
                      <textarea rows={3} value={textContext} onChange={(e) => setTextContext(e.target.value)} placeholder="Enter localized restrictions or lesson text constraints to guide evaluation models..." className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none" />
                    </div>
                  </div>
                )}

                {creationMode === 'manual' && (
                  <div className="p-3 bg-indigo-950/30 border border-indigo-900/40 rounded-xl text-sm text-indigo-300">
                    ⚙️ <strong>Manual Draft Mode:</strong> the counts below control how many blank template questions of each type get created for you to fill in.
                  </div>
                )}

                <div>
                  <label className="block text-sm font-bold text-slate-300 uppercase tracking-wide mb-2">Question Pools & Marks</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {TYPE_KEYS.map((type) => {
                      const cfg = TYPE_CONFIG[type];
                      const isAttemptLimitable = ATTEMPT_LIMITABLE_TYPES.includes(type);
                      return (
                        <div key={type} className="bg-slate-950 border border-slate-850 rounded-xl p-3 space-y-2">
                          <label className="flex items-center gap-2 text-sm font-bold text-slate-200 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={enabledTypes[type]}
                              onChange={(e) => setEnabledTypes({ ...enabledTypes, [type]: e.target.checked })}
                              className="rounded bg-slate-900 border-slate-700 text-indigo-600 h-4 w-4 cursor-pointer"
                            />
                            {cfg.short}
                          </label>
                          <div>
                            <label className="text-[10px] text-slate-500 block mb-0.5">{isAttemptLimitable ? 'Total generated' : 'Count'}</label>
                            <input
                              type="number"
                              min={1}
                              max={50}
                              disabled={!enabledTypes[type]}
                              value={questionDistribution[type]}
                              onChange={(e) => setQuestionDistribution({ ...questionDistribution, [type]: e.target.value })}
                              onBlur={(e) => setQuestionDistribution({ ...questionDistribution, [type]: clampCount(e.target.value) })}
                              className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-sm text-slate-100 font-mono disabled:opacity-30 focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                          {isAttemptLimitable && (
                            <div>
                              <label className="text-[10px] text-slate-500 block mb-0.5">Attempt only</label>
                              <input
                                type="number"
                                min={1}
                                max={clampCount(questionDistribution[type])}
                                disabled={!enabledTypes[type]}
                                value={attemptRequired[type]}
                                onChange={(e) => setAttemptRequired({ ...attemptRequired, [type]: e.target.value })}
                                onBlur={(e) => setAttemptRequired({ ...attemptRequired, [type]: clampCount(e.target.value, 1, clampCount(questionDistribution[type])) })}
                                className="w-full bg-slate-900 border border-slate-700 rounded p-1.5 text-sm text-slate-100 font-mono disabled:opacity-30 focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                          )}
                          <p className="text-xs text-slate-500">{cfg.marks} mark{cfg.marks > 1 ? 's' : ''} / question</p>
                        </div>
                      );
                    })}
                  </div>
                  {!anyTypeEnabled && (
                    <p className="text-sm text-amber-400 mt-2">Enable at least one question pool to generate a test.</p>
                  )}
                  {anyTypeEnabled && (
                    <p className="text-sm text-slate-400 mt-2">Total paper value: <span className="font-bold text-slate-200">{totalPossibleMarks} marks</span></p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-bold text-slate-300 uppercase">Timer Frame Limit (m):</label>
                    <input type="number" min={5} value={timerCap} onChange={(e) => setTimerCap(parseInt(e.target.value) || 5)} className="w-20 bg-slate-950 border border-slate-800 rounded px-2 py-1.5 text-sm text-slate-100 focus:outline-none" />
                  </div>
                  <button
                    onClick={handleTriggerEngine}
                    disabled={isLoading || !anyTypeEnabled}
                    className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl uppercase tracking-wider transition-all cursor-pointer shadow-md"
                  >
                    {isLoading ? "Compiling Blueprint Architecture..." : "Initialize Active Work Sheet"}
                  </button>
                </div>
              </div>

              {activeTest ? (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 shadow-lg">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs bg-indigo-500/10 text-indigo-300 font-bold px-2 py-0.5 rounded border border-indigo-900/40 uppercase tracking-widest">{activeTest.class} — {activeTest.subject}</span>
                        <span className="text-xs bg-purple-500/10 text-purple-300 font-bold px-2 py-0.5 rounded border border-purple-900/40 uppercase tracking-widest">{activeTest.examTypeLabel}</span>
                        {activeTest.requireProctoring && (
                          <span className="text-xs bg-emerald-500/10 text-emerald-300 font-bold px-2 py-0.5 rounded border border-emerald-900/40 uppercase tracking-widest">🛡️ Proctored</span>
                        )}
                      </div>
                      <div className="text-slate-300 font-mono text-xs mt-1 font-extrabold">📍 Unit {activeTest.unitNo}: {activeTest.unitName}</div>
                      <h3 className="text-base font-black text-slate-100 mt-0.5">{activeTest.title}</h3>
                      <p className="text-xs text-slate-500 mt-1">{activeTest.schoolName || 'No school name set'} • {activeTest.examTitle} • {activeTest.examSession ? `Session ${activeTest.examSession} • ` : ''}Total Marks: {calcTotalMarks(activeTest)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                      <button onClick={() => exportTestAsWord(activeTest)} className="px-3 py-2 text-sm font-bold rounded-lg border bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800 transition-all cursor-pointer flex items-center gap-1.5">
                        📄 Export
                      </button>
                      <button onClick={() => setIsEditing(!isEditing)} className={`px-3 py-2 text-sm font-bold rounded-lg border transition-all cursor-pointer ${isEditing ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800'}`}>
                        {isEditing ? "💾 Save Configuration Changes" : "📝 Modify Option Structures"}
                      </button>
                      <button onClick={handleScheduleTest} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-lg transition-all cursor-pointer shadow">
                        Deploy & Commit Roster
                      </button>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {activeTest.questions.map((q) => (
                      <div key={q.id} className="p-4 bg-slate-950 border border-slate-850 rounded-xl space-y-3">
                        <div className="flex justify-between text-xs font-bold text-slate-400 tracking-wider uppercase">
                          <span>Question Node Component Item Entry</span>
                          <span className="bg-slate-900 border border-slate-800 px-2 py-0.5 rounded text-indigo-300 font-mono">{TYPE_CONFIG[q.type].short} · {q.marks} mk{q.marks > 1 ? 's' : ''}</span>
                        </div>

                        {isEditing ? (
                          <div className="space-y-3 text-sm">
                            <div>
                              <label className="block text-xs text-slate-400 uppercase mb-1 font-bold">Question Text</label>
                              <input type="text" value={q.questionText} onChange={(e) => handleUpdateQuestionField(q.id, 'questionText', e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded p-2.5 text-slate-100 focus:outline-none" />
                            </div>

                            {q.options && (
                              <div className="space-y-2 pl-2 border-l-2 border-slate-800">
                                <label className="block text-xs text-slate-400 uppercase font-bold">Answer Options</label>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  {q.options.map((opt, oIdx) => (
                                    <div key={oIdx} className="flex items-center gap-2 bg-slate-900/60 p-2 border border-slate-800 rounded">
                                      <span className="font-bold text-slate-400">{q.type === 'MCQ' ? String.fromCharCode(65 + oIdx) : oIdx + 1}.</span>
                                      <input type="text" value={opt} onChange={(e) => handleUpdateOptionField(q.id, oIdx, e.target.value)} className="flex-1 bg-transparent border-none p-0 text-slate-100 text-sm focus:outline-none" />
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                              <div>
                                <label className="block text-xs text-slate-400 uppercase mb-1 font-bold">Correct Answer Key</label>
                                {(q.type === 'ShortQ' || q.type === 'LongQ' || q.type === 'FIB') ? (
                                  <input type="text" value={q.correctAnswer} onChange={(e) => handleUpdateQuestionField(q.id, 'correctAnswer', e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-sm text-indigo-300 focus:outline-none" />
                                ) : (
                                  <select value={q.correctAnswer} onChange={(e) => handleUpdateQuestionField(q.id, 'correctAnswer', e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-indigo-300 font-mono font-bold focus:outline-none">
                                    {q.type === 'MCQ' ? (
                                      q.options?.map((_, oIdx) => (
                                        <option key={oIdx} value={String.fromCharCode(65 + oIdx)}>Option {String.fromCharCode(65 + oIdx)}</option>
                                      ))
                                    ) : (
                                      <>
                                        <option value="True">True</option>
                                        <option value="False">False</option>
                                      </>
                                    )}
                                  </select>
                                )}
                              </div>
                              <div>
                                <label className="block text-xs text-slate-400 uppercase mb-1 font-bold">Scoring Rationale (the "why")</label>
                                <input type="text" value={q.justification || ''} onChange={(e) => handleUpdateQuestionField(q.id, 'justification', e.target.value)} className="w-full bg-slate-900 border border-slate-800 rounded p-2 text-slate-300 text-sm" placeholder="Explain why this answer is correct..." />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2 text-sm">
                            <p className="font-medium text-slate-100 leading-relaxed">{q.questionText}</p>
                            {q.options && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                                {q.options.map((opt, oIdx) => (
                                  <div key={oIdx} className="p-2.5 bg-slate-900/60 border border-slate-850 rounded text-slate-300 text-xs">
                                    <span className="font-bold text-indigo-300 mr-1.5">{q.type === 'MCQ' ? `${String.fromCharCode(65 + oIdx)}.` : '•'}</span> {opt}
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="mt-2 pt-2 border-t border-slate-900/60 flex flex-wrap gap-x-5 gap-y-1 text-xs font-mono">
                              <span className="text-emerald-400">✔️ Answer Key: <span className="font-bold">{q.correctAnswer}</span></span>
                              <span className="text-slate-400 truncate max-w-md">💡 Rationale: {q.justification}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2">
                      {TYPE_KEYS.map((type) => (
                        <button key={type} onClick={() => appendManualQuestionType(type)} className="flex-1 min-w-[140px] py-2.5 bg-slate-950 border border-dashed border-slate-800 text-slate-300 hover:text-indigo-300 text-sm rounded-xl font-bold transition-all cursor-pointer">
                          ➕ Append {TYPE_CONFIG[type].short}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 border border-dashed border-slate-900 rounded-2xl text-center bg-slate-900/10">
                  <p className="text-slate-400 text-sm font-semibold">Active workspace configuration screen waiting.</p>
                  <p className="text-sm text-slate-500 mt-0.5">Select your course settings above and initialize.</p>
                </div>
              )}
            </div>
          )}

          {!isAttempting && activeTab === 'schedule' && (
            <div className="max-w-3xl mx-auto bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
              <h2 className="text-sm font-bold tracking-wider text-slate-200 border-b border-slate-800 pb-2 mb-4 uppercase">Staged Examination Rosters</h2>
              {scheduledTests.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center font-medium">No examination profiles currently registered.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {scheduledTests.map((test) => (
                    <div key={test.id} className="p-4 bg-slate-950 border border-slate-850 rounded-xl flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-300 border border-indigo-900/40 text-xs font-bold uppercase rounded tracking-wide">{test.class} — {test.subject}</span>
                            <span className="px-2 py-0.5 bg-purple-500/10 text-purple-300 border border-purple-900/40 text-xs font-bold uppercase rounded tracking-wide">{test.examTypeLabel || 'Test'}</span>
                            {test.requireProctoring && (
                              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-300 border border-emerald-900/40 text-xs font-bold uppercase rounded tracking-wide">🛡️</span>
                            )}
                          </div>
                          <button onClick={() => handleDeleteFromSchedule(test.id)} className="text-red-300 hover:text-red-200 text-xs font-bold px-2 py-0.5 bg-red-950/20 border border-red-900/40 rounded cursor-pointer flex-shrink-0">
                            Delete
                          </button>
                        </div>
                        <div className="text-slate-400 font-mono text-xs mt-2 font-semibold">📍 Unit {test.unitNo}: {test.unitName}</div>
                        <h4 className="text-sm font-bold text-slate-100 mt-0.5 truncate">{test.title}</h4>
                        <p className="text-xs text-slate-400 mt-1">{test.questions?.length || 0} testing nodes • {calcTotalMarks(test)} marks • Runtime Limit: {test.duration} minutes</p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => exportTestAsWord(test)} title="Export" className="px-3 py-2 bg-slate-900 border border-slate-800 text-slate-200 hover:bg-slate-800 font-bold text-sm rounded-lg cursor-pointer transition-all">
                          📄
                        </button>
                        <button onClick={() => startExamSession(test)} className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-lg cursor-pointer transition-all">
                          Launch Live Examination Sheet
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!isAttempting && activeTab === 'metrics' && !lastCompletedReview && (
            <div className="max-w-4xl mx-auto space-y-4">

              {/* Whole-school stats dashboard */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Total Attempts (School-Wide)</p>
                  <p className="text-2xl font-black text-slate-100 mt-1">{wholeSchool.attempts}</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Whole-School Avg Score</p>
                  <p className="text-2xl font-black text-emerald-300 mt-1">{wholeSchoolAvg !== null ? `${wholeSchoolAvg}%` : '—'}</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Pending Manual Reviews</p>
                  <p className="text-2xl font-black text-amber-300 mt-1">{wholeSchool.pendingManual}</p>
                </div>
                <button onClick={() => switchTab('schedule')} className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-left hover:border-indigo-600 transition-all cursor-pointer">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Pending Scheduled Tests</p>
                  <p className="text-2xl font-black text-indigo-300 mt-1">{pendingScheduledCount}</p>
                </button>
              </div>

              {/* Class-wise breakdown */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                <h2 className="text-sm font-bold tracking-wider text-slate-200 border-b border-slate-800 pb-2 mb-4 uppercase">Class-Wise Results</h2>
                <div className="overflow-x-auto rounded-lg border border-slate-850">
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="bg-slate-950 text-slate-400 font-bold uppercase text-xs tracking-wider border-b border-slate-850">
                      <tr>
                        <th className="p-3">Class</th>
                        <th className="p-3 text-center">Attempts</th>
                        <th className="p-3 text-center">Avg Score</th>
                        <th className="p-3 text-center">Pending Manual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850/60">
                      {Object.entries(classStats).map(([cls, stats]) => {
                        const avg = stats.autoTotal > 0 ? Math.round((stats.autoEarned / stats.autoTotal) * 100) : null;
                        return (
                          <tr key={cls} className="hover:bg-slate-900/30 transition-colors">
                            <td className="p-3 font-semibold text-slate-100">{cls}</td>
                            <td className="p-3 text-center font-mono">{stats.attempts}</td>
                            <td className="p-3 text-center font-mono text-emerald-300 font-bold">{avg !== null ? `${avg}%` : '—'}</td>
                            <td className="p-3 text-center font-mono text-amber-300">{stats.pendingManual}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Exam-type breakdown — Test / Mid Term / Final Term */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                <h2 className="text-sm font-bold tracking-wider text-slate-200 border-b border-slate-800 pb-2 mb-4 uppercase">Results by Exam Type</h2>
                <div className="overflow-x-auto rounded-lg border border-slate-850">
                  <table className="w-full text-left text-sm text-slate-300">
                    <thead className="bg-slate-950 text-slate-400 font-bold uppercase text-xs tracking-wider border-b border-slate-850">
                      <tr>
                        <th className="p-3">Exam Type</th>
                        <th className="p-3 text-center">Attempts</th>
                        <th className="p-3 text-center">Avg Score</th>
                        <th className="p-3 text-center">Pending Manual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850/60">
                      {Object.values(examTypeStats).map((stats) => {
                        const avg = stats.autoTotal > 0 ? Math.round((stats.autoEarned / stats.autoTotal) * 100) : null;
                        return (
                          <tr key={stats.label} className="hover:bg-slate-900/30 transition-colors">
                            <td className="p-3 font-semibold text-slate-100">{stats.label}</td>
                            <td className="p-3 text-center font-mono">{stats.attempts}</td>
                            <td className="p-3 text-center font-mono text-emerald-300 font-bold">{avg !== null ? `${avg}%` : '—'}</td>
                            <td className="p-3 text-center font-mono text-amber-300">{stats.pendingManual}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Student-level records */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-4">
                  <h2 className="text-sm font-bold tracking-wider text-slate-200 uppercase">Analytical Performance Tracks</h2>
                  <input
                    type="text"
                    value={metricsSearch}
                    onChange={(e) => setMetricsSearch(e.target.value)}
                    placeholder="🔍 Search by student, roll no., or subject..."
                    className="w-full sm:w-64 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {performanceHistory.length === 0 ? (
                  <p className="text-sm text-slate-400 py-8 text-center font-medium">No evaluation records logged yet.</p>
                ) : filteredHistory.length === 0 ? (
                  <p className="text-sm text-slate-400 py-8 text-center font-medium">No records match "{metricsSearch}".</p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-850">
                    <table className="w-full text-left text-sm text-slate-300">
                      <thead className="bg-slate-950 text-slate-400 font-bold uppercase text-xs tracking-wider border-b border-slate-850">
                        <tr>
                          <th className="p-3">Candidate</th>
                          <th className="p-3">Class</th>
                          <th className="p-3">Exam Type</th>
                          <th className="p-3">Unit / Scope</th>
                          <th className="p-3 text-center">Marks</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-850/60">
                        {filteredHistory.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-900/30 transition-colors">
                            <td className="p-3 font-semibold text-slate-100">{log.student.studentName} <span className="text-xs text-slate-400 font-mono block">#{log.student.rollNumber}</span></td>
                            <td className="p-3 text-slate-200 font-medium">{log.class} — <span className="text-slate-400 text-xs">{log.subject}</span></td>
                            <td className="p-3 text-slate-300 text-xs">{log.examTypeLabel || 'Test'}</td>
                            <td className="p-3 text-slate-300 font-mono text-xs truncate max-w-[165px]">Unit {log.unitNo}: {log.unitName}</td>
                            <td className="p-3 text-center font-mono text-emerald-300 font-bold bg-emerald-950/10">
                              {log.autoTotal > 0 ? `${log.autoEarned}/${log.autoTotal} (${log.score}%)` : '—'}
                              {log.manualTotal > 0 && <div className="text-amber-300 text-xs font-normal">+{log.manualTotal} pending</div>}
                            </td>
                            <td className="p-3 text-right space-x-1.5">
                              <button onClick={() => setLastCompletedReview(log)} className="px-2.5 py-1.5 bg-indigo-950/60 border border-indigo-900/40 text-indigo-300 hover:text-indigo-200 text-xs font-bold rounded cursor-pointer">
                                Review
                              </button>
                              <button onClick={() => handleDeleteFromMetrics(log.id)} className="px-2.5 py-1.5 bg-red-950/40 border border-red-900/40 text-red-300 hover:text-red-200 text-xs font-bold rounded cursor-pointer">
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}

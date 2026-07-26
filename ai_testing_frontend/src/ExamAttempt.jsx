import React, { useState, useEffect, useRef } from 'react';
import QuestionSections from './QuestionSections';
import { useProctoring, useFullscreenGuard, ProctoringStatusBar } from './ProctoringSystem';

// Renders the entire live exam experience: camera gate -> student auth ->
// fullscreen, proctored exam -> submit. Owns all of its own state (answers,
// timer, metadata) so App.jsx doesn't need to.
//
// test.requireProctoring controls whether camera monitoring is mandatory for
// this particular test (defaults to true for older tests that predate the
// field). Quick, low-stakes tests can turn it off entirely.
//
// onSubmit(test, studentMetadata, studentAnswers, proctoringReport) is
// called once, either by the student clicking submit or the timer hitting 0.
const LOW_TRUST_THRESHOLD = 40;

export default function ExamAttempt({ test, onSubmit }) {
  const proctoringRequired = test.requireProctoring !== false;

  const [studentMetadata, setStudentMetadata] = useState({ studentName: '', rollNumber: '' });
  const [isMetadataSubmitted, setIsMetadataSubmitted] = useState(false);
  const [examStarted, setExamStarted] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState((test.duration || 15) * 60);
  const [studentAnswers, setStudentAnswers] = useState({});
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [fullscreenNotice, setFullscreenNotice] = useState(false);
  const [toast, setToast] = useState(null);
  const seenViolationCountRef = useRef(0);

  const proctor = useProctoring({ enabled: examStarted && proctoringRequired });
  const { enterFullscreen, exitFullscreen } = useFullscreenGuard({
    enabled: examStarted,
    onExit: () => {
      if (proctoringRequired) proctor.logViolation('fullscreen_exit');
      setFullscreenNotice(true);
    }
  });

  // Live toast — the persistent status bar shows current state, but a
  // fresh, momentary banner for each *new* flag makes the monitoring feel
  // real-time instead of something the student has to notice on their own.
  useEffect(() => {
    if (!proctoringRequired) return undefined;
    if (proctor.violations.length > seenViolationCountRef.current) {
      const latest = proctor.violations[proctor.violations.length - 1];
      setToast(latest);
      seenViolationCountRef.current = proctor.violations.length;
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [proctor.violations, proctoringRequired]);

  const submitExam = () => {
    if (submittedOnce) return;
    setSubmittedOnce(true);
    if (proctoringRequired) proctor.stopCamera();
    exitFullscreen();
    onSubmit(test, studentMetadata, studentAnswers, proctoringRequired
      ? { violations: proctor.violations, trustScore: proctor.trustScore }
      : { violations: [], trustScore: 100, skipped: true });
  };

  // Timer — ticks only while the exam is actually running.
  useEffect(() => {
    if (!examStarted || submittedOnce) return undefined;
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [examStarted, submittedOnce]);

  useEffect(() => {
    if (examStarted && secondsRemaining === 0 && !submittedOnce) {
      submitExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsRemaining, examStarted]);

  const handleStartExam = () => {
    // Must be inside a user-gesture handler (this click) for
    // requestFullscreen to be allowed by the browser.
    setIsMetadataSubmitted(true);
    setExamStarted(true);
    enterFullscreen();
  };

  const mm = String(Math.floor(secondsRemaining / 60)).padStart(2, '0');
  const ss = String(secondsRemaining % 60).padStart(2, '0');
  const timeLow = secondsRemaining <= 60;
  const trustIsLow = proctoringRequired && examStarted && proctor.trustScore < LOW_TRUST_THRESHOLD;

  // --- Step 1: identity check (+ camera gate, only if this test requires it). ---
  if (!isMetadataSubmitted) {
    const canStart = proctoringRequired ? proctor.cameraReady : true;
    return (
      <div className="fixed inset-0 z-50 bg-slate-950 flex items-center justify-center p-6 overflow-y-auto">
        <div className="w-full max-w-md space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">
              {proctoringRequired ? 'Camera & Identity Check' : 'Identity Check'}
            </h3>

            {proctoringRequired && (
              <>
                <p className="text-xs text-slate-400">
                  This test uses camera-based proctoring. Your camera must be on for the entire test — the test cannot start without it.
                </p>
                {!proctor.cameraReady ? (
                  <div className="space-y-3">
                    <button onClick={proctor.requestCamera} className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-lg cursor-pointer transition-all">
                      📷 Enable Camera
                    </button>
                    {proctor.cameraError && (
                      <p className="text-xs text-red-300 bg-red-950/30 border border-red-800 rounded-lg p-2.5">{proctor.cameraError}</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <video ref={proctor.videoRef} muted playsInline className="w-full h-40 rounded-lg object-cover bg-black" />
                    <p className="text-xs text-emerald-300 bg-emerald-950/30 border border-emerald-800 rounded-lg p-2.5">✔ Camera active. You can proceed.</p>
                  </div>
                )}
              </>
            )}
            {!proctoringRequired && (
              <p className="text-xs text-slate-400 bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                This test doesn't require camera proctoring.
              </p>
            )}

            {canStart && (
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div>
                  <label className="block text-slate-300 mb-1 text-sm font-medium">Student Full Name</label>
                  <input type="text" value={studentMetadata.studentName} onChange={(e) => setStudentMetadata({ ...studentMetadata, studentName: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1 text-sm font-medium">Roll Reference ID</label>
                  <input type="text" value={studentMetadata.rollNumber} onChange={(e) => setStudentMetadata({ ...studentMetadata, rollNumber: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500" />
                </div>
                <button
                  disabled={!studentMetadata.studentName || !studentMetadata.rollNumber}
                  onClick={handleStartExam}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm rounded-lg cursor-pointer transition-all"
                >
                  {proctoringRequired ? 'Start Proctored Test (Fullscreen)' : 'Start Test (Fullscreen)'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --- Step 2: the actual full-screen exam. ---
  return (
    <div className="fixed inset-0 z-50 bg-slate-950 overflow-y-auto">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] bg-red-950/90 border border-red-700 text-red-200 text-sm font-semibold px-4 py-2.5 rounded-lg shadow-xl flex items-center gap-2 animate-pulse">
          ⚠ {toast.detail}
        </div>
      )}
      <div className="max-w-3xl mx-auto p-6 space-y-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          {proctoringRequired && (
            <ProctoringStatusBar videoRef={proctor.videoRef} liveStatus={proctor.liveStatus} violations={proctor.violations} trustScore={proctor.trustScore} />
          )}

          {trustIsLow && (
            <div className="text-xs bg-red-950/40 border border-red-700 text-red-200 rounded-lg p-2.5 font-semibold">
              🚨 Your integrity trust score is low ({proctor.trustScore}). This session is being flagged for teacher review — please stay visible, still, and alone in frame for the rest of the test.
            </div>
          )}

          {fullscreenNotice && (
            <div className="flex items-center justify-between gap-3 text-xs bg-amber-950/30 border border-amber-800 text-amber-300 rounded-lg p-2.5">
              <span>⚠ You left fullscreen mode. This has been logged. Please return to fullscreen to continue.</span>
              <button onClick={() => { enterFullscreen(); setFullscreenNotice(false); }} className="px-2.5 py-1 bg-amber-800/40 border border-amber-700 rounded font-bold cursor-pointer flex-shrink-0">
                Re-enter
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs bg-slate-950 border border-slate-800 rounded-lg p-3">
            <div><span className="text-slate-500 font-semibold block">Student</span><span className="text-slate-100 font-bold">{studentMetadata.studentName}</span></div>
            <div><span className="text-slate-500 font-semibold block">Roll No.</span><span className="text-slate-100 font-bold">{studentMetadata.rollNumber}</span></div>
            <div><span className="text-slate-500 font-semibold block">Subject</span><span className="text-slate-100 font-bold">{test.subject}</span></div>
            <div><span className="text-slate-500 font-semibold block">Class</span><span className="text-slate-100 font-bold">{test.class}</span></div>
            <div className="col-span-2 sm:col-span-2"><span className="text-slate-500 font-semibold block">Unit</span><span className="text-slate-100 font-bold">{test.unitNo} — {test.unitName}</span></div>
          </div>

          <div className="flex justify-between items-center border-b border-slate-800 pb-3 text-sm">
            <h2 className="text-base font-bold text-slate-100">{test.title}</h2>
            <div className={`px-3 py-1.5 rounded border font-mono font-bold flex-shrink-0 ${timeLow ? 'bg-red-950/60 text-red-300 border-red-700 animate-pulse' : 'bg-red-950/40 text-red-400 border-red-900'}`}>
              ⏱️ {mm}:{ss}
            </div>
          </div>

          <QuestionSections
            questionsList={test.questions}
            studentAnswers={studentAnswers}
            onAnswer={(qId, val) => setStudentAnswers((prev) => ({ ...prev, [qId]: val }))}
            attemptRules={test.attemptRules}
          />

          <button onClick={submitExam} className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-lg cursor-pointer transition-all">
            Finalize & Submit Evaluation Paper
          </button>
        </div>
      </div>
    </div>
  );
}

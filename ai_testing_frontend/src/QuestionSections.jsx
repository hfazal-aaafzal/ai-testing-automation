import React from 'react';
import { TYPE_CONFIG, ATTEMPT_LIMITABLE_TYPES, toRoman, describeMCQAnswer, getActiveTypesInOrder } from './questionBank';
import { gradeQuestion, buildSectionHeading, statusClasses, statusLabel, cardBorderClasses, explanationBoxClasses, explanationHeading } from './examGrading';

// One component, three modes:
//   - Paper preview (no interactiveCallback, no review): shows the answer key + rationale, teacher-facing.
//   - Live exam (interactiveCallback set): renders inputs, tracks answers via the callback.
//   - Review (isReviewMode): shows the student's answer, grading badge, and a color-coded "why" box.
//
// Numbering: section numbers (Q1, Q2...) only count types that actually have
// questions, and sub-question numbering (i, ii, iii...) runs continuously
// across the WHOLE paper rather than resetting at each section.
export default function QuestionSections({
  questionsList,
  studentAnswers = {},
  onAnswer = null,
  staticAnswersMap = null,
  isReviewMode = false,
  attemptRules = {}
}) {
  const activeTypes = getActiveTypesInOrder(questionsList);
  let globalIdx = 0;

  return (
    <div className="space-y-7">
      {activeTypes.map((type, sectionIdx) => {
        const list = questionsList.filter((q) => q.type === type);
        const required = attemptRules?.[type];
        const showAttemptTracker = ATTEMPT_LIMITABLE_TYPES.includes(type) && required && required < list.length;

        const attemptedCount = showAttemptTracker
          ? list.filter((q) => {
              const ans = staticAnswersMap ? staticAnswersMap[q.id] : studentAnswers[q.id];
              return ans && String(ans).trim().length > 0;
            }).length
          : 0;

        return (
          <div key={type} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="border-b border-slate-800 pb-2.5 space-y-1.5">
              <h3 className="text-sm font-extrabold tracking-wide text-indigo-300 uppercase flex items-center justify-between flex-wrap gap-1">
                <span>{buildSectionHeading(type, sectionIdx + 1, list, attemptRules)}</span>
              </h3>
              {showAttemptTracker && (
                <span className={`inline-block text-xs font-semibold px-2 py-1 rounded ${attemptedCount >= required ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-800' : 'bg-amber-950/30 text-amber-300 border border-amber-800'}`}>
                  Attempted {attemptedCount} of {required} required (out of {list.length} given)
                </span>
              )}
            </div>

            <div className="space-y-4 pt-1">
              {list.map((q) => {
                globalIdx += 1;
                const displayIdx = globalIdx;
                const answer = staticAnswersMap ? staticAnswersMap[q.id] : studentAnswers[q.id];
                const grading = isReviewMode ? gradeQuestion(q, answer) : null;

                const answerDisplay = (() => {
                  if (answer === undefined || answer === null || answer === '') return null;
                  if (type === 'MCQ') return describeMCQAnswer(q, answer);
                  return answer;
                })();
                const correctAnswerDisplay = type === 'MCQ' ? describeMCQAnswer(q, q.correctAnswer) : q.correctAnswer;

                return (
                  <div key={q.id} className={`p-4 bg-slate-950 border rounded-xl space-y-2.5 ${grading ? cardBorderClasses[grading.status] : 'border-slate-850'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm text-slate-100 font-medium leading-relaxed">
                        <span className="text-indigo-400 font-mono font-bold mr-1.5">{toRoman(displayIdx)}.</span> {q.questionText}
                      </p>
                      <span className="flex-shrink-0 text-[11px] font-bold text-slate-400 bg-slate-900 border border-slate-800 rounded px-2 py-0.5">
                        {q.marks} mk{q.marks > 1 ? 's' : ''}
                      </span>
                    </div>

                    {type === 'MCQ' && (
                      onAnswer ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                          {q.options?.map((opt, oIdx) => {
                            const code = String.fromCharCode(65 + oIdx);
                            const active = studentAnswers[q.id] === code;
                            return (
                              <button key={oIdx} onClick={() => onAnswer(q.id, code)} className={`text-left p-2.5 rounded border text-sm cursor-pointer transition-all ${active ? 'bg-indigo-600 border-indigo-500 text-white font-bold' : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'}`}>
                                {code}. {opt}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        q.options && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                            {q.options.map((opt, oIdx) => (
                              <div key={oIdx} className="p-2.5 bg-slate-900/60 border border-slate-850 rounded text-slate-300 text-xs">
                                <span className="font-bold text-indigo-400 mr-1.5">{String.fromCharCode(65 + oIdx)}.</span> {opt}
                              </div>
                            ))}
                          </div>
                        )
                      )
                    )}

                    {type === 'TF' && onAnswer && (
                      <div className="flex gap-2 pt-1">
                        {["True", "False"].map((opt) => (
                          <button key={opt} onClick={() => onAnswer(q.id, opt)} className={`px-4 py-2 rounded border text-sm cursor-pointer transition-all ${studentAnswers[q.id] === opt ? 'bg-indigo-600 border-indigo-500 text-white font-bold' : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'}`}>
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}

                    {type === 'FIB' && onAnswer && (
                      <input
                        type="text"
                        placeholder="Type the missing word or phrase..."
                        value={studentAnswers[q.id] || ''}
                        onChange={(e) => onAnswer(q.id, e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded p-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                      />
                    )}

                    {(type === 'ShortQ' || type === 'LongQ') && onAnswer && (
                      <textarea
                        rows={type === 'LongQ' ? 6 : 3}
                        placeholder="Type your answer here..."
                        value={studentAnswers[q.id] || ''}
                        onChange={(e) => onAnswer(q.id, e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded p-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
                      />
                    )}

                    {!onAnswer && !isReviewMode && (
                      <div className="pt-1 flex flex-wrap gap-x-5 gap-y-1 text-xs font-mono text-slate-500">
                        <span className="text-emerald-400">Key: {correctAnswerDisplay}</span>
                        <span className="truncate max-w-md">Rationale: {q.justification}</span>
                      </div>
                    )}

                    {isReviewMode && (
                      <div className="pt-1.5 space-y-2">
                        <span className={`inline-block text-xs font-bold px-2.5 py-1 rounded-md border ${statusClasses[grading.status]}`}>
                          {statusLabel[grading.status]} — {grading.earned}/{grading.possible} marks
                        </span>
                        <p className="text-xs text-slate-300">
                          <span className="font-bold text-slate-400">Your answer:</span>{' '}
                          {answerDisplay ? <span className="whitespace-pre-wrap">{answerDisplay}</span> : <span className="italic text-slate-500">Not answered</span>}
                        </p>
                        {grading.status === 'incorrect' && (
                          <p className="text-xs text-slate-300">
                            <span className="font-bold text-slate-400">Correct answer:</span> {correctAnswerDisplay}
                          </p>
                        )}
                        <div className={`text-xs border rounded-lg p-2.5 ${explanationBoxClasses[grading.status]}`}>
                          <span className="font-bold block mb-0.5">{explanationHeading[grading.status]}:</span>
                          {q.justification}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

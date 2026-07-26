import { TYPE_CONFIG, AUTO_GRADED_TYPES, ATTEMPT_LIMITABLE_TYPES } from './questionBank';

// Grade a single question against a submitted answer.
//   status: 'correct' | 'incorrect' | 'pending' (pending = needs manual review)
export function gradeQuestion(q, answer) {
  const possible = q.marks ?? TYPE_CONFIG[q.type]?.marks ?? 0;
  if (!AUTO_GRADED_TYPES.includes(q.type)) {
    return { status: 'pending', earned: 0, possible };
  }
  const given = String(answer ?? '').trim().toUpperCase();
  const correct = String(q.correctAnswer ?? '').trim().toUpperCase();
  const isCorrect = given.length > 0 && given === correct;
  return { status: isCorrect ? 'correct' : 'incorrect', earned: isCorrect ? possible : 0, possible };
}

export const statusClasses = {
  correct: 'bg-emerald-950/50 border-emerald-600 text-emerald-300',
  incorrect: 'bg-red-950/50 border-red-600 text-red-300',
  pending: 'bg-amber-950/40 border-amber-700 text-amber-300'
};
export const statusLabel = {
  correct: '✔ Correct',
  incorrect: '✘ Incorrect',
  pending: '📝 Pending Review'
};
export const cardBorderClasses = {
  correct: 'border-emerald-700/60',
  incorrect: 'border-red-700/60',
  pending: 'border-slate-800'
};
export const explanationBoxClasses = {
  correct: 'bg-emerald-950/30 border-emerald-800 text-emerald-200',
  incorrect: 'bg-red-950/30 border-red-800 text-red-200',
  pending: 'bg-amber-950/25 border-amber-800 text-amber-200'
};
export const explanationHeading = {
  correct: '✔ Why this is correct',
  incorrect: '✘ Why your answer is wrong',
  pending: '📝 Grading rubric / model answer'
};

export function buildSectionHeading(type, sectionNumber, list, attemptRules) {
  const cfg = TYPE_CONFIG[type];
  let heading = `Q${sectionNumber}. ${cfg.label} (${cfg.marks} mark${cfg.marks > 1 ? 's' : ''} each)`;
  const required = attemptRules?.[type];
  if (ATTEMPT_LIMITABLE_TYPES.includes(type) && required && required < list.length) {
    heading += ` — Attempt any ${required} of the following ${list.length}`;
  }
  return heading;
}

// Total marks a paper is actually worth. For Short/Long questions with an
// "attempt only N" rule, the paper is only worth N × marks, not the full
// generated pool × marks — like a board paper's "attempt any 3 of 5".
export function calcTotalMarks(test) {
  const groups = {};
  test.questions.forEach((q) => {
    groups[q.type] = groups[q.type] || [];
    groups[q.type].push(q);
  });
  let total = 0;
  Object.keys(groups).forEach((type) => {
    const list = groups[type];
    const cfg = TYPE_CONFIG[type];
    if (ATTEMPT_LIMITABLE_TYPES.includes(type)) {
      const required = Math.min(test.attemptRules?.[type] ?? list.length, list.length);
      total += required * cfg.marks;
    } else {
      total += list.length * cfg.marks;
    }
  });
  return total;
}

// Section metadata for the exported paper: label, instruction line (with the
// "(N×M=Total)" formula board papers use), and total marks in that section.
export function getSectionMeta(type, list, attemptRules) {
  const cfg = TYPE_CONFIG[type];
  if (ATTEMPT_LIMITABLE_TYPES.includes(type)) {
    const required = Math.min(attemptRules?.[type] ?? list.length, list.length);
    const totalMarks = required * cfg.marks;
    const instruction = list.length > required
      ? `Attempt any ${required} questions from the following. Each part carries equal marks. (${required}×${cfg.marks}=${totalMarks})`
      : `Attempt all questions from the following. Each part carries equal marks. (${list.length}×${cfg.marks}=${totalMarks})`;
    return { totalMarks, instruction };
  }
  const totalMarks = list.length * cfg.marks;
  const verb = type === 'MCQ'
    ? 'Choose the correct answer from the given options.'
    : type === 'TF'
      ? 'Encircle True or False for each statement.'
      : 'Fill in the blank for each statement.';
  const instruction = `${verb} (${cfg.marks}×${list.length}=${totalMarks})`;
  return { totalMarks, instruction };
}

// Grades a full submitted exam. Returns the auto-graded totals plus the
// manual-review total (Short/Long questions, capped at the "attempt only N"
// rule if one was set).
export function gradeFullExam(test, studentAnswers) {
  let autoEarned = 0;
  let autoTotal = 0;
  let manualTotal = 0;

  const groups = {};
  test.questions.forEach((q) => {
    groups[q.type] = groups[q.type] || [];
    groups[q.type].push(q);
  });

  Object.keys(groups).forEach((type) => {
    const list = groups[type];
    if (AUTO_GRADED_TYPES.includes(type)) {
      list.forEach((q) => {
        const result = gradeQuestion(q, studentAnswers[q.id]);
        autoTotal += result.possible;
        autoEarned += result.earned;
      });
    } else {
      const required = Math.min(test.attemptRules?.[type] ?? list.length, list.length);
      manualTotal += required * TYPE_CONFIG[type].marks;
    }
  });

  const score = autoTotal > 0 ? Math.round((autoEarned / autoTotal) * 100) : null;
  return { autoEarned, autoTotal, manualTotal, score };
}

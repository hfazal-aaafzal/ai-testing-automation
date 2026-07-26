import React, { useState, useEffect, useRef } from 'react';

const ACADEMIC_DATA = {
  "Class 4": ["English", "Mathematics", "General Science", "Social Studies"],
  "Class 5": ["English", "Mathematics", "General Science", "Social Studies"],
  "Class 6": ["English", "Mathematics", "General Science", "History"],
  "Class 7": ["English", "Mathematics", "General Science", "Geography"],
  "Class 8": ["English", "Mathematics", "General Science", "Computer Science"],
  "Class 9": ["English", "Mathematics", "Physics", "Chemistry", "Biology"],
  "Class 10": ["English", "Mathematics", "Physics", "Chemistry", "Biology"]
};

const SUBJECT_ICONS = {
  "English": "📖",
  "Mathematics": "➗",
  "General Science": "🔬",
  "Social Studies": "🌍",
  "History": "🏛️",
  "Geography": "🗺️",
  "Computer Science": "💻",
  "Physics": "⚛️",
  "Chemistry": "🧪",
  "Biology": "🧬"
};

// --- Question-type configuration -------------------------------------------
const TYPE_CONFIG = {
  FIB:    { order: 1, label: 'Fill in the Blanks', short: 'Fill in the Blank', marks: 1 },
  MCQ:    { order: 2, label: 'Multiple Choice Questions (MCQs)', short: 'MCQ', marks: 1 },
  TF:     { order: 3, label: 'True / False', short: 'True/False', marks: 1 },
  ShortQ: { order: 4, label: 'Short Questions', short: 'Short Question', marks: 2 },
  LongQ:  { order: 5, label: 'Long Questions', short: 'Long Question', marks: 5 }
};
const TYPE_KEYS = Object.keys(TYPE_CONFIG).sort((a, b) => TYPE_CONFIG[a].order - TYPE_CONFIG[b].order);
const AUTO_GRADED_TYPES = ['FIB', 'MCQ', 'TF'];

// --- Question bank -----------------------------------------------------
const CURRICULUM_BANK = {
  "English": {
    mcqs: [
      { q: "Identify the word containing an incorrect inflectional suffix.", o: ["Beautifully", "Runned", "Happiest", "Sings"], a: "B", j: "The past tense of 'run' is 'ran', not 'runned' — 'run' is an irregular verb." },
      { q: "Which subordinate conjunction properly resolves the causality of the sentence?", o: ["Although", "Because", "Therefore", "Whereas"], a: "B", j: "'Because' introduces a direct cause-and-effect relationship, which the sentence requires." },
      { q: "Select the sentence with a correct relative pronoun.", o: ["The book who I read", "The book which I read", "The book whose I read", "The book what I read"], a: "B", j: "'Which' is the correct relative pronoun for inanimate objects like a book." },
      { q: "Identify the abstract noun in the list.", o: ["Concrete", "Running", "Bravery", "Scientist"], a: "C", j: "'Bravery' names a quality that can't be touched or measured directly — that makes it abstract." },
      { q: "Which word is a synonym for 'brave'?", o: ["Timid", "Courageous", "Weary", "Distant"], a: "B", j: "'Courageous' means showing bravery, matching the meaning of 'brave'." },
      { q: "Choose the correctly punctuated sentence.", o: ["Its a nice day.", "It's a nice day.", "Its' a nice day.", "It is' a nice day."], a: "B", j: "The contraction of 'it is' requires an apostrophe before the 's': it's." }
    ],
    tfPool: [
      { q: "A dependent clause can stand alone as a complete sentence.", a: "False", j: "A dependent clause needs to attach to an independent clause to form a complete thought." },
      { q: "An oxymoron combines two contradictory terms.", a: "True", j: "That deliberate contradiction (e.g. 'deafening silence') is exactly what defines an oxymoron." },
      { q: "A metaphor states that one thing literally is another for effect.", a: "True", j: "Unlike a simile, a metaphor skips 'like' or 'as' and states the comparison directly." },
      { q: "Adverbs only ever modify nouns.", a: "False", j: "Adverbs modify verbs, adjectives, or other adverbs — nouns are modified by adjectives." }
    ],
    shortQs: [
      { q: "Explain the structural difference between a phrase and a clause.", j: "A clause has both a subject and a predicate (verb); a phrase is missing one of these and can't stand alone." },
      { q: "Define 'prefix' and its grammatical effect.", j: "A prefix is an affix attached to the front of a root word that changes or adds to its meaning (e.g. 'un-' + happy)." },
      { q: "What is the purpose of a topic sentence in a paragraph?", j: "It states the paragraph's main idea so the reader knows what the paragraph is about before reading the details." }
    ],
    fib: [
      { q: "A word that describes a noun is called an ____.", a: "adjective", j: "Adjectives are the part of speech that describe or modify nouns." },
      { q: "The past tense of 'go' is ____.", a: "went", j: "'Go' is irregular — its past tense form is 'went', not 'goed'." },
      { q: "A group of words with a subject and a verb is called a ____.", a: "clause", j: "That combination of subject + verb is the defining feature of a clause." },
      { q: "Words that sound the same but have different meanings are called ____.", a: "homophones", j: "Homophones share pronunciation (e.g. 'flower'/'flour') but differ in spelling and meaning." }
    ],
    longQs: [
      { q: "Discuss how the theme of courage is developed through the actions of the main character in the unit's core story.", j: "Strong answers cite specific incidents, dialogue, and turning points, and connect them clearly back to the theme." },
      { q: "Compare and contrast two characters from the unit in terms of motivation and growth.", j: "Expect a balanced comparison covering what drives each character and how they change by the story's end." }
    ]
  },
  "Mathematics": {
    mcqs: [
      { q: "Solve for x: 3x - 6 = 30.", o: ["x = 12", "x = 5", "x = 24", "x = 9"], a: "A", j: "Add 6 to both sides (3x = 36), then divide by 3: x = 12." },
      { q: "Sum of interior angles of a regular hexagon?", o: ["360°", "540°", "720°", "900°"], a: "C", j: "The formula (n-2)×180° with n=6 gives (6-2)×180° = 720°." },
      { q: "What is 15% of 200?", o: ["20", "30", "40", "15"], a: "B", j: "15% as a decimal is 0.15, and 0.15 × 200 = 30." },
      { q: "Which of these is a prime number?", o: ["49", "51", "53", "55"], a: "C", j: "53 has no divisors other than 1 and itself; 49, 51, and 55 all factor further." },
      { q: "What is the value of 7²?", o: ["14", "49", "42", "56"], a: "B", j: "7² means 7 × 7, which equals 49, not 7 × 2 = 14." },
      { q: "Simplify: 2/4 + 1/4.", o: ["3/8", "3/4", "1/2", "1"], a: "B", j: "With the same denominator, add the numerators: 2+1=3, giving 3/4." }
    ],
    tfPool: [
      { q: "The absolute value of a negative number is always positive.", a: "True", j: "Absolute value measures distance from zero, which is always non-negative — and never zero for a negative input." },
      { q: "An equilateral triangle can have a 90° interior angle.", a: "False", j: "All three angles in an equilateral triangle must equal exactly 60°, so 90° is impossible." },
      { q: "Zero is an even number.", a: "True", j: "A number is even if it's divisible by 2 with no remainder, and 0 ÷ 2 = 0 exactly." },
      { q: "A square is always a rectangle.", a: "True", j: "A square satisfies every property of a rectangle (four right angles) plus the extra condition of equal sides." }
    ],
    shortQs: [
      { q: "Define prime factorization.", j: "It is the process of breaking a composite number down into the prime numbers that multiply to give it." },
      { q: "What condition is required to compute a matrix's inverse?", j: "The matrix's determinant must be non-zero — a zero determinant means the inverse doesn't exist." },
      { q: "Explain the difference between mean and median.", j: "The mean is the arithmetic average of all values; the median is the middle value once the data is sorted." }
    ],
    fib: [
      { q: "The sum of the angles in a triangle is ____ degrees.", a: "180", j: "This is a fixed geometric property: every triangle's interior angles sum to 180°." },
      { q: "A number that can only be divided by 1 and itself is called a ____ number.", a: "prime", j: "That divisibility rule is exactly the definition of a prime number." },
      { q: "The result of multiplication is called the ____.", a: "product", j: "'Product' is the standard mathematical term for a multiplication result." },
      { q: "Parallel lines never ____.", a: "intersect", j: "By definition, parallel lines run in the same direction and never meet, or intersect." }
    ],
    longQs: [
      { q: "Derive and explain the formula for the area of a circle, showing each step clearly.", j: "Expect a link to circumference, a clear derivation, and arrival at the final formula A = πr²." },
      { q: "Solve a real-world word problem involving simple interest and show your full working.", j: "Look for correct use of I = PRT/100, clearly labeled steps, and a final numeric answer with units." }
    ]
  },
  "General Science": {
    mcqs: [
      { q: "Which organelle is primarily responsible for ATP synthesis?", o: ["Ribosome", "Nucleus", "Mitochondria", "Lysosome"], a: "C", j: "Mitochondria convert nutrients into usable ATP energy, earning them the nickname 'powerhouse of the cell'." },
      { q: "Which state change describes gas turning directly to solid?", o: ["Sublimation", "Deposition", "Evaporation", "Condensation"], a: "B", j: "Deposition is the gas-to-solid transition that skips the liquid phase entirely." },
      { q: "Which property governs the average kinetic speed of atoms?", o: ["Mass", "Volume", "Temperature", "Density"], a: "C", j: "Temperature is a direct measure of the average kinetic energy of particles." },
      { q: "Which gas do plants absorb for photosynthesis?", o: ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"], a: "C", j: "Plants take in carbon dioxide and use it, along with water and light, to produce glucose." }
    ],
    tfPool: [
      { q: "Light travels faster through water than through a vacuum.", a: "False", j: "Light reaches its absolute peak speed in a vacuum and slows down in denser media like water." },
      { q: "Sound waves require a physical medium to propagate.", a: "True", j: "Sound is a mechanical wave and needs particles (air, water, solids) to travel through — it can't cross a vacuum." },
      { q: "All metals are good conductors of electricity.", a: "True", j: "Metals have loosely bound free electrons that allow electric current to flow easily." },
      { q: "Photosynthesis occurs only at night.", a: "False", j: "Photosynthesis requires light energy, so it happens during the day, not at night." }
    ],
    shortQs: [
      { q: "Outline the key transformation that occurs during sublimation.", j: "A solid converts directly into vapor without ever becoming a liquid in between." },
      { q: "Briefly explain the ecological function of decomposers.", j: "Decomposers break down dead organic matter, releasing nutrients back into the soil for other organisms to use." },
      { q: "What is the function of red blood cells?", j: "They transport oxygen from the lungs to tissues throughout the body." }
    ],
    fib: [
      { q: "The powerhouse of the cell is the ____.", a: "mitochondria", j: "Mitochondria generate the ATP that powers the cell's activities." },
      { q: "Water boils at ____ degrees Celsius at sea level.", a: "100", j: "100°C is the standard boiling point of water at standard atmospheric pressure." },
      { q: "Plants make their own food through a process called ____.", a: "photosynthesis", j: "Photosynthesis converts light energy into stored chemical energy (glucose)." },
      { q: "The gas that makes up about 78% of Earth's atmosphere is ____.", a: "nitrogen", j: "Nitrogen is the most abundant gas in Earth's atmosphere, well ahead of oxygen." }
    ],
    longQs: [
      { q: "Describe the process of photosynthesis in detail, including the inputs, outputs, and where it occurs in the cell.", j: "Expect sunlight, water, and CO2 as inputs; glucose and oxygen as outputs; and chlorophyll/chloroplasts as the site." },
      { q: "Explain the water cycle and describe each of its major stages.", j: "Look for evaporation, condensation, precipitation, and collection, described in a clear logical sequence." }
    ]
  }
};

const toRoman = (num) => {
  const map = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv"];
  return map[(num - 1) % map.length] || num;
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Always returns exactly n items. If the pool is smaller than n, it cycles
// through fresh shuffles to fill the request and flags that repeats happened.
function pickN(pool, n) {
  if (!pool || pool.length === 0 || n <= 0) return { items: [], repeated: false };
  if (n <= pool.length) {
    return { items: shuffle(pool).slice(0, n), repeated: false };
  }
  let result = [];
  while (result.length < n) {
    result = result.concat(shuffle(pool));
  }
  return { items: result.slice(0, n), repeated: true };
}

function loadPersisted(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function savePersisted(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota / privacy-mode errors */
  }
}

function clampCount(value, min = 1, max = 50) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

// Renders an MCQ answer as "B. Runned" instead of a bare letter, so the
// review section reads naturally rather than showing raw option codes.
function describeMCQAnswer(q, code) {
  if (!code) return null;
  const idx = code.charCodeAt(0) - 65;
  const text = q.options?.[idx];
  return text ? `${code}. ${text}` : code;
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildTestPlainText(test) {
  let out = `${test.title}\n`;
  out += `Class: ${test.class}   Subject: ${test.subject}\n`;
  out += `Unit ${test.unitNo}: ${test.unitName}\n`;
  out += `Duration: ${test.duration} minutes\n`;
  out += `${'='.repeat(50)}\n\n`;

  TYPE_KEYS.forEach((type) => {
    const list = test.questions.filter((q) => q.type === type);
    if (list.length === 0) return;
    const cfg = TYPE_CONFIG[type];
    out += `${cfg.label} (${cfg.marks} mark${cfg.marks > 1 ? 's' : ''} each)\n`;
    out += `${'-'.repeat(40)}\n`;
    list.forEach((q, idx) => {
      out += `${idx + 1}. ${q.questionText}\n`;
      if (q.options) {
        q.options.forEach((opt, oIdx) => {
          out += `   ${String.fromCharCode(65 + oIdx)}. ${opt}\n`;
        });
      }
      out += `\n`;
    });
    out += `\n`;
  });

  return out;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('factory');
  const [selectedClass, setSelectedClass] = useState('Class 4');
  const [selectedSubject, setSelectedSubject] = useState('Mathematics');

  // Sidebar: true = full (icon + text), false = rail (icon only)
  const [sidebarExpanded, setSidebarExpanded] = useState(true);

  const [inputUnitNo, setInputUnitNo] = useState('1');
  const [inputUnitName, setInputUnitName] = useState('Introduction to Advanced Foundations');

  const [creationMode, setCreationMode] = useState('ai');
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [textContext, setTextContext] = useState('');
  const [timerCap, setTimerCap] = useState(15);
  const [isLoading, setIsLoading] = useState(false);

  const [enabledTypes, setEnabledTypes] = useState({ FIB: true, MCQ: true, TF: true, ShortQ: true, LongQ: true });
  const [questionDistribution, setQuestionDistribution] = useState({ FIB: 2, MCQ: 5, TF: 5, ShortQ: 2, LongQ: 1 });
  const [bankFallbackNotice, setBankFallbackNotice] = useState(null);
  const [repeatNotice, setRepeatNotice] = useState(null);

  const [activeTest, setActiveTest] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  const [scheduledTests, setScheduledTests] = useState(() => loadPersisted('examcore_scheduled', []));
  const [performanceHistory, setPerformanceHistory] = useState(() => loadPersisted('examcore_history', []));
  const [metricsSearch, setMetricsSearch] = useState('');

  const [isAttempting, setIsAttempting] = useState(false);
  const [currentAttemptTest, setCurrentAttemptTest] = useState(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [studentAnswers, setStudentAnswers] = useState({});
  const [studentMetadata, setStudentMetadata] = useState({ studentName: '', rollNumber: '' });
  const [isMetadataSubmitted, setIsMetadataSubmitted] = useState(false);
  const [lastCompletedReview, setLastCompletedReview] = useState(null);

  const idCounterRef = useRef(0);
  const nextId = (prefix) => `${prefix}_${Date.now()}_${idCounterRef.current++}`;
  const submittedRef = useRef(false);

  useEffect(() => savePersisted('examcore_scheduled', scheduledTests), [scheduledTests]);
  useEffect(() => savePersisted('examcore_history', performanceHistory), [performanceHistory]);

  useEffect(() => {
    if (!isAttempting) return;
    submittedRef.current = false;
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [isAttempting]);

  useEffect(() => {
    if (isAttempting && secondsRemaining === 0 && !submittedRef.current) {
      submittedRef.current = true;
      handleSubmitExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsRemaining, isAttempting]);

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

      setActiveTest({
        id: nextId('test'),
        title: `${selectedSubject} Academic Blueprint Examination`,
        unitNo: inputUnitNo.trim() || "1",
        unitName: inputUnitName.trim() || "General Syllabus Core",
        class: selectedClass,
        subject: selectedSubject,
        duration: timerCap,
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
    setSecondsRemaining((test.duration || 15) * 60);
    setStudentAnswers({});
    setStudentMetadata({ studentName: '', rollNumber: '' });
    setIsMetadataSubmitted(false);
    setIsAttempting(true);
  };

  const gradeQuestion = (q, answer) => {
    const possible = q.marks ?? TYPE_CONFIG[q.type]?.marks ?? 0;
    if (!AUTO_GRADED_TYPES.includes(q.type)) {
      return { status: 'pending', earned: 0, possible };
    }
    const given = String(answer ?? '').trim().toUpperCase();
    const correct = String(q.correctAnswer ?? '').trim().toUpperCase();
    const isCorrect = given.length > 0 && given === correct;
    return { status: isCorrect ? 'correct' : 'incorrect', earned: isCorrect ? possible : 0, possible };
  };

  const handleSubmitExam = () => {
    if (!currentAttemptTest) return;

    let autoEarned = 0;
    let autoTotal = 0;
    let manualTotal = 0;

    currentAttemptTest.questions.forEach((q) => {
      const result = gradeQuestion(q, studentAnswers[q.id]);
      if (result.status === 'pending') {
        manualTotal += result.possible;
      } else {
        autoTotal += result.possible;
        autoEarned += result.earned;
      }
    });

    const score = autoTotal > 0 ? Math.round((autoEarned / autoTotal) * 100) : null;

    const entry = {
      id: nextId('history'),
      title: currentAttemptTest.title,
      unitNo: currentAttemptTest.unitNo,
      unitName: currentAttemptTest.unitName,
      class: currentAttemptTest.class,
      subject: currentAttemptTest.subject,
      score,
      autoEarned,
      autoTotal,
      manualTotal,
      student: studentMetadata,
      date: new Date().toLocaleDateString(),
      questions: currentAttemptTest.questions,
      answersSubmitted: studentAnswers
    };

    setPerformanceHistory((prev) => [entry, ...prev]);
    setScheduledTests((prev) => prev.filter((t) => t.id !== currentAttemptTest.id));
    setLastCompletedReview(entry);
    setIsAttempting(false);
    setCurrentAttemptTest(null);
    setActiveTab('metrics');
  };

  const statusClasses = {
    correct: 'bg-emerald-950/50 border-emerald-600 text-emerald-300',
    incorrect: 'bg-red-950/50 border-red-600 text-red-300',
    pending: 'bg-amber-950/40 border-amber-700 text-amber-300'
  };
  const statusLabel = {
    correct: '✔ Correct',
    incorrect: '✘ Incorrect',
    pending: '📝 Pending Review'
  };
  const cardBorderClasses = {
    correct: 'border-emerald-700/60',
    incorrect: 'border-red-700/60',
    pending: 'border-slate-800'
  };
  // Explanation box styling — this is the "why" panel shown for every
  // question in review, with distinct framing for right vs wrong vs pending.
  const explanationBoxClasses = {
    correct: 'bg-emerald-950/30 border-emerald-800 text-emerald-200',
    incorrect: 'bg-red-950/30 border-red-800 text-red-200',
    pending: 'bg-amber-950/25 border-amber-800 text-amber-200'
  };
  const explanationHeading = {
    correct: '✔ Why this is correct',
    incorrect: '✘ Why your answer is wrong',
    pending: '📝 Grading rubric / model answer'
  };

  const renderSortedQuestionSections = (questionsList, interactiveCallback = null, staticAnswersMap = null, isReviewMode = false) => {
    const sectionNo = {};
    let counter = 0;
    TYPE_KEYS.forEach((t) => { counter += 1; sectionNo[t] = counter; });

    return (
      <div className="space-y-7">
        {TYPE_KEYS.map((type) => {
          const list = questionsList.filter((q) => q.type === type);
          if (list.length === 0) return null;
          const cfg = TYPE_CONFIG[type];

          return (
            <div key={type} className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-extrabold tracking-wide text-indigo-300 uppercase border-b border-slate-800 pb-2.5 flex items-center justify-between">
                <span>Q{sectionNo[type]}. {cfg.label}</span>
                <span className="text-[11px] font-semibold text-slate-400 normal-case tracking-normal">
                  {cfg.marks} mark{cfg.marks > 1 ? 's' : ''} each
                </span>
              </h3>

              <div className="space-y-4 pt-1">
                {list.map((q, idx) => {
                  const answer = staticAnswersMap ? staticAnswersMap[q.id] : studentAnswers[q.id];
                  const grading = isReviewMode ? gradeQuestion(q, answer) : null;

                  const answerDisplay = (() => {
                    if (answer === undefined || answer === null || answer === '') return null;
                    if (type === 'MCQ') return describeMCQAnswer(q, answer);
                    return answer;
                  })();

                  const correctAnswerDisplay = type === 'MCQ' ? describeMCQAnswer(q, q.correctAnswer) : q.correctAnswer;

                  return (
                    <div
                      key={q.id}
                      className={`p-4 bg-slate-950 border rounded-xl space-y-2.5 ${grading ? cardBorderClasses[grading.status] : 'border-slate-850'}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm text-slate-100 font-medium leading-relaxed">
                          <span className="text-indigo-400 font-mono font-bold mr-1.5">{toRoman(idx + 1)}.</span> {q.questionText}
                        </p>
                        <span className="flex-shrink-0 text-[11px] font-bold text-slate-400 bg-slate-900 border border-slate-800 rounded px-2 py-0.5">
                          {q.marks} mk{q.marks > 1 ? 's' : ''}
                        </span>
                      </div>

                      {/* MCQ */}
                      {type === 'MCQ' && (
                        interactiveCallback ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                            {q.options?.map((opt, oIdx) => {
                              const code = String.fromCharCode(65 + oIdx);
                              const active = studentAnswers[q.id] === code;
                              return (
                                <button key={oIdx} onClick={() => interactiveCallback(q.id, code)} className={`text-left p-2.5 rounded border text-sm cursor-pointer transition-all ${active ? 'bg-indigo-600 border-indigo-500 text-white font-bold' : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'}`}>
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

                      {/* TF */}
                      {type === 'TF' && interactiveCallback && (
                        <div className="flex gap-2 pt-1">
                          {["True", "False"].map((opt) => (
                            <button key={opt} onClick={() => interactiveCallback(q.id, opt)} className={`px-4 py-2 rounded border text-sm cursor-pointer transition-all ${studentAnswers[q.id] === opt ? 'bg-indigo-600 border-indigo-500 text-white font-bold' : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850'}`}>
                              {opt}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* FIB */}
                      {type === 'FIB' && interactiveCallback && (
                        <input
                          type="text"
                          placeholder="Type the missing word or phrase..."
                          value={studentAnswers[q.id] || ''}
                          onChange={(e) => interactiveCallback(q.id, e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded p-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                        />
                      )}

                      {/* ShortQ / LongQ */}
                      {(type === 'ShortQ' || type === 'LongQ') && interactiveCallback && (
                        <textarea
                          rows={type === 'LongQ' ? 6 : 3}
                          placeholder="Type your answer here..."
                          value={studentAnswers[q.id] || ''}
                          onChange={(e) => interactiveCallback(q.id, e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded p-2.5 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
                        />
                      )}

                      {/* Teacher-facing key / rationale on the paper preview (not the live exam, not review) */}
                      {!interactiveCallback && !isReviewMode && (
                        <div className="pt-1 flex flex-wrap gap-x-5 gap-y-1 text-xs font-mono text-slate-500">
                          <span className="text-emerald-400">Key: {correctAnswerDisplay}</span>
                          <span className="truncate max-w-md">Rationale: {q.justification}</span>
                        </div>
                      )}

                      {/* Review mode: marks badge + student's answer + always-visible "why" explanation */}
                      {isReviewMode && (
                        <div className="pt-1.5 space-y-2">
                          <span className={`inline-block text-xs font-bold px-2.5 py-1 rounded-md border ${statusClasses[grading.status]}`}>
                            {statusLabel[grading.status]} — {grading.earned}/{grading.possible} marks
                          </span>

                          <p className="text-xs text-slate-300">
                            <span className="font-bold text-slate-400">Your answer:</span>{' '}
                            {answerDisplay ? (
                              <span className="whitespace-pre-wrap">{answerDisplay}</span>
                            ) : (
                              <span className="italic text-slate-500">Not answered</span>
                            )}
                          </p>

                          {grading.status === 'incorrect' && (
                            <p className="text-xs text-slate-300">
                              <span className="font-bold text-slate-400">Correct answer:</span> {correctAnswerDisplay}
                            </p>
                          )}

                          {/* The "justify key" — always shown, framed differently by outcome */}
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
  };

  const mm = String(Math.floor(secondsRemaining / 60)).padStart(2, '0');
  const ss = String(secondsRemaining % 60).padStart(2, '0');
  const timeLow = secondsRemaining <= 60;
  const anyTypeEnabled = Object.values(enabledTypes).some(Boolean);
  const totalPossibleMarks = TYPE_KEYS.reduce((sum, t) => sum + (enabledTypes[t] ? clampCount(questionDistribution[t]) * TYPE_CONFIG[t].marks : 0), 0);

  // --- Metrics dashboard derived stats ---
  const filteredHistory = performanceHistory.filter((log) => {
    if (!metricsSearch.trim()) return true;
    const q = metricsSearch.trim().toLowerCase();
    return (
      log.student.studentName?.toLowerCase().includes(q) ||
      log.student.rollNumber?.toLowerCase().includes(q) ||
      log.subject?.toLowerCase().includes(q)
    );
  });
  const totalAttempts = performanceHistory.length;
  const avgScore = (() => {
    const scored = performanceHistory.filter((l) => l.autoTotal > 0);
    if (scored.length === 0) return null;
    return Math.round(scored.reduce((s, l) => s + l.score, 0) / scored.length);
  })();
  const pendingReviewCount = performanceHistory.filter((l) => l.manualTotal > 0).length;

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
            <div className="max-w-3xl mx-auto space-y-4">
              {!isMetadataSubmitted ? (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 max-w-md mx-auto space-y-4 shadow-xl">
                  <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider">Authentication Check</h3>
                  <div className="space-y-3 text-sm">
                    <div>
                      <label className="block text-slate-300 mb-1 font-medium">Student Full Name</label>
                      <input type="text" placeholder="Fazal Hussain" value={studentMetadata.studentName} onChange={(e) => setStudentMetadata({ ...studentMetadata, studentName: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div>
                      <label className="block text-slate-300 mb-1 font-medium">Roll Reference ID</label>
                      <input type="text" placeholder="HEC-HAT-2026" value={studentMetadata.rollNumber} onChange={(e) => setStudentMetadata({ ...studentMetadata, rollNumber: e.target.value })} className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 text-slate-100 focus:outline-none focus:border-indigo-500" />
                    </div>
                  </div>
                  <button disabled={!studentMetadata.studentName || !studentMetadata.rollNumber} onClick={() => setIsMetadataSubmitted(true)} className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm rounded-lg cursor-pointer transition-all">
                    Authenticate Session
                  </button>
                </div>
              ) : (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-800 pb-3 text-sm">
                    <div>
                      <div className="text-indigo-300 font-mono font-black uppercase text-xs">
                        Unit/Chapter {currentAttemptTest.unitNo}: {currentAttemptTest.unitName}
                      </div>
                      <h2 className="text-base font-bold text-slate-100 mt-0.5">{currentAttemptTest.title}</h2>
                    </div>
                    <div className={`px-3 py-1.5 rounded border font-mono font-bold flex-shrink-0 ${timeLow ? 'bg-red-950/60 text-red-300 border-red-700 animate-pulse' : 'bg-red-950/40 text-red-400 border-red-900'}`}>
                      ⏱️ {mm}:{ss}
                    </div>
                  </div>

                  {renderSortedQuestionSections(currentAttemptTest.questions, (qId, val) => setStudentAnswers({ ...studentAnswers, [qId]: val }))}

                  <button onClick={handleSubmitExam} className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-lg cursor-pointer transition-all">
                    Finalize & Submit Evaluation Paper
                  </button>
                </div>
              )}
            </div>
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
                  </div>
                </div>

                {renderSortedQuestionSections(lastCompletedReview.questions, null, lastCompletedReview.answersSubmitted, true)}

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
                      <span className="text-xs bg-indigo-500/10 text-indigo-300 font-bold px-2 py-0.5 rounded border border-indigo-900/40 uppercase tracking-widest">{activeTest.class} — {activeTest.subject}</span>
                      <div className="text-slate-300 font-mono text-xs mt-1 font-extrabold">📍 Unit {activeTest.unitNo}: {activeTest.unitName}</div>
                      <h3 className="text-base font-black text-slate-100 mt-0.5">{activeTest.title}</h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                      <button onClick={() => downloadTextFile(`${activeTest.title.replace(/\s+/g, '_')}.txt`, buildTestPlainText(activeTest))} className="px-3 py-2 text-sm font-bold rounded-lg border bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800 transition-all cursor-pointer">
                        ⬇️ Export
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
                          <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-300 border border-indigo-900/40 text-xs font-bold uppercase rounded tracking-wide">{test.class} — {test.subject}</span>
                          <button onClick={() => handleDeleteFromSchedule(test.id)} className="text-red-300 hover:text-red-200 text-xs font-bold px-2 py-0.5 bg-red-950/20 border border-red-900/40 rounded cursor-pointer">
                            Delete
                          </button>
                        </div>
                        <div className="text-slate-400 font-mono text-xs mt-2 font-semibold">📍 Unit {test.unitNo}: {test.unitName}</div>
                        <h4 className="text-sm font-bold text-slate-100 mt-0.5 truncate">{test.title}</h4>
                        <p className="text-xs text-slate-400 mt-1">{test.questions?.length || 0} testing nodes • Runtime Limit: {test.duration} minutes</p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => downloadTextFile(`${test.title.replace(/\s+/g, '_')}.txt`, buildTestPlainText(test))} className="px-3 py-2 bg-slate-900 border border-slate-800 text-slate-200 hover:bg-slate-800 font-bold text-sm rounded-lg cursor-pointer transition-all">
                          ⬇️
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

              {/* Stats dashboard cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Total Attempts</p>
                  <p className="text-2xl font-black text-slate-100 mt-1">{totalAttempts}</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Average Auto-Graded Score</p>
                  <p className="text-2xl font-black text-emerald-300 mt-1">{avgScore !== null ? `${avgScore}%` : '—'}</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">Pending Manual Reviews</p>
                  <p className="text-2xl font-black text-amber-300 mt-1">{pendingReviewCount}</p>
                </div>
              </div>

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
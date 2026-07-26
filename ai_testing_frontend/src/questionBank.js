// Static curriculum data + pure helper functions for generating question
// papers. No React here — this file has zero UI concerns so it's easy to
// unit-test and easy to find things in.

export const ACADEMIC_DATA = {
  "Class 4": ["English", "Mathematics", "General Science", "Social Studies"],
  "Class 5": ["English", "Mathematics", "General Science", "Social Studies"],
  "Class 6": ["English", "Mathematics", "General Science", "History"],
  "Class 7": ["English", "Mathematics", "General Science", "Geography"],
  "Class 8": ["English", "Mathematics", "General Science", "Computer Science"],
  "Class 9": ["English", "Mathematics", "Physics", "Chemistry", "Biology"],
  "Class 10": ["English", "Mathematics", "Physics", "Chemistry", "Biology"]
};

export const SUBJECT_ICONS = {
  "English": "📖", "Mathematics": "➗", "General Science": "🔬", "Social Studies": "🌍",
  "History": "🏛️", "Geography": "🗺️", "Computer Science": "💻",
  "Physics": "⚛️", "Chemistry": "🧪", "Biology": "🧬"
};

export const EXAM_TYPES = [
  { id: 'test', label: 'Test', defaultRequireProctoring: false },
  { id: 'mid_term', label: 'Mid Term Exam', defaultRequireProctoring: true },
  { id: 'final_term', label: 'Final Term Exam', defaultRequireProctoring: true }
];

export const TYPE_CONFIG = {
  FIB:    { order: 1, label: 'Fill in the Blanks', short: 'Fill in the Blank', marks: 1 },
  MCQ:    { order: 2, label: 'Multiple Choice Questions (MCQs)', short: 'MCQ', marks: 1 },
  TF:     { order: 3, label: 'True / False', short: 'True/False', marks: 1 },
  ShortQ: { order: 4, label: 'Short Questions', short: 'Short Question', marks: 2 },
  LongQ:  { order: 5, label: 'Long Questions', short: 'Long Question', marks: 5 }
};
export const TYPE_KEYS = Object.keys(TYPE_CONFIG).sort((a, b) => TYPE_CONFIG[a].order - TYPE_CONFIG[b].order);
export const AUTO_GRADED_TYPES = ['FIB', 'MCQ', 'TF'];
// Only these two types support the board-paper "attempt N of M" pattern.
export const ATTEMPT_LIMITABLE_TYPES = ['ShortQ', 'LongQ'];

export const CURRICULUM_BANK = {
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
      { q: "What is the purpose of a topic sentence in a paragraph?", j: "It states the paragraph's main idea so the reader knows what the paragraph is about before reading the details." },
      { q: "Why is punctuation important in written English?", j: "It clarifies meaning, indicates pauses, and separates ideas so a sentence reads the way it's intended." }
    ],
    fib: [
      { q: "A word that describes a noun is called an ____.", a: "adjective", j: "Adjectives are the part of speech that describe or modify nouns." },
      { q: "The past tense of 'go' is ____.", a: "went", j: "'Go' is irregular — its past tense form is 'went', not 'goed'." },
      { q: "A group of words with a subject and a verb is called a ____.", a: "clause", j: "That combination of subject + verb is the defining feature of a clause." },
      { q: "Words that sound the same but have different meanings are called ____.", a: "homophones", j: "Homophones share pronunciation (e.g. 'flower'/'flour') but differ in spelling and meaning." }
    ],
    longQs: [
      { q: "Discuss how the theme of courage is developed through the actions of the main character in the unit's core story.", j: "Strong answers cite specific incidents, dialogue, and turning points, and connect them clearly back to the theme." },
      { q: "Compare and contrast two characters from the unit in terms of motivation and growth.", j: "Expect a balanced comparison covering what drives each character and how they change by the story's end." },
      { q: "Write a detailed summary of the unit's main story, highlighting the central conflict and its resolution.", j: "Look for a clear beginning-middle-end structure and correct identification of the main conflict." }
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
      { q: "Explain the difference between mean and median.", j: "The mean is the arithmetic average of all values; the median is the middle value once the data is sorted." },
      { q: "Explain why division by zero is undefined.", j: "There is no number that, multiplied by zero, gives a non-zero result, so no consistent answer exists." }
    ],
    fib: [
      { q: "The sum of the angles in a triangle is ____ degrees.", a: "180", j: "This is a fixed geometric property: every triangle's interior angles sum to 180°." },
      { q: "A number that can only be divided by 1 and itself is called a ____ number.", a: "prime", j: "That divisibility rule is exactly the definition of a prime number." },
      { q: "The result of multiplication is called the ____.", a: "product", j: "'Product' is the standard mathematical term for a multiplication result." },
      { q: "Parallel lines never ____.", a: "intersect", j: "By definition, parallel lines run in the same direction and never meet, or intersect." }
    ],
    longQs: [
      { q: "Derive and explain the formula for the area of a circle, showing each step clearly.", j: "Expect a link to circumference, a clear derivation, and arrival at the final formula A = πr²." },
      { q: "Solve a real-world word problem involving simple interest and show your full working.", j: "Look for correct use of I = PRT/100, clearly labeled steps, and a final numeric answer with units." },
      { q: "Explain, with examples, the difference between a rational and an irrational number.", j: "Expect the fraction-based definition of rational numbers and at least one correct irrational example like π or √2." }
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
      { q: "What is the function of red blood cells?", j: "They transport oxygen from the lungs to tissues throughout the body." },
      { q: "Why do we see lightning before we hear thunder?", j: "Light travels far faster than sound, so it reaches our eyes almost instantly while the sound takes longer." }
    ],
    fib: [
      { q: "The powerhouse of the cell is the ____.", a: "mitochondria", j: "Mitochondria generate the ATP that powers the cell's activities." },
      { q: "Water boils at ____ degrees Celsius at sea level.", a: "100", j: "100°C is the standard boiling point of water at standard atmospheric pressure." },
      { q: "Plants make their own food through a process called ____.", a: "photosynthesis", j: "Photosynthesis converts light energy into stored chemical energy (glucose)." },
      { q: "The gas that makes up about 78% of Earth's atmosphere is ____.", a: "nitrogen", j: "Nitrogen is the most abundant gas in Earth's atmosphere, well ahead of oxygen." }
    ],
    longQs: [
      { q: "Describe the process of photosynthesis in detail, including the inputs, outputs, and where it occurs in the cell.", j: "Expect sunlight, water, and CO2 as inputs; glucose and oxygen as outputs; and chlorophyll/chloroplasts as the site." },
      { q: "Explain the water cycle and describe each of its major stages.", j: "Look for evaporation, condensation, precipitation, and collection, described in a clear logical sequence." },
      { q: "Describe the structure and function of the human digestive system.", j: "Expect the major organs in order (mouth, esophagus, stomach, intestines) and their individual roles." }
    ]
  }
};

// A correct, general-purpose roman numeral converter — handles any positive
// integer (an earlier version only had entries up to 15 and wrapped around).
export function toRoman(num) {
  if (!Number.isFinite(num) || num <= 0) return String(num);
  const table = [
    [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'],
    [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
    [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
  ];
  let n = num;
  let out = '';
  for (const [value, symbol] of table) {
    while (n >= value) {
      out += symbol;
      n -= value;
    }
  }
  return out;
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Always returns exactly n items. If the pool is smaller than n, it cycles
// through fresh shuffles to fill the request and flags that repeats happened.
export function pickN(pool, n) {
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

export function clampCount(value, min = 1, max = 50) {
  const n = parseInt(value, 10);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

// Renders an MCQ answer as "B. Runned" instead of a bare letter.
export function describeMCQAnswer(q, code) {
  if (!code) return null;
  const idx = code.charCodeAt(0) - 65;
  const text = q.options?.[idx];
  return text ? `${code}. ${text}` : code;
}

// Only the question types that actually have generated questions get a
// section number, and that numbering is sequential regardless of which
// types were skipped.
export function getActiveTypesInOrder(questionsList) {
  return TYPE_KEYS.filter((type) => questionsList.some((q) => q.type === type));
}

// "Class 10" -> "10th", "Class 4" -> "4th" — used in the exported paper header.
export function classOrdinalLabel(className) {
  const num = parseInt(String(className).replace(/[^0-9]/g, ''), 10);
  if (Number.isNaN(num)) return className;
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const v = num % 100;
  const suffix = suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0];
  return `${num}${suffix}`;
}

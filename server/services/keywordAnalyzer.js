// Keyword-based weakness detection. Used when AI is off, and for interviews
// that haven't been analyzed by AI.
//
// The old matcher did plain substring search, so "reacted" counted as React
// and "resumed" as Resume, and positive sentences produced weaknesses. This
// version:
//  - matches whole words only (and "non-technical" doesn't match "technical")
//  - works clause by clause, skipping clauses that say something went well
//  - ignores negated feelings ("I wasn't nervous")
//  - gives each phrase to one category (no double counting)
//  - only counts the generic "Preparation" when nothing more specific matched

const CATEGORY_PATTERNS = {
  'Company Research': [
    'company research',
    'research(?:ed|ing)? (?:about )?the company',
    '(?:know|knew|knowledge) (?:about|of) (?:our|the|their) company',
    'about (?:our|the) company',
    'company[- ]specific',
    'company culture',
    'company background',
    'company overview',
    'what the company does',
    'about us',
  ],
  'Role Knowledge': [
    'role knowledge',
    'role[- ]specific',
    'role[- ]based',
    'about the role',
    'job description',
    'jd',
    'responsibilit(?:y|ies)',
    'what (?:does|do) an? \\w+(?: \\w+)? do',
    'role fundamentals',
    'fundamentals of the role',
    'business analyst fundamentals',
  ],
  'Technical Knowledge': [
    'technical',
    'dsa',
    'data structures?',
    'algorithms?',
    'dbms',
    'sql',
    'react(?:\\.?js)?',
    'python',
    'java',
    'javascript',
    'typescript',
    'node(?:\\.?js)?',
    'coding',
    'system design',
    'programming',
    'oops?',
    'operating systems?',
    'computer networks?',
    'apis?',
  ],
  Communication: [
    'communication',
    'communicat(?:e|ing)',
    'articulat(?:e|ed|ing)',
    'spoken english',
    'english',
    'fluency',
    'fluent(?:ly)?',
    'rambl(?:e|ed|ing)',
    'stammer(?:ed|ing)?',
    'grammar',
  ],
  'Answer Framing': [
    'answer framing',
    'fram(?:e|ed|ing) (?:my |the |an )?answers?',
    'structur(?:e|ed|ing) (?:my |the )?answers?',
    'organi[sz](?:e|ing) my thoughts',
    'specificity of (?:my )?answers',
    'more specific',
    'star method',
  ],
  'HR Questions': [
    'hr questions?',
    'hr round',
    'hr preparation',
    'behaviou?ral questions?',
    'tell me about yourself',
    'introduc(?:e|ing) myself',
    '(?:my )?introduction',
    'why this company',
    'why this role',
    'why should we hire',
    'salary expectations?',
    'strengths and weaknesses',
    'career goals?',
    '(?:1|one|5|five)[- ]year goals?',
    'where do you see yourself',
  ],
  'Project Explanation': [
    'project explanation',
    'explain(?:ing)? (?:my |the )?projects?',
    'project experience',
    'freelance experience',
    'client communication',
    'my projects?',
  ],
  'Resume Questions': ['resume', 'résumé', 'cv'],
  Confidence: [
    'confidence',
    'not confident',
    'under-?confident',
    'nervous(?:ness)?',
    'anxious',
    'anxiety',
    'under pressure',
    'stress(?:ed)?',
    'panick?(?:ed)?',
    'hesitat(?:e|ed|ing|ion)',
  ],
  // Generic: only counted when nothing more specific matched in the clause.
  Preparation: [
    'preparation',
    'prepared',
    'prepare',
    'unprepared',
    'last[- ]minute',
    'research',
  ],
};

const GENERIC_CATEGORIES = new Set(['Preparation']);

// Feelings where "not"/"wasn't" in front means the opposite of a weakness.
const NEGATABLE = /^(?:nervous|anxious|stress|panic|hesitat)/i;
const NEGATION_BEFORE = /\b(?:not|never|wasn'?t|weren'?t|didn'?t (?:feel|get)|without (?:being|feeling))\s+(?:\w+\s+){0,2}$/i;

// A clause saying something went fine isn't describing a weakness.
const POSITIVE_CLAUSE =
  /\b(?:went (?:really |very |quite )?(?:well|fine|smoothly)|(?:was|were|felt) (?:very |quite |pretty )?(?:fine|good|great|strong|solid|confident|comfortable)|no (?:major )?(?:issues?|problems?|trouble|difficult(?:y|ies))|not (?:an? )?(?:issue|problem)|held up|handled (?:it |them |that )?well|did (?:really |very )?well|nothing major|cleared (?:the|this|that)|comfortable (?:with|answering))\b/i;

const CLAUSE_SPLIT = /[.!?;\n]+|,?\s+\bbut\b\s+|,?\s+\bhowever\b,?\s+|,?\s+\balthough\b\s+/i;

function compile(pattern) {
  // Not preceded by a letter, digit or hyphen (so "non-technical" and
  // "nosql" don't match), and not followed by a letter or digit.
  return new RegExp(`(?<![\\p{L}\\p{N}-])(?:${pattern})(?![\\p{L}\\p{N}])`, 'giu');
}

const COMPILED = Object.entries(CATEGORY_PATTERNS).map(([category, patterns]) => ({
  category,
  generic: GENERIC_CATEGORIES.has(category),
  regexes: patterns.map((p) => ({ source: p, regex: compile(p) })),
}));

export const KEYWORD_CATEGORIES = Object.keys(CATEGORY_PATTERNS);

function splitClauses(text) {
  return text
    .split(CLAUSE_SPLIT)
    .map((c) => c.trim())
    .filter((c) => c.length > 2);
}

function matchClause(clause) {
  const candidates = [];
  for (const { category, generic, regexes } of COMPILED) {
    for (const { regex } of regexes) {
      regex.lastIndex = 0;
      for (const match of clause.matchAll(regex)) {
        if (NEGATABLE.test(match[0]) && NEGATION_BEFORE.test(clause.slice(0, match.index))) continue;
        candidates.push({ category, generic, start: match.index, end: match.index + match[0].length });
      }
    }
  }

  // Each stretch of text belongs to its longest match, so "client
  // communication" is Project Explanation, not also Communication.
  candidates.sort((a, b) => b.end - b.start - (a.end - a.start));
  const claimed = [];
  const categories = new Map();
  for (const c of candidates) {
    if (claimed.some((s) => c.start < s.end && s.start < c.end)) continue;
    claimed.push(c);
    categories.set(c.category, c.generic);
  }

  const specific = [...categories].filter(([, generic]) => !generic).map(([category]) => category);
  return specific.length ? specific : [...categories.keys()];
}

/**
 * Finds weakness categories mentioned in free text.
 * @returns {Map<string, string>} category -> evidence (the clause it came from)
 */
export function detectWeaknesses(text) {
  const results = new Map();
  if (!text?.trim()) return results;

  for (const clause of splitClauses(text)) {
    if (POSITIVE_CLAUSE.test(clause)) continue;
    for (const category of matchClause(clause)) {
      if (!results.has(category)) results.set(category, clause.slice(0, 200));
    }
  }
  return results;
}

/** Fields of a reflection that describe problems (not what went well). */
export const WEAKNESS_FIELDS = ['wentWrong', 'questionsICouldntAnswer', 'whatToImprove', 'topicsToPrepare'];

/** Weaknesses for one interview from its reflection text: [{ category, evidence }]. */
export function detectInterviewWeaknesses(interview) {
  const merged = new Map();
  for (const field of WEAKNESS_FIELDS) {
    for (const [category, evidence] of detectWeaknesses(interview[field])) {
      if (!merged.has(category)) merged.set(category, evidence);
    }
  }
  return [...merged].map(([category, evidence]) => ({ category, evidence }));
}

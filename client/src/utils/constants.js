export {
  APPLICATION_STATUSES,
  CHECKLIST_ITEMS,
  INTERVIEW_STATUSES,
  LIMITS,
  QUESTION_SOURCES,
  RESULT_OPTIONS,
  REVIEW_GRADES,
  ROUND_OPTIONS,
  WEAKNESS_CATEGORIES,
} from '@shared/constants.js';

const NEUTRAL = 'bg-zinc-50 text-zinc-700 border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-700';
const AMBER = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900';
const GREEN = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900';
const RED = 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900';
const SKY = 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-400 dark:border-sky-900';
const VIOLET = 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-900';

export const BADGE_STYLES = {
  // Interview results
  Pending: AMBER,
  Selected: GREEN,
  Rejected: RED,
  'Cleared Round': SKY,
  // Interview / application states
  Upcoming: VIOLET,
  'Needs reflection': AMBER,
  'In progress': SKY,
  Offer: GREEN,
  neutral: NEUTRAL,
};

export const SOURCE_LABELS = {
  unanswered: "Couldn't answer",
  'ai-prep': 'Prep (from JD)',
  manual: 'Added by me',
};

export const REFLECTION_SECTIONS = [
  { key: 'wentWell', label: 'What went well', placeholder: 'What did you answer confidently? What part of the interview felt strong?' },
  { key: 'wentWrong', label: 'What went wrong', placeholder: 'Where did you struggle or make mistakes?' },
  {
    key: 'questionsICouldntAnswer',
    label: "Questions I couldn't answer",
    placeholder: "One question per line. They're added to your question bank for practice.",
  },
  { key: 'keyLearning', label: 'Key learning', placeholder: 'What did this interview teach you?' },
  { key: 'whatToImprove', label: 'What should I improve?', placeholder: 'What should you do differently next time?' },
  { key: 'topicsToPrepare', label: 'Topics to prepare', placeholder: 'Example: React hooks, company research, BA fundamentals...' },
  { key: 'additionalNotes', label: 'Additional notes', placeholder: '', rows: 3 },
];

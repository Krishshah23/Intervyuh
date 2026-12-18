export const ROUND_OPTIONS = ['Aptitude', 'Technical', 'HR', 'Technical + HR', 'GD', 'Final', 'Other'];
export const RESULT_OPTIONS = ['Pending', 'Selected', 'Rejected', 'Cleared Round'];

// A "Scheduled" interview hasn't happened yet: it has no rating or reflection.
// Logging how it went turns it into a "Completed" interview.
export const INTERVIEW_STATUSES = ['Scheduled', 'Completed'];

export const REFLECTION_FIELDS = [
  'wentWell',
  'wentWrong',
  'questionsICouldntAnswer',
  'keyLearning',
  'whatToImprove',
  'topicsToPrepare',
  'additionalNotes',
];

export const LIMITS = {
  name: 100,
  company: 150,
  role: 150,
  reflection: 3000,
  jobDescription: 20000,
  questionText: 500,
  answer: 5000,
  topic: 100,
  search: 100,
  passwordMin: 8,
  // bcrypt only looks at the first 72 bytes of a password.
  passwordMaxBytes: 72,
  pageSizeDefault: 20,
  pageSizeMax: 100,
};

export const SORT_OPTIONS = ['newest', 'oldest', 'highest', 'lowest', 'soonest'];

export const WEAKNESS_CATEGORIES = [
  'Company Research',
  'Role Knowledge',
  'Technical Knowledge',
  'Communication',
  'Answer Framing',
  'HR Questions',
  'Project Explanation',
  'Resume Questions',
  'Confidence',
  'Preparation',
  'Other',
];

export const CHECKLIST_ITEMS = [
  'Read the JD',
  'Research the company',
  'Understand the role',
  'Revise required skills',
  'Revise my projects',
  'Prepare "Tell me about yourself"',
  'Prepare "Why this company?"',
  'Prepare "Why this role?"',
  'Review previous mistakes',
  'Do a quick mock interview',
];

export const QUESTION_SOURCES = ['unanswered', 'ai-prep', 'manual'];
export const REVIEW_GRADES = ['again', 'hard', 'good', 'easy'];

export const APPLICATION_STATUSES = ['Upcoming', 'In progress', 'Offer', 'Rejected'];

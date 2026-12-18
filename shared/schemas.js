// Validation rules shared by the client (form errors) and the server (request
// validation), so the two can never disagree.
//
// This folder has no node_modules of its own, so it doesn't import zod.
// Each side passes in its own zod instance: createSchemas(z).

import {
  CHECKLIST_ITEMS,
  INTERVIEW_STATUSES,
  LIMITS,
  QUESTION_SOURCES,
  REFLECTION_FIELDS,
  RESULT_OPTIONS,
  REVIEW_GRADES,
  ROUND_OPTIONS,
  SORT_OPTIONS,
} from './constants.js';

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const OBJECT_ID_RE = /^[a-f\d]{24}$/i;

// A completed interview may be dated up to this far ahead of "now", so users
// in timezones ahead of UTC can still log an interview that happened today.
const FUTURE_SLACK_MS = 36 * 60 * 60 * 1000;

/**
 * Interview dates are calendar days, not instants. "2026-09-03" is stored as
 * 2026-09-03T00:00:00Z and must always be read back in UTC, so every timezone
 * sees the same day.
 */
export function parseCalendarDate(value) {
  if (value instanceof Date) return value;
  if (typeof value !== 'string') return new Date(NaN);
  const trimmed = value.trim();
  if (DATE_ONLY_RE.test(trimmed)) return new Date(`${trimmed}T00:00:00.000Z`);
  return new Date(trimmed);
}

function utf8Length(str) {
  return new TextEncoder().encode(str).length;
}

export function createSchemas(z) {
  const requiredText = (max, message, tooLong) =>
    z.string({ error: message }).trim().min(1, message).max(max, tooLong);

  const optionalText = (max, tooLong) =>
    z.string({ error: 'Please enter text.' }).trim().max(max, tooLong);

  // Query-string values arrive as '' when a filter is cleared.
  const emptyToUndefined = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema);

  const objectId = z.string({ error: 'Invalid id.' }).regex(OBJECT_ID_RE, 'Invalid id.');

  const email = z
    .string({ error: 'Please enter a valid email address.' })
    .trim()
    .toLowerCase()
    .max(254, 'That email address is too long.')
    .pipe(z.email('Please enter a valid email address.'));

  const currentPassword = z
    .string({ error: 'Please enter your password.' })
    .min(1, 'Please enter your password.')
    .max(200, 'That password is too long.');

  const newPassword = z
    .string({ error: 'Please enter a password.' })
    .min(LIMITS.passwordMin, `Password must be at least ${LIMITS.passwordMin} characters.`)
    .refine((pw) => utf8Length(pw) <= LIMITS.passwordMaxBytes, 'Password is too long (72 bytes max).');

  const passwordsMatch = (field) => (data) =>
    data.confirmPassword === undefined || data[field] === data.confirmPassword;
  const mismatch = { error: 'Passwords do not match.', path: ['confirmPassword'] };

  // ---- Auth & account ----

  const register = z
    .object({
      name: requiredText(LIMITS.name, 'Please enter your name.', 'Name is too long.'),
      email,
      password: newPassword,
      confirmPassword: z.string().optional(),
    })
    .refine(passwordsMatch('password'), mismatch);

  const login = z.object({ email, password: currentPassword });

  const updateProfile = z.object({
    name: requiredText(LIMITS.name, 'Please enter your name.', 'Name is too long.'),
  });

  const changePassword = z
    .object({
      currentPassword,
      newPassword,
      confirmPassword: z.string().optional(),
    })
    .refine(passwordsMatch('newPassword'), mismatch);

  const forgotPassword = z.object({ email });

  const resetPassword = z
    .object({
      token: z.string({ error: 'This reset link is invalid.' }).min(20, 'This reset link is invalid.').max(200, 'This reset link is invalid.'),
      password: newPassword,
      confirmPassword: z.string().optional(),
    })
    .refine(passwordsMatch('password'), mismatch);

  const deleteAccount = z.object({ password: currentPassword });

  // ---- Interviews ----

  const calendarDate = z
    .string({ error: 'Please select a date.' })
    .trim()
    .min(1, 'Please select a date.')
    .transform(parseCalendarDate)
    .refine((d) => !Number.isNaN(d.getTime()), 'Please enter a valid date.')
    .refine((d) => d.getUTCFullYear() >= 1990 && d.getUTCFullYear() <= 2100, 'Please enter a realistic date.');

  const ratingMessage = 'Rating must be between 1 and 10.';
  const rating = z
    .number({ error: 'Please give an overall rating.' })
    .min(1, ratingMessage)
    .max(10, ratingMessage)
    .multipleOf(0.5, 'Rating must be a whole or half number.');

  const reflectionShape = Object.fromEntries(
    REFLECTION_FIELDS.map((field) => [
      field,
      optionalText(LIMITS.reflection, `This field is too long (${LIMITS.reflection} characters max).`).optional(),
    ])
  );

  const interviewFields = z.object({
    company: requiredText(LIMITS.company, 'Please enter the company name.', 'Company name is too long.'),
    role: requiredText(LIMITS.role, 'Please enter the role.', 'Role is too long.'),
    date: calendarDate,
    round: z.enum(ROUND_OPTIONS, { error: 'Please select the interview round.' }),
    result: z.enum(RESULT_OPTIONS, { error: 'Please select a valid result.' }).optional(),
    status: z.enum(INTERVIEW_STATUSES, { error: 'Please choose whether this interview is upcoming or done.' }).optional(),
    rating: rating.nullable().optional(),
    ...reflectionShape,
  });

  /**
   * Full interview validation, including the rules that span fields. The
   * server also runs it on (existing record + update) for edits, so a partial
   * update can't leave a record in an invalid state.
   */
  const interview = interviewFields.superRefine((data, ctx) => {
    const status = data.status ?? 'Completed';
    if (status !== 'Completed') return;

    if (data.rating === undefined || data.rating === null) {
      ctx.addIssue({ code: 'custom', path: ['rating'], message: 'Please give an overall rating.' });
    }
    if (data.date instanceof Date && data.date.getTime() > Date.now() + FUTURE_SLACK_MS) {
      ctx.addIssue({
        code: 'custom',
        path: ['date'],
        message: 'That date is in the future. Save it as an upcoming interview instead.',
      });
    }
  });

  const interviewQuery = z.object({
    page: emptyToUndefined(z.coerce.number().int().min(1).max(100000).default(1)),
    limit: emptyToUndefined(z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(LIMITS.pageSizeDefault)),
    search: emptyToUndefined(z.string().trim().max(LIMITS.search).optional()),
    result: emptyToUndefined(z.enum(RESULT_OPTIONS).optional()),
    round: emptyToUndefined(z.enum(ROUND_OPTIONS).optional()),
    status: emptyToUndefined(z.enum(INTERVIEW_STATUSES).optional()),
    applicationId: emptyToUndefined(objectId.optional()),
    sort: emptyToUndefined(z.enum(SORT_OPTIONS).default('newest')),
  });

  const checklistUpdate = z.object({
    item: z.enum(CHECKLIST_ITEMS, { error: 'Unknown checklist item.' }),
    done: z.boolean({ error: 'done must be true or false.' }),
  });

  // ---- Applications ----

  const applicationUpdate = z.object({
    jobDescription: optionalText(
      LIMITS.jobDescription,
      `The job description is too long (${LIMITS.jobDescription.toLocaleString('en-US')} characters max).`
    ),
  });

  // ---- Question bank ----

  const questionText = requiredText(LIMITS.questionText, 'Please enter the question.', 'That question is too long.');
  const answerText = optionalText(LIMITS.answer, `That answer is too long (${LIMITS.answer} characters max).`);
  const topicText = optionalText(LIMITS.topic, 'That topic is too long.');

  const questionCreate = z.object({
    text: questionText,
    myAnswer: answerText.optional(),
    topic: topicText.optional(),
    applicationId: objectId.nullable().optional(),
  });

  const questionUpdate = z.object({
    text: questionText.optional(),
    myAnswer: answerText.optional(),
    topic: topicText.optional(),
  });

  const questionQuery = z.object({
    source: emptyToUndefined(z.enum(QUESTION_SOURCES).optional()),
    applicationId: emptyToUndefined(objectId.optional()),
    due: emptyToUndefined(z.enum(['true', 'false']).optional()),
  });

  const review = z.object({
    grade: z.enum(REVIEW_GRADES, { error: 'Please choose how well you remembered the answer.' }),
  });

  return {
    objectId,
    register,
    login,
    updateProfile,
    changePassword,
    forgotPassword,
    resetPassword,
    deleteAccount,
    interview,
    interviewQuery,
    checklistUpdate,
    applicationUpdate,
    questionCreate,
    questionUpdate,
    questionQuery,
    review,
  };
}

/** Turns a ZodError into { fieldName: firstMessage } for showing next to form fields. */
export function fieldErrorsFrom(error) {
  const fieldErrors = {};
  for (const issue of error?.issues ?? []) {
    const field = issue.path?.[0];
    if (field !== undefined && fieldErrors[field] === undefined) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

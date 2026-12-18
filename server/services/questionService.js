import Question from '../models/Question.js';
import Interview from '../models/Interview.js';
import { LIMITS } from '../../shared/constants.js';
import { normalizeKey } from '../utils/text.js';

const MAX_QUESTIONS_PER_INTERVIEW = 20;
const MIN_LENGTH = 6;
// Lines like "None", "N/A" or "No major question was left unanswered."
const NOTHING_RE = /^(?:no(?:ne)?|n\/a|nothing|not applicable)\b/i;

/**
 * Splits free text from "Questions I couldn't answer" into individual
 * questions: one per line, and lines holding several "?" are split further.
 */
export function extractQuestions(text) {
  if (!text?.trim()) return [];

  const pieces = text
    .split(/\r?\n+/)
    .flatMap((line) => line.split(/(?<=\?)\s+(?=\S)/))
    .flatMap((part) => part.split(/;\s+/))
    .map((part) => part.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '').trim())
    .filter((part) => part.length >= MIN_LENGTH && !NOTHING_RE.test(part));

  const seen = new Set();
  const questions = [];
  for (const piece of pieces) {
    const text = piece.slice(0, LIMITS.questionText);
    const key = normalizeKey(text);
    if (seen.has(key)) continue;
    seen.add(key);
    questions.push({ text, textKey: key });
    if (questions.length >= MAX_QUESTIONS_PER_INTERVIEW) break;
  }
  return questions;
}

/** A card the user has invested in (answered or reviewed) is never auto-deleted. */
function isUntouched(question) {
  return !question.myAnswer && !question.modelAnswer && (question.reviewCount ?? 0) === 0;
}

/**
 * Keeps the bank in step with an interview's "Questions I couldn't answer":
 * adds new questions, removes untouched cards whose text was edited away, and
 * skips anything the user deleted or already has in the bank.
 */
export async function syncQuestionsFromInterview(interview) {
  const userId = interview.userId;
  const dismissed = new Set(interview.dismissedQuestionKeys ?? []);
  const wanted =
    interview.status === 'Completed'
      ? extractQuestions(interview.questionsICouldntAnswer).filter((q) => !dismissed.has(q.textKey))
      : [];
  const wantedKeys = new Set(wanted.map((q) => q.textKey));

  const existing = await Question.find({ userId, interviewId: interview._id, source: 'unanswered' });
  const stale = existing.filter((q) => !wantedKeys.has(q.textKey) && isUntouched(q));
  if (stale.length) {
    await Question.deleteMany({ _id: { $in: stale.map((q) => q._id) } });
  }

  // Keep surviving cards pointing at the interview's current application.
  await Question.updateMany(
    { userId, interviewId: interview._id },
    { $set: { applicationId: interview.applicationId ?? null } }
  );

  if (wanted.length) {
    const already = await Question.find({ userId, textKey: { $in: [...wantedKeys] } }).select('textKey');
    const alreadyKeys = new Set(already.map((q) => q.textKey));
    const toCreate = wanted
      .filter((q) => !alreadyKeys.has(q.textKey))
      .map((q) => ({
        userId,
        source: 'unanswered',
        interviewId: interview._id,
        applicationId: interview.applicationId ?? null,
        text: q.text,
        textKey: q.textKey,
      }));
    if (toCreate.length) await Question.insertMany(toCreate);
  }

  await Interview.updateOne({ _id: interview._id }, { $set: { questionsSyncedAt: new Date() } });
}

/** When an interview is deleted: drop its untouched cards, keep the rest unlinked. */
export async function detachQuestionsFromInterview(interview) {
  const questions = await Question.find({ userId: interview.userId, interviewId: interview._id });
  const untouched = questions.filter(isUntouched).map((q) => q._id);
  if (untouched.length) await Question.deleteMany({ _id: { $in: untouched } });
  await Question.updateMany(
    { userId: interview.userId, interviewId: interview._id },
    { $set: { interviewId: null } }
  );
}

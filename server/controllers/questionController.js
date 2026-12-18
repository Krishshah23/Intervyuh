import Question from '../models/Question.js';
import Interview from '../models/Interview.js';
import Application from '../models/Application.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { normalizeKey } from '../utils/text.js';
import { previewIntervals, scheduleReview } from '../services/srs.js';
import { generateModelAnswer as generateWithAI } from '../services/aiService.js';

const NOT_FOUND = 'Question not found.';
const DUPLICATE = 'That question is already in your bank.';

async function findOwned(req) {
  const question = await Question.findOne({ _id: req.params.id, userId: req.user._id });
  if (!question) throw new ApiError(404, NOT_FOUND);
  return question;
}

function withPreview(question, now = new Date()) {
  const plain = typeof question.toObject === 'function' ? question.toObject() : question;
  return { ...plain, nextIntervals: previewIntervals(plain, now) };
}

async function ensureUnique(userId, textKey, exceptId) {
  const clash = await Question.exists({ userId, textKey, ...(exceptId ? { _id: { $ne: exceptId } } : {}) });
  if (clash) throw new ApiError(409, DUPLICATE);
}

export const listQuestions = asyncHandler(async (req, res) => {
  const { source, applicationId, due } = req.validQuery;
  const now = new Date();
  const base = { userId: req.user._id };
  const query = { ...base };
  if (source) query.source = source;
  if (applicationId) query.applicationId = applicationId;
  if (due === 'true') query.dueAt = { $lte: now };

  const [questions, dueCount, total] = await Promise.all([
    Question.find(query)
      .sort(due === 'true' ? { dueAt: 1 } : { createdAt: -1 })
      .limit(500)
      .populate('applicationId', 'company role')
      .lean(),
    Question.countDocuments({ ...base, dueAt: { $lte: now } }),
    Question.countDocuments(base),
  ]);

  res.json({
    success: true,
    data: { questions: questions.map((q) => withPreview(q, now)), dueCount, total },
  });
});

export const createQuestion = asyncHandler(async (req, res) => {
  const { text, myAnswer = '', topic = '', applicationId = null } = req.body;
  if (applicationId && !(await Application.exists({ _id: applicationId, userId: req.user._id }))) {
    throw new ApiError(404, 'Application not found.');
  }
  const textKey = normalizeKey(text);
  await ensureUnique(req.user._id, textKey);

  const question = await Question.create({
    userId: req.user._id,
    source: 'manual',
    text,
    textKey,
    myAnswer,
    topic,
    applicationId,
  });
  res.status(201).json({ success: true, data: { question: withPreview(question) } });
});

export const updateQuestion = asyncHandler(async (req, res) => {
  const question = await findOwned(req);
  const { text, myAnswer, topic } = req.body;

  if (text !== undefined) {
    const textKey = normalizeKey(text);
    if (textKey !== question.textKey) await ensureUnique(req.user._id, textKey, question._id);
    question.text = text;
    question.textKey = textKey;
  }
  if (myAnswer !== undefined) question.myAnswer = myAnswer;
  if (topic !== undefined) question.topic = topic;
  await question.save();

  res.json({ success: true, data: { question: withPreview(question) } });
});

export const deleteQuestion = asyncHandler(async (req, res) => {
  const question = await findOwned(req);
  await question.deleteOne();

  // Remember the deletion so editing the interview doesn't bring it back.
  if (question.source === 'unanswered' && question.interviewId) {
    await Interview.updateOne(
      { _id: question.interviewId, userId: req.user._id },
      { $addToSet: { dismissedQuestionKeys: question.textKey } }
    );
  }
  res.json({ success: true, data: { id: req.params.id } });
});

export const reviewQuestion = asyncHandler(async (req, res) => {
  const question = await findOwned(req);
  const now = new Date();
  const next = scheduleReview(question, req.body.grade, now);

  Object.assign(question, next, { lastReviewedAt: now, reviewCount: (question.reviewCount ?? 0) + 1 });
  await question.save();

  res.json({ success: true, data: { question: withPreview(question, now) } });
});

export const generateModelAnswer = asyncHandler(async (req, res) => {
  const question = await findOwned(req);
  const application = question.applicationId
    ? await Application.findOne({ _id: question.applicationId, userId: req.user._id }).lean()
    : null;

  question.modelAnswer = await generateWithAI({
    question: question.text,
    company: application?.company,
    role: application?.role,
    myAnswer: question.myAnswer,
  });
  await question.save();

  res.json({ success: true, data: { question: withPreview(question) } });
});

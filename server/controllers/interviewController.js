import Interview from '../models/Interview.js';
import Question from '../models/Question.js';
import { REFLECTION_FIELDS } from '../../shared/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parseOrThrow, schemas } from '../utils/validators.js';
import { escapeRegex, normalizeKey } from '../utils/text.js';
import {
  ROUND_SUMMARY_FIELDS,
  findOrCreateApplication,
  removeApplicationIfEmpty,
} from '../services/applicationService.js';
import { detachQuestionsFromInterview, syncQuestionsFromInterview } from '../services/questionService.js';
import { queueAnalysis, hasReflection } from '../services/analysisService.js';
import { interviewWeaknesses } from '../services/insightsService.js';
import { env } from '../config/env.js';

const NOT_FOUND = 'Interview not found.';

// Completed interviews sort before scheduled ones (which have no rating).
const SORTS = {
  newest: { date: -1, _id: -1 },
  oldest: { date: 1, _id: 1 },
  soonest: { date: 1, _id: 1 },
  highest: { status: 1, rating: -1, date: -1 },
  lowest: { status: 1, rating: 1, date: -1 },
};

async function findOwned(req) {
  const interview = await Interview.findOne({ _id: req.params.id, userId: req.user._id });
  if (!interview) throw new ApiError(404, NOT_FOUND);
  return interview;
}

/** The editable fields of a stored interview, in the shape the schema expects. */
function editableFields(interview) {
  const fields = {
    company: interview.company,
    role: interview.role,
    date: interview.date.toISOString(),
    round: interview.round,
    result: interview.result,
    status: interview.status,
    rating: interview.rating,
  };
  for (const field of REFLECTION_FIELDS) fields[field] = interview[field] ?? '';
  return fields;
}

async function afterSave(interview) {
  await syncQuestionsFromInterview(interview);
  await queueAnalysis(interview);
}

async function detailPayload(interview) {
  const questions = await Question.find({ userId: interview.userId, interviewId: interview._id })
    .select('text source dueAt myAnswer modelAnswer')
    .sort({ createdAt: 1 })
    .lean();
  const { source, weaknesses } =
    interview.status === 'Completed' ? interviewWeaknesses(interview) : { source: null, weaknesses: [] };
  return {
    interview,
    detectedWeaknesses: weaknesses,
    detectionSource: source,
    questions,
  };
}

export const listInterviews = asyncHandler(async (req, res) => {
  const { page, limit, search, result, round, status, applicationId, sort } = req.validQuery;
  const query = { userId: req.user._id };

  if (result) query.result = result;
  if (round) query.round = round;
  if (status) query.status = status;
  if (applicationId) query.applicationId = applicationId;
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ company: regex }, { role: regex }];
  }

  const [interviews, total] = await Promise.all([
    Interview.find(query)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit)
      .select(ROUND_SUMMARY_FIELDS)
      .lean(),
    Interview.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      interviews,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    },
  });
});

export const getInterview = asyncHandler(async (req, res) => {
  const interview = await findOwned(req);
  res.json({ success: true, data: await detailPayload(interview) });
});

export const createInterview = asyncHandler(async (req, res) => {
  const data = parseOrThrow(schemas.interview, req.body);
  const application = await findOrCreateApplication(req.user._id, data.company, data.role);

  const interview = await Interview.create({
    ...data,
    rating: data.rating ?? null,
    userId: req.user._id,
    applicationId: application._id,
  });
  await afterSave(interview);

  res.status(201).json({ success: true, data: { interview } });
});

export const updateInterview = asyncHandler(async (req, res) => {
  const interview = await findOwned(req);

  // Validate the record as it will be after the update, not just the patch,
  // so e.g. marking an interview "Completed" requires a rating.
  const data = parseOrThrow(schemas.interview, { ...editableFields(interview), ...req.body });

  const previousApplicationId = interview.applicationId;
  const movedApplication =
    normalizeKey(data.company) !== normalizeKey(interview.company) ||
    normalizeKey(data.role) !== normalizeKey(interview.role) ||
    !interview.applicationId;

  Object.assign(interview, data, { rating: data.rating ?? null });
  if (movedApplication) {
    const application = await findOrCreateApplication(req.user._id, data.company, data.role);
    interview.applicationId = application._id;
  }
  await interview.save();

  if (movedApplication && previousApplicationId && String(previousApplicationId) !== String(interview.applicationId)) {
    await Question.updateMany(
      { userId: req.user._id, interviewId: interview._id },
      { $set: { applicationId: interview.applicationId } }
    );
    await removeApplicationIfEmpty(req.user._id, previousApplicationId);
  }
  await afterSave(interview);

  res.json({ success: true, data: { interview } });
});

export const deleteInterview = asyncHandler(async (req, res) => {
  const interview = await Interview.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!interview) throw new ApiError(404, NOT_FOUND);

  await detachQuestionsFromInterview(interview);
  await removeApplicationIfEmpty(req.user._id, interview.applicationId);

  res.json({ success: true, data: { id: req.params.id } });
});

export const updateChecklist = asyncHandler(async (req, res) => {
  const { item, done } = req.body;
  const update = done ? { $addToSet: { checklist: item } } : { $pull: { checklist: item } };
  const interview = await Interview.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, update, {
    returnDocument: 'after',
  }).select(ROUND_SUMMARY_FIELDS);
  if (!interview) throw new ApiError(404, NOT_FOUND);
  res.json({ success: true, data: { interview } });
});

export const reanalyzeInterview = asyncHandler(async (req, res) => {
  if (!env.aiEnabled) throw new ApiError(503, 'AI features are not enabled on this server.');
  const interview = await findOwned(req);
  if (interview.status !== 'Completed') {
    throw new ApiError(400, 'Log how the interview went before analyzing it.');
  }
  if (!hasReflection(interview)) {
    throw new ApiError(400, 'Write a reflection first, then it can be analyzed.');
  }
  await queueAnalysis(interview, { force: true });
  res.status(202).json({ success: true, data: await detailPayload(interview) });
});

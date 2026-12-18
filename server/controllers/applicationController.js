import Application from '../models/Application.js';
import Interview from '../models/Interview.js';
import Question from '../models/Question.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { normalizeKey } from '../utils/text.js';
import { ROUND_SUMMARY_FIELDS, summarizeApplication } from '../services/applicationService.js';
import { buildWeaknessStats } from '../services/insightsService.js';
import { generatePrepQuestions as generateWithAI } from '../services/aiService.js';

const NOT_FOUND = 'Application not found.';

async function findOwned(req) {
  const application = await Application.findOne({ _id: req.params.id, userId: req.user._id });
  if (!application) throw new ApiError(404, NOT_FOUND);
  return application;
}

export const listApplications = asyncHandler(async (req, res) => {
  const [applications, rounds] = await Promise.all([
    Application.find({ userId: req.user._id }).lean(),
    Interview.find({ userId: req.user._id }).select(ROUND_SUMMARY_FIELDS).lean(),
  ]);

  const roundsByApp = new Map();
  for (const round of rounds) {
    const key = String(round.applicationId);
    if (!roundsByApp.has(key)) roundsByApp.set(key, []);
    roundsByApp.get(key).push(round);
  }

  const now = new Date();
  const summaries = applications
    .map((app) => summarizeApplication(app, roundsByApp.get(String(app._id)) ?? [], now))
    .filter((app) => app.roundCount > 0)
    .sort((a, b) => new Date(b.lastDate) - new Date(a.lastDate));

  res.json({ success: true, data: { applications: summaries } });
});

export const getApplication = asyncHandler(async (req, res) => {
  const application = await findOwned(req);
  const [rounds, questions] = await Promise.all([
    Interview.find({ userId: req.user._id, applicationId: application._id }).select(ROUND_SUMMARY_FIELDS).lean(),
    Question.find({ userId: req.user._id, applicationId: application._id }).sort({ createdAt: 1 }).lean(),
  ]);

  res.json({
    success: true,
    data: {
      application: { ...summarizeApplication(application, rounds), jobDescription: application.jobDescription },
      questions,
    },
  });
});

export const updateApplication = asyncHandler(async (req, res) => {
  const application = await findOwned(req);
  application.jobDescription = req.body.jobDescription;
  await application.save();
  res.json({ success: true, data: { jobDescription: application.jobDescription } });
});

/** Claude writes likely questions for this role from the JD and saves them to the bank. */
export const generatePrepQuestions = asyncHandler(async (req, res) => {
  const application = await findOwned(req);
  if (!application.jobDescription?.trim()) {
    throw new ApiError(400, 'Add the job description first, so the questions fit this role.');
  }

  const [completed, existing] = await Promise.all([
    Interview.find({ userId: req.user._id, status: 'Completed' }).lean(),
    Question.find({ userId: req.user._id }).select('text textKey').sort({ createdAt: -1 }).limit(60).lean(),
  ]);
  const weaknesses = buildWeaknessStats(completed).all.slice(0, 5);

  const generated = await generateWithAI({
    company: application.company,
    role: application.role,
    jobDescription: application.jobDescription,
    weaknesses,
    existingQuestions: existing.map((q) => q.text),
  });

  const existingKeys = new Set(
    (await Question.find({ userId: req.user._id }).select('textKey').lean()).map((q) => q.textKey)
  );
  const toCreate = [];
  for (const q of generated) {
    const textKey = normalizeKey(q.question);
    if (existingKeys.has(textKey)) continue;
    existingKeys.add(textKey);
    toCreate.push({
      userId: req.user._id,
      source: 'ai-prep',
      applicationId: application._id,
      text: q.question,
      textKey,
      topic: q.topic,
      modelAnswer: [q.why && `Why it may come up: ${q.why}`, q.answerOutline && `How to approach it:\n${q.answerOutline}`]
        .filter(Boolean)
        .join('\n\n'),
    });
  }
  const created = toCreate.length ? await Question.insertMany(toCreate) : [];

  res.status(201).json({ success: true, data: { questions: created, skipped: generated.length - created.length } });
});

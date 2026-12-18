import Interview from '../models/Interview.js';
import Question from '../models/Question.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildInsights } from '../services/insightsService.js';

export const getInsights = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();

  const [completed, scheduled, dueQuestions, totalQuestions] = await Promise.all([
    Interview.find({ userId, status: 'Completed' }).sort({ date: 1 }).lean(),
    Interview.find({ userId, status: 'Scheduled' }).select('company role date round').sort({ date: 1 }).lean(),
    Question.countDocuments({ userId, dueAt: { $lte: now } }),
    Question.countDocuments({ userId }),
  ]);

  res.json({
    success: true,
    data: buildInsights({
      completed,
      scheduled,
      questions: { due: dueQuestions, total: totalQuestions },
      now,
    }),
  });
});

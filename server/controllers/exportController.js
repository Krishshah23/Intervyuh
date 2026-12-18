import Application from '../models/Application.js';
import Interview from '../models/Interview.js';
import Question from '../models/Question.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const INTERNAL = '-userId -__v';

/** Everything the user has stored, as one JSON document. */
export const exportAll = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [applications, interviews, questions] = await Promise.all([
    Application.find({ userId }).select(`${INTERNAL} -companyKey -roleKey`).sort({ createdAt: 1 }).lean(),
    Interview.find({ userId }).select(`${INTERNAL} -dismissedQuestionKeys -questionsSyncedAt -analysis.sourceHash`).sort({ date: 1 }).lean(),
    Question.find({ userId }).select(`${INTERNAL} -textKey`).sort({ createdAt: 1 }).lean(),
  ]);

  res.json({
    success: true,
    data: {
      exportedAt: new Date().toISOString(),
      user: { name: req.user.name, email: req.user.email },
      applications,
      interviews,
      questions,
    },
  });
});

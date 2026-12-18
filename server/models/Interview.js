import mongoose from 'mongoose';
import {
  CHECKLIST_ITEMS,
  INTERVIEW_STATUSES,
  LIMITS,
  RESULT_OPTIONS,
  ROUND_OPTIONS,
  WEAKNESS_CATEGORIES,
} from '../../shared/constants.js';

export { ROUND_OPTIONS, RESULT_OPTIONS };

const reflectionField = { type: String, trim: true, maxlength: LIMITS.reflection, default: '' };

const weaknessSchema = new mongoose.Schema(
  {
    category: { type: String, enum: WEAKNESS_CATEGORIES, required: true },
    evidence: { type: String, default: '' },
    confidence: { type: Number, min: 0, max: 1, default: 0.5 },
  },
  { _id: false }
);

// Claude's reading of the reflection. Only present when AI is enabled.
const analysisSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['none', 'pending', 'done', 'failed'], default: 'none' },
    summary: { type: String, default: '' },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [weaknessSchema], default: [] },
    model: { type: String, default: '' },
    analyzedAt: { type: Date, default: null },
    error: { type: String, default: '' },
    // Hash of the reflection text that was analyzed, so unchanged text isn't
    // sent to the API again.
    sourceHash: { type: String, default: '' },
  },
  { _id: false }
);

const interviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', index: true },
    company: { type: String, required: true, trim: true, maxlength: LIMITS.company },
    role: { type: String, required: true, trim: true, maxlength: LIMITS.role },
    // Calendar day stored as UTC midnight. Always format it in UTC.
    date: { type: Date, required: true },
    round: { type: String, required: true, enum: ROUND_OPTIONS },
    result: { type: String, required: true, enum: RESULT_OPTIONS, default: 'Pending' },
    status: { type: String, required: true, enum: INTERVIEW_STATUSES, default: 'Completed' },
    // Required for completed interviews (enforced by the shared schema).
    rating: { type: Number, min: 1, max: 10, default: null },
    wentWell: reflectionField,
    wentWrong: reflectionField,
    questionsICouldntAnswer: reflectionField,
    keyLearning: reflectionField,
    whatToImprove: reflectionField,
    topicsToPrepare: reflectionField,
    additionalNotes: reflectionField,
    // Pre-interview checklist items the user has ticked off.
    checklist: { type: [{ type: String, enum: CHECKLIST_ITEMS }], default: [] },
    analysis: { type: analysisSchema, default: () => ({}) },
    // Question-bank sync state: when this interview's unanswered questions were
    // last copied into the bank, and which ones the user deleted from it (so
    // they aren't re-added on the next edit).
    questionsSyncedAt: { type: Date, default: null },
    dismissedQuestionKeys: { type: [String], default: [] },
  },
  { timestamps: true }
);

interviewSchema.index({ userId: 1, date: -1 });
interviewSchema.index({ userId: 1, status: 1, date: 1 });

export default mongoose.model('Interview', interviewSchema);

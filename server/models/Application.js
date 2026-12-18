import mongoose from 'mongoose';
import { LIMITS } from '../../shared/constants.js';

/**
 * One job application (a company + role pair). Each interview round belongs
 * to exactly one application, so "Silicon Signals: Technical → HR" reads as a
 * single pipeline instead of unrelated rows.
 */
const applicationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: String, required: true, trim: true, maxlength: LIMITS.company },
    role: { type: String, required: true, trim: true, maxlength: LIMITS.role },
    // Normalized (lowercased, whitespace-collapsed) copies used for matching,
    // so "Silicon Signals" and "silicon  signals" are the same application.
    companyKey: { type: String, required: true },
    roleKey: { type: String, required: true },
    jobDescription: { type: String, trim: true, maxlength: LIMITS.jobDescription, default: '' },
  },
  { timestamps: true }
);

applicationSchema.index({ userId: 1, companyKey: 1, roleKey: 1 }, { unique: true });

export default mongoose.model('Application', applicationSchema);

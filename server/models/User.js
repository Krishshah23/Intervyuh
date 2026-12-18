import mongoose from 'mongoose';
import { LIMITS } from '../../shared/constants.js';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: LIMITS.name },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    // Bumped on password change/reset. Tokens carry the version they were
    // issued with, so bumping it signs the user out everywhere.
    tokenVersion: { type: Number, default: 0 },
    passwordResetTokenHash: { type: String, default: null },
    passwordResetExpiresAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

userSchema.index({ passwordResetTokenHash: 1 }, { sparse: true });

export default mongoose.model('User', userSchema);

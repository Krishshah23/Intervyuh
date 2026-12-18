import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Interview from '../models/Interview.js';
import Application from '../models/Application.js';
import Question from '../models/Question.js';
import { env } from '../config/env.js';
import { signToken } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendEmail } from '../services/mailer.js';

const BCRYPT_ROUNDS = 10;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const WRONG_CREDENTIALS = 'Incorrect email or password.';
// Compared against when the email doesn't exist, so a login for an unknown
// email takes as long as one with a wrong password.
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', BCRYPT_ROUNDS);

function toPublicUser(user) {
  return { id: user._id, name: user.name, email: user.email };
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function sessionResponse(user) {
  return { token: signToken(user), user: toPublicUser(user) };
}

// 400, not 401: a 401 means "your session is invalid" and signs the client out.
async function verifyPassword(user, password, field = 'password') {
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    const message = field === 'currentPassword' ? 'Your current password is incorrect.' : 'That password is incorrect.';
    throw new ApiError(400, message, { fieldErrors: { [field]: message } });
  }
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) {
    throw new ApiError(409, 'An account with this email already exists.', {
      fieldErrors: { email: 'An account with this email already exists.' },
    });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ name, email, passwordHash });
  res.status(201).json({ success: true, data: sessionResponse(user) });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });

  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new ApiError(401, WRONG_CREDENTIALS);

  res.json({ success: true, data: sessionResponse(user) });
});

export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: toPublicUser(req.user) } });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { name: req.body.name }, { returnDocument: 'after' });
  res.json({ success: true, data: { user: toPublicUser(user) } });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  await verifyPassword(user, req.body.currentPassword, 'currentPassword');

  user.passwordHash = await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS);
  // Signs out every other session; this one gets a fresh token below.
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  res.json({ success: true, data: sessionResponse(user) });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  if (env.emailMode === 'disabled') {
    throw new ApiError(503, "Password reset by email isn't set up on this server yet.");
  }

  const user = await User.findOne({ email: req.body.email });
  if (user) {
    const token = crypto.randomBytes(32).toString('base64url');
    user.passwordResetTokenHash = sha256(token);
    user.passwordResetExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await user.save();

    // The token goes in the URL fragment, which browsers never send to a
    // server, so it can't leak through logs or the Referer header.
    const link = `${env.appUrl}/reset-password#token=${token}`;
    // Not awaited: the response shouldn't take longer when the account exists.
    sendEmail({
      to: user.email,
      subject: 'Reset your Interview Journal password',
      text: `Hi ${user.name},\n\nSomeone (hopefully you) asked to reset your Interview Journal password. Open this link within 30 minutes to choose a new one:\n\n${link}\n\nIf you didn't ask for this, you can ignore this email; your password won't change.`,
    }).catch((err) => console.error('Failed to send password reset email:', err.message));
  }

  // Same answer either way, so this can't be used to discover accounts.
  res.json({
    success: true,
    message: 'If an account exists for that email, a reset link is on its way. It expires in 30 minutes.',
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({
    passwordResetTokenHash: sha256(req.body.token),
    passwordResetExpiresAt: { $gt: new Date() },
  });
  if (!user) {
    throw new ApiError(400, 'This reset link is invalid or has expired. Please request a new one.');
  }

  user.passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();

  res.json({ success: true, data: sessionResponse(user) });
});

export const deleteMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  await verifyPassword(user, req.body.password);

  await Promise.all([
    Question.deleteMany({ userId: user._id }),
    Interview.deleteMany({ userId: user._id }),
    Application.deleteMany({ userId: user._id }),
  ]);
  await user.deleteOne();

  res.json({ success: true, data: { deleted: true } });
});

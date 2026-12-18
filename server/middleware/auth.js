import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import User from '../models/User.js';

const EXPIRED = 'Your session has expired. Please log in again.';

export function signToken(user) {
  return jwt.sign({ userId: String(user._id), tv: user.tokenVersion ?? 0 }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new ApiError(401, 'You must be logged in to do that.');
  }

  let payload;
  try {
    payload = jwt.verify(header.slice('Bearer '.length).trim(), env.jwtSecret);
  } catch {
    throw new ApiError(401, EXPIRED);
  }

  const user = await User.findById(payload.userId).select('_id name email tokenVersion');
  // Tokens issued before a password change carry an older version.
  if (!user || (payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
    throw new ApiError(401, EXPIRED);
  }

  req.user = user;
  next();
});

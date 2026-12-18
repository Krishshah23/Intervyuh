import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ success: false, message: 'This resource does not exist.' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // Malformed JSON body.
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'The request body is not valid JSON.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'That request is too large.' });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    const message =
      field === 'email' ? 'An account with this email already exists.' : 'That record already exists.';
    return res.status(409).json({ success: false, message });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({ success: false, message: 'The data you submitted is invalid.' });
  }
  if (err.name === 'CastError') {
    return res.status(404).json({ success: false, message: 'This resource does not exist.' });
  }

  // ApiErrors carry messages written for users. Anything else is unexpected
  // and its message may leak internals.
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({ success: false, message: err.message, ...err.extra });
  }

  if (!env.isTest) console.error(err);
  res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
}

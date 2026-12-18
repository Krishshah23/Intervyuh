import { z } from 'zod';
import { createSchemas, fieldErrorsFrom } from '../../shared/schemas.js';
import { ApiError } from './ApiError.js';

export const schemas = createSchemas(z);

/**
 * Parses `input` with `schema`. Unknown keys are stripped. On failure throws a
 * 400 whose message is the first problem and whose `fieldErrors` map lets the
 * client highlight every invalid field.
 */
export function parseOrThrow(schema, input, fallbackMessage = 'The data you submitted is invalid.') {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const fieldErrors = fieldErrorsFrom(result.error);
  const message = result.error.issues[0]?.message || fallbackMessage;
  throw new ApiError(400, message, { fieldErrors });
}

/** Express middleware: validates req.body and stores the result in req.body. */
export function validateBody(schema) {
  return (req, res, next) => {
    req.body = parseOrThrow(schema, req.body);
    next();
  };
}

/** Express middleware: validates req.query and stores the result in req.validQuery. */
export function validateQuery(schema) {
  return (req, res, next) => {
    req.validQuery = parseOrThrow(schema, req.query, 'Those filters are invalid.');
    next();
  };
}

/** Router param handler: an id that can't exist is simply "not found". */
export function objectIdParam(notFoundMessage) {
  return (req, res, next, value) => {
    if (!schemas.objectId.safeParse(value).success) {
      return next(new ApiError(404, notFoundMessage));
    }
    next();
  };
}

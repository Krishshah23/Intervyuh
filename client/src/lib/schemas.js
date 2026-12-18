// Passing the whole `z` namespace would pull every zod locale into the bundle,
// so hand createSchemas only the builders it uses.
import { boolean, coerce, email, enum as zodEnum, number, object, preprocess, string } from 'zod';
import { createSchemas } from '@shared/schemas.js';

export { fieldErrorsFrom, parseCalendarDate } from '@shared/schemas.js';
export * from '@shared/constants.js';

const z = { boolean, coerce, email, enum: zodEnum, number, object, preprocess, string };

/** The same validation rules the server uses. */
export const schemas = createSchemas(z);

import { fieldErrorsFrom } from './schemas';

/** Runs a shared zod schema; returns { data } or { fieldErrors }. */
export function validate(schema, values) {
  const result = schema.safeParse(values);
  return result.success ? { data: result.data } : { fieldErrors: fieldErrorsFrom(result.error) };
}

/** Moves focus to the first field (in form order) that has an error. */
export function focusFirstError(fieldErrors, order = Object.keys(fieldErrors)) {
  const first = order.find((field) => fieldErrors[field]) ?? Object.keys(fieldErrors)[0];
  if (first) document.getElementById(first)?.focus();
}

import { REFLECTION_SECTIONS } from './constants';
import { toDateInputValue } from './format';

export function emptyInterviewForm() {
  return {
    company: '',
    role: '',
    date: '',
    round: '',
    status: 'Completed',
    result: 'Pending',
    rating: 5,
    ...Object.fromEntries(REFLECTION_SECTIONS.map(({ key }) => [key, ''])),
  };
}

/** What gets sent to the API. An upcoming interview has no rating or reflection yet. */
export function toInterviewPayload(form) {
  const base = {
    company: form.company,
    role: form.role,
    date: form.date,
    round: form.round,
    status: form.status,
  };
  if (form.status === 'Scheduled') return { ...base, rating: null };
  return {
    ...base,
    result: form.result,
    rating: form.rating,
    ...Object.fromEntries(REFLECTION_SECTIONS.map(({ key }) => [key, form[key] ?? ''])),
  };
}

/** Form values for an existing interview. */
export function interviewToForm(interview, { complete = false } = {}) {
  const form = { ...emptyInterviewForm() };
  for (const key of Object.keys(form)) {
    if (interview[key] !== undefined && interview[key] !== null) form[key] = interview[key];
  }
  form.date = toDateInputValue(interview.date);
  if (complete) form.status = 'Completed';
  if (typeof form.rating !== 'number') form.rating = 5;
  return form;
}

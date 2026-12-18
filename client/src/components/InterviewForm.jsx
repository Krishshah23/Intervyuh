import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, CheckCircle2 } from 'lucide-react';
import Button from './Button';
import Alert from './Alert';
import { Field, Input, Select, Textarea } from './Field';
import RatingInput from './RatingInput';
import { useDraft } from '../hooks/useDraft';
import { useApplications } from '../hooks/queries';
import { fieldErrorsFrom, schemas } from '../lib/schemas';
import { REFLECTION_SECTIONS, RESULT_OPTIONS, ROUND_OPTIONS, LIMITS } from '../utils/constants';
import { emptyInterviewForm, toInterviewPayload } from '../utils/interviewForm';
import { timeAgo } from '../utils/format';

const FIELD_ORDER = ['company', 'role', 'date', 'round', 'status', 'result', 'rating', ...REFLECTION_SECTIONS.map((s) => s.key)];

function sameValues(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function StatusOption({ value, current, onChange, icon: Icon, title, description }) {
  const checked = current === value;
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors ${
        checked
          ? 'border-zinc-900 bg-zinc-50 dark:border-zinc-100 dark:bg-zinc-900'
          : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
      }`}
    >
      <input type="radio" name="status" value={value} checked={checked} onChange={() => onChange(value)} className="sr-only" />
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
      <span>
        <span className="block font-medium text-zinc-900 dark:text-zinc-100">{title}</span>
        <span className="block text-xs text-zinc-500 dark:text-zinc-400">{description}</span>
      </span>
    </label>
  );
}

export default function InterviewForm({ initialValues, onSubmit, submitLabel = 'Save Interview', draftKey = null, onCancel }) {
  const initial = useMemo(() => ({ ...emptyInterviewForm(), ...initialValues }), [initialValues]);
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submitted = useRef(false);
  const { savedDraft, save, clear, dismiss } = useDraft(draftKey);
  const applications = useApplications();

  const dirty = !sameValues(form, initial);
  const scheduled = form.status === 'Scheduled';
  const showDraftBanner = savedDraft && !sameValues({ ...initial, ...savedDraft.values }, initial);

  const suggestions = useMemo(() => {
    const list = applications.data ?? [];
    return {
      companies: [...new Set(list.map((a) => a.company))].sort(),
      roles: [...new Set(list.map((a) => a.role))].sort(),
    };
  }, [applications.data]);

  // Autosave edits (debounced) so a closed tab or expired session loses nothing.
  useEffect(() => {
    if (dirty && !submitted.current) save(form);
  }, [dirty, form, save]);

  // Warn before closing the tab with unsaved edits (the draft is saved too).
  useEffect(() => {
    if (!dirty) return undefined;
    function onBeforeUnload(event) {
      if (submitted.current) return;
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors(({ [field]: _removed, ...rest }) => rest);
  }

  function restoreDraft() {
    setForm({ ...initial, ...savedDraft.values });
    setErrors({});
    dismiss();
  }

  function focusFirstError(fieldErrors) {
    const first = FIELD_ORDER.find((field) => fieldErrors[field]) ?? Object.keys(fieldErrors)[0];
    if (first) document.getElementById(first)?.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const payload = toInterviewPayload(form);
    const parsed = schemas.interview.safeParse(payload);
    if (!parsed.success) {
      const fieldErrors = fieldErrorsFrom(parsed.error);
      setErrors(fieldErrors);
      focusFirstError(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      submitted.current = true;
      await onSubmit(payload);
      clear();
    } catch (err) {
      submitted.current = false;
      setSubmitting(false);
      if (err.fieldErrors && Object.keys(err.fieldErrors).length) {
        setErrors(err.fieldErrors);
        focusFirstError(err.fieldErrors);
      } else {
        setFormError(err.message);
      }
    }
  }

  const errorCount = Object.keys(errors).length;

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-8">
      {showDraftBanner && (
        <Alert
          variant="info"
          action={
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={clear}>
                Discard
              </Button>
              <Button size="sm" onClick={restoreDraft}>
                Restore
              </Button>
            </div>
          }
        >
          You have unsaved changes from {timeAgo(savedDraft.savedAt)}.
        </Alert>
      )}

      {formError && <Alert>{formError}</Alert>}
      {errorCount > 1 && <Alert>Please fix the {errorCount} highlighted fields.</Alert>}

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Interview details</h2>

        <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2" id="status" tabIndex={-1}>
          <legend className="sr-only">Has this interview happened yet?</legend>
          <StatusOption
            value="Completed"
            current={form.status}
            onChange={(v) => update('status', v)}
            icon={CheckCircle2}
            title="It already happened"
            description="Rate it and write a reflection."
          />
          <StatusOption
            value="Scheduled"
            current={form.status}
            onChange={(v) => update('status', v)}
            icon={CalendarClock}
            title="It's coming up"
            description="Get a prep page with a checklist and past learnings."
          />
        </fieldset>
        {errors.status && <p className="text-xs text-red-600 dark:text-red-400">{errors.status}</p>}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Company" htmlFor="company" required error={errors.company}>
            <Input
              id="company"
              list="company-suggestions"
              autoComplete="off"
              maxLength={LIMITS.company}
              value={form.company}
              error={errors.company}
              onChange={(e) => update('company', e.target.value)}
              placeholder="e.g. Acme Corp"
            />
            <datalist id="company-suggestions">
              {suggestions.companies.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Role" htmlFor="role" required error={errors.role}>
            <Input
              id="role"
              list="role-suggestions"
              autoComplete="off"
              maxLength={LIMITS.role}
              value={form.role}
              error={errors.role}
              onChange={(e) => update('role', e.target.value)}
              placeholder="e.g. Full Stack Developer"
            />
            <datalist id="role-suggestions">
              {suggestions.roles.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </Field>
          <Field label="Date" htmlFor="date" required error={errors.date}>
            <Input id="date" type="date" value={form.date} error={errors.date} onChange={(e) => update('date', e.target.value)} />
          </Field>
          <Field label="Round" htmlFor="round" required error={errors.round}>
            <Select id="round" value={form.round} error={errors.round} onChange={(e) => update('round', e.target.value)}>
              <option value="" disabled>
                Select round
              </option>
              {ROUND_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </Field>
          {!scheduled && (
            <>
              <Field label="Result" htmlFor="result" required error={errors.result}>
                <Select id="result" value={form.result} error={errors.result} onChange={(e) => update('result', e.target.value)}>
                  {RESULT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Overall rating" htmlFor="rating" required error={errors.rating}>
                <RatingInput id="rating" value={form.rating} error={errors.rating} onChange={(v) => update('rating', v)} />
              </Field>
            </>
          )}
        </div>
      </section>

      {!scheduled && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Reflection</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">All optional. Your answers drive the insights and question bank.</p>
          </div>
          {REFLECTION_SECTIONS.map(({ key, label, placeholder, rows }) => (
            <Field
              key={key}
              label={label}
              htmlFor={key}
              error={errors[key]}
              hint={form[key]?.length > LIMITS.reflection * 0.9 ? `${form[key].length} / ${LIMITS.reflection}` : undefined}
            >
              <Textarea
                id={key}
                rows={rows}
                maxLength={LIMITS.reflection}
                value={form[key]}
                error={errors[key]}
                onChange={(e) => update(key, e.target.value)}
                placeholder={placeholder}
              />
            </Field>
          ))}
        </section>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-zinc-200 pt-5 dark:border-zinc-800">
        <p className="text-xs text-zinc-400">{draftKey && dirty ? 'Draft saved on this device.' : ''}</p>
        <div className="flex gap-3">
          {onCancel && (
            <Button variant="secondary" onClick={onCancel} disabled={submitting}>
              Cancel
            </Button>
          )}
          <Button type="submit" loading={submitting}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

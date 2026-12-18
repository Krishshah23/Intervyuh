import { useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import Alert from './Alert';
import { Field, Input, Textarea } from './Field';
import { LIMITS, schemas } from '../lib/schemas';
import { focusFirstError, validate } from '../lib/validate';

const ORDER = ['text', 'topic', 'myAnswer'];

/** Add or edit a question in the bank. `question` is null when adding. */
export default function QuestionFormModal({ open, question, onClose, onSubmit }) {
  return (
    <Modal open={open} onClose={onClose} title={question ? 'Edit question' : 'Add a question'} className="max-w-lg">
      <QuestionForm key={question?._id ?? 'new'} question={question} onClose={onClose} onSubmit={onSubmit} />
    </Modal>
  );
}

function QuestionForm({ question, onClose, onSubmit }) {
  const [form, setForm] = useState({
    text: question?.text ?? '',
    topic: question?.topic ?? '',
    myAnswer: question?.myAnswer ?? '',
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const { fieldErrors, data } = validate(question ? schemas.questionUpdate : schemas.questionCreate, form);
    if (fieldErrors) {
      setErrors(fieldErrors);
      focusFirstError(fieldErrors, ORDER);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(data);
      onClose();
    } catch (err) {
      if (Object.keys(err.fieldErrors ?? {}).length) setErrors(err.fieldErrors);
      else setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-4">
      {error && <Alert>{error}</Alert>}
      <Field label="Question" htmlFor="text" required error={errors.text}>
        <Textarea
          id="text"
          rows={2}
          maxLength={LIMITS.questionText}
          value={form.text}
          error={errors.text}
          onChange={(e) => update('text', e.target.value)}
          placeholder="e.g. How does React decide when to re-render?"
        />
      </Field>
      <Field label="Topic" htmlFor="topic" hint="Optional, e.g. React, HR, SQL" error={errors.topic}>
        <Input id="topic" maxLength={LIMITS.topic} value={form.topic} error={errors.topic} onChange={(e) => update('topic', e.target.value)} />
      </Field>
      <Field label="My answer" htmlFor="myAnswer" hint="Write the answer you'd give. You'll see it when reviewing." error={errors.myAnswer}>
        <Textarea
          id="myAnswer"
          rows={5}
          maxLength={LIMITS.answer}
          value={form.myAnswer}
          error={errors.myAnswer}
          onChange={(e) => update('myAnswer', e.target.value)}
        />
      </Field>
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {question ? 'Save' : 'Add question'}
        </Button>
      </div>
    </form>
  );
}

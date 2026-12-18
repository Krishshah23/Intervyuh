import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth';
import Button from '../components/Button';
import Alert from '../components/Alert';
import { Field, Input } from '../components/Field';
import { LIMITS, schemas } from '../lib/schemas';
import { focusFirstError, validate } from '../lib/validate';

const ORDER = ['name', 'email', 'password', 'confirmPassword'];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const { fieldErrors } = validate(schemas.register, form);
    if (fieldErrors) {
      setErrors(fieldErrors);
      focusFirstError(fieldErrors, ORDER);
      return;
    }
    setLoading(true);
    try {
      await register(form);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (Object.keys(err.fieldErrors ?? {}).length) {
        setErrors(err.fieldErrors);
        focusFirstError(err.fieldErrors, ORDER);
      } else {
        setError(err.message);
      }
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
      <h2 className="mb-5 text-base font-semibold text-zinc-900 dark:text-zinc-100">Create an account</h2>
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Field label="Name" htmlFor="name" required error={errors.name}>
          <Input
            id="name"
            autoComplete="name"
            maxLength={LIMITS.name}
            value={form.name}
            error={errors.name}
            onChange={(e) => update('name', e.target.value)}
          />
        </Field>
        <Field label="Email" htmlFor="email" required error={errors.email}>
          <Input id="email" type="email" autoComplete="email" value={form.email} error={errors.email} onChange={(e) => update('email', e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password" required error={errors.password} hint={`At least ${LIMITS.passwordMin} characters`}>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            error={errors.password}
            aria-describedby={errors.password ? 'password-error' : 'password-hint'}
            onChange={(e) => update('password', e.target.value)}
          />
        </Field>
        <Field label="Confirm password" htmlFor="confirmPassword" required error={errors.confirmPassword}>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={form.confirmPassword}
            error={errors.confirmPassword}
            onChange={(e) => update('confirmPassword', e.target.value)}
          />
        </Field>
        <Button type="submit" loading={loading} className="mt-2 w-full">
          Create account
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-zinc-500 dark:text-zinc-400">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-zinc-900 hover:underline dark:text-zinc-100">
          Log in
        </Link>
      </p>
    </div>
  );
}

import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth';
import Button from '../components/Button';
import Alert from '../components/Alert';
import { Field, Input } from '../components/Field';
import { schemas } from '../lib/schemas';
import { focusFirstError, validate } from '../lib/validate';

export default function Login() {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: location.state?.email ?? '', password: '' });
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
    const { fieldErrors } = validate(schemas.login, form);
    if (fieldErrors) {
      setErrors(fieldErrors);
      focusFirstError(fieldErrors, ['email', 'password']);
      return;
    }
    setLoading(true);
    try {
      await login(form);
      // GuestRoute sends the user back where they came from.
      const from = location.state?.from;
      navigate(from ? `${from.pathname}${from.search ?? ''}` : '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
      <h2 className="mb-5 text-base font-semibold text-zinc-900 dark:text-zinc-100">Log in</h2>
      {sessionExpired && !error && (
        <div className="mb-4">
          <Alert variant="info">Your session ended. Please log in again; any unsaved form was kept as a draft.</Alert>
        </div>
      )}
      {location.state?.notice && !error && (
        <div className="mb-4">
          <Alert variant="success">{location.state.notice}</Alert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Field label="Email" htmlFor="email" required error={errors.email}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={form.email}
            error={errors.email}
            onChange={(e) => update('email', e.target.value)}
          />
        </Field>
        <Field label="Password" htmlFor="password" required error={errors.password}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            error={errors.password}
            onChange={(e) => update('password', e.target.value)}
          />
        </Field>
        <Button type="submit" loading={loading} className="mt-2 w-full">
          Log in
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-zinc-500 dark:text-zinc-400">
        Don't have an account?{' '}
        <Link to="/register" className="font-medium text-zinc-900 hover:underline dark:text-zinc-100">
          Sign up
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-zinc-500">
        <Link to="/forgot-password" className="hover:underline">
          Forgot password?
        </Link>
      </p>
    </div>
  );
}

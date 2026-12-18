import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../components/Button';
import Alert from '../components/Alert';
import { Field, Input } from '../components/Field';
import { useAuth } from '../context/auth';
import { resetPassword } from '../services/authService';
import { LIMITS, schemas } from '../lib/schemas';
import { focusFirstError, validate } from '../lib/validate';

// The token arrives in the URL fragment (#token=...), which is never sent to
// any server, so it can't leak through logs or the Referer header.
function readTokenFromHash() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  return params.get('token') ?? '';
}

export default function ResetPassword() {
  const navigate = useNavigate();
  const { startSession } = useAuth();
  const [token] = useState(readTokenFromHash);
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Drop the token from the address bar and history once it's been read.
  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
  }, []);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const payload = { token, ...form };
    const { fieldErrors } = validate(schemas.resetPassword, payload);
    if (fieldErrors) {
      if (fieldErrors.token) {
        setError(fieldErrors.token);
        return;
      }
      setErrors(fieldErrors);
      focusFirstError(fieldErrors, ['password', 'confirmPassword']);
      return;
    }
    setLoading(true);
    try {
      startSession(await resetPassword(payload));
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
        <Alert>This reset link is incomplete. Open the link from the email again, or request a new one.</Alert>
        <Link to="/forgot-password" className="text-center text-sm font-medium text-zinc-900 hover:underline dark:text-zinc-100">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
      <h2 className="mb-2 text-base font-semibold text-zinc-900 dark:text-zinc-100">Choose a new password</h2>
      <p className="mb-5 text-sm text-zinc-500 dark:text-zinc-400">This signs you out everywhere else.</p>
      {error && (
        <div className="mb-4">
          <Alert>
            {error}{' '}
            <Link to="/forgot-password" className="font-medium underline">
              Request a new link
            </Link>
          </Alert>
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Field label="New password" htmlFor="password" required error={errors.password} hint={`At least ${LIMITS.passwordMin} characters`}>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={form.password}
            error={errors.password}
            onChange={(e) => update('password', e.target.value)}
          />
        </Field>
        <Field label="Confirm new password" htmlFor="confirmPassword" required error={errors.confirmPassword}>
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
          Set new password
        </Button>
      </form>
    </div>
  );
}

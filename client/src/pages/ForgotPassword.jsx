import { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/Button';
import { Field, Input } from '../components/Field';
import Alert from '../components/Alert';
import { useConfig } from '../hooks/queries';
import { requestPasswordReset } from '../services/authService';
import { schemas } from '../lib/schemas';
import { validate } from '../lib/validate';

export default function ForgotPassword() {
  const config = useConfig();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const emailMode = config.data?.emailMode;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const { fieldErrors } = validate(schemas.forgotPassword, { email });
    if (fieldErrors) {
      setFieldError(fieldErrors.email);
      document.getElementById('email')?.focus();
      return;
    }
    setLoading(true);
    try {
      setSentMessage(await requestPasswordReset({ email }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
      <h2 className="mb-2 text-base font-semibold text-zinc-900 dark:text-zinc-100">Reset your password</h2>

      {emailMode === 'disabled' ? (
        <Alert variant="warning">
          Password reset emails aren't set up on this server yet. Ask whoever runs it to configure email, or log in and change
          your password from Settings if you still know it.
        </Alert>
      ) : sentMessage ? (
        <div className="flex flex-col gap-3">
          <Alert variant="success">{sentMessage}</Alert>
          {emailMode === 'console' && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Development mode: no email is sent. The reset link is printed in the API server's log.
            </p>
          )}
        </div>
      ) : (
        <>
          <p className="mb-5 text-sm text-zinc-500 dark:text-zinc-400">Enter your email and we'll send you a reset link.</p>
          {error && (
            <div className="mb-4">
              <Alert>{error}</Alert>
            </div>
          )}
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <Field label="Email" htmlFor="email" required error={fieldError}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                error={fieldError}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldError('');
                }}
              />
            </Field>
            <Button type="submit" className="w-full" loading={loading} disabled={config.isPending}>
              Send reset link
            </Button>
          </form>
        </>
      )}

      <p className="mt-5 text-center text-sm text-zinc-500 dark:text-zinc-400">
        <Link to="/login" className="font-medium text-zinc-900 hover:underline dark:text-zinc-100">
          Back to log in
        </Link>
      </p>
    </div>
  );
}

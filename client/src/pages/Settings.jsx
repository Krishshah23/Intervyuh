import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, LogOut, Moon, Sun, Trash2 } from 'lucide-react';
import { useAuth } from '../context/auth';
import { useTheme } from '../context/theme';
import Card from '../components/Card';
import Button from '../components/Button';
import Alert from '../components/Alert';
import ConfirmDialog from '../components/ConfirmDialog';
import { Field, Input } from '../components/Field';
import { changePassword, deleteAccount, updateMe } from '../services/authService';
import { fetchExport } from '../services/configService';
import { LIMITS, schemas } from '../lib/schemas';
import { focusFirstError, validate } from '../lib/validate';
import { downloadCsv, downloadFile, interviewsToCsv } from '../utils/csv';
import { todayInputValue } from '../utils/format';

function Section({ title, description, children }) {
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{description}</p>}
      </div>
      {children}
    </Card>
  );
}

export default function Settings() {
  const { logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Settings</h1>

      <ProfileSection />
      <PasswordSection />

      <Section title="Appearance">
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{theme === 'dark' ? 'Dark' : 'Light'} mode</p>
          <Button variant="secondary" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            Switch to {theme === 'dark' ? 'light' : 'dark'}
          </Button>
        </div>
      </Section>

      <ExportSection />
      <DeleteAccountSection />

      <Button variant="secondary" onClick={logout} className="w-full">
        <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
      </Button>
    </div>
  );
}

function ProfileSection() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaved(false);
    const { fieldErrors, data } = validate(schemas.updateProfile, { name });
    if (fieldErrors) {
      setError(fieldErrors.name);
      return;
    }
    setSaving(true);
    try {
      updateUser(await updateMe(data));
      setSaved(true);
      setError('');
    } catch (err) {
      setError(err.fieldErrors?.name ?? err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Profile">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Field label="Name" htmlFor="name" error={error}>
          <Input
            id="name"
            autoComplete="name"
            maxLength={LIMITS.name}
            value={name}
            error={error}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
          />
        </Field>
        <div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Email</p>
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{user.email}</p>
        </div>
        <div className="flex items-center justify-end gap-3">
          {saved && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400" role="status">
              Saved
            </span>
          )}
          <Button type="submit" variant="secondary" loading={saving} disabled={name.trim() === user.name}>
            Save name
          </Button>
        </div>
      </form>
    </Section>
  );
}

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };

function PasswordSection() {
  const { startSession } = useAuth();
  const [form, setForm] = useState(EMPTY_PASSWORDS);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setDone(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const { fieldErrors } = validate(schemas.changePassword, form);
    if (fieldErrors) {
      setErrors(fieldErrors);
      focusFirstError(fieldErrors, ['currentPassword', 'newPassword', 'confirmPassword']);
      return;
    }
    setSaving(true);
    try {
      // Changing the password ends every other session; this one gets a new token.
      startSession(await changePassword(form));
      setForm(EMPTY_PASSWORDS);
      setDone(true);
    } catch (err) {
      if (Object.keys(err.fieldErrors ?? {}).length) {
        setErrors(err.fieldErrors);
        focusFirstError(err.fieldErrors, ['currentPassword', 'newPassword', 'confirmPassword']);
      } else {
        setError(err.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Password" description="Changing it signs you out on every other device.">
      {done && <Alert variant="success">Password changed.</Alert>}
      {error && <Alert>{error}</Alert>}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Field label="Current password" htmlFor="currentPassword" error={errors.currentPassword}>
          <Input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            value={form.currentPassword}
            error={errors.currentPassword}
            onChange={(e) => update('currentPassword', e.target.value)}
          />
        </Field>
        <Field label="New password" htmlFor="newPassword" error={errors.newPassword} hint={`At least ${LIMITS.passwordMin} characters`}>
          <Input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            value={form.newPassword}
            error={errors.newPassword}
            onChange={(e) => update('newPassword', e.target.value)}
          />
        </Field>
        <Field label="Confirm new password" htmlFor="confirmPassword" error={errors.confirmPassword}>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={form.confirmPassword}
            error={errors.confirmPassword}
            onChange={(e) => update('confirmPassword', e.target.value)}
          />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" variant="secondary" loading={saving}>
            Change password
          </Button>
        </div>
      </form>
    </Section>
  );
}

function ExportSection() {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function exportAs(format) {
    setBusy(format);
    setError('');
    try {
      const data = await fetchExport();
      const date = todayInputValue();
      if (format === 'json') {
        downloadFile(`interview-journal-${date}.json`, JSON.stringify(data, null, 2), 'application/json');
      } else {
        downloadCsv(`interviews-${date}.csv`, interviewsToCsv(data.interviews));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <Section
      title="Your data"
      description="Download everything: JSON has your interviews, applications and question bank; CSV has every interview."
    >
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => exportAs('json')} loading={busy === 'json'} disabled={Boolean(busy)}>
          <Download className="h-4 w-4" aria-hidden="true" /> Export JSON
        </Button>
        <Button variant="secondary" onClick={() => exportAs('csv')} loading={busy === 'csv'} disabled={Boolean(busy)}>
          <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
        </Button>
      </div>
    </Section>
  );
}

function DeleteAccountSection() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  function close() {
    setOpen(false);
    setPassword('');
    setError('');
  }

  async function handleDelete() {
    setDeleting(true);
    setError('');
    try {
      await deleteAccount({ password });
      logout();
      navigate('/login', { replace: true, state: { notice: 'Your account and all its data were deleted.' } });
    } catch (err) {
      setError(err.fieldErrors?.password ?? err.message);
      setDeleting(false);
    }
  }

  return (
    <Section title="Delete account" description="Permanently deletes your account, interviews, applications and question bank.">
      <div>
        <Button variant="danger" onClick={() => setOpen(true)}>
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete account
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        title="Delete your account?"
        description="Everything you've logged will be deleted. This can't be undone. Export your data first if you want a copy."
        confirmLabel="Delete everything"
        onConfirm={handleDelete}
        onCancel={close}
        loading={deleting}
        confirmDisabled={!password}
      >
        <Field label="Enter your password to confirm" htmlFor="deletePassword" error={error}>
          <Input
            id="deletePassword"
            type="password"
            autoComplete="current-password"
            value={password}
            error={error}
            onChange={(e) => {
              setPassword(e.target.value);
              setError('');
            }}
          />
        </Field>
      </ConfirmDialog>
    </Section>
  );
}

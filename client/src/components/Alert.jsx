import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react';

const STYLES = {
  error: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400',
  warning: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300',
  info: 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300',
};

const ICONS = { error: AlertCircle, success: CheckCircle2, warning: TriangleAlert, info: Info };

export default function Alert({ children, variant = 'error', action, className = '' }) {
  const Icon = ICONS[variant];
  // Errors interrupt screen readers; other notices are announced politely.
  const role = variant === 'error' ? 'alert' : 'status';
  return (
    <div role={role} className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${STYLES[variant]} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

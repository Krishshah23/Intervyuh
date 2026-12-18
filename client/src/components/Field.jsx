export function Field({ label, htmlFor, error, hint, required, children, className = '' }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={htmlFor} className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          {label}
          {required && (
            <span className="ml-0.5 text-red-500" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      {hint && !error && (
        <p id={htmlFor ? `${htmlFor}-hint` : undefined} className="text-xs text-zinc-500 dark:text-zinc-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

const baseInputClasses =
  'w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-zinc-400 dark:focus:ring-zinc-400';

const errorClasses = 'border-red-400 dark:border-red-500';

function a11yProps(id, error) {
  return {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error && id ? `${id}-error` : undefined,
  };
}

export function Input({ error, className = '', id, ...props }) {
  return (
    <input id={id} className={`${baseInputClasses} ${error ? errorClasses : ''} ${className}`} {...a11yProps(id, error)} {...props} />
  );
}

export function Textarea({ error, className = '', rows = 4, id, ...props }) {
  return (
    <textarea
      id={id}
      rows={rows}
      className={`${baseInputClasses} resize-y ${error ? errorClasses : ''} ${className}`}
      {...a11yProps(id, error)}
      {...props}
    />
  );
}

export function Select({ error, className = '', children, id, ...props }) {
  return (
    <select id={id} className={`${baseInputClasses} ${error ? errorClasses : ''} ${className}`} {...a11yProps(id, error)} {...props}>
      {children}
    </select>
  );
}

import { useEffect, useId, useRef } from 'react';

/**
 * A modal built on the native <dialog>, which gives focus trapping, Esc to
 * close and an inert background for free. Children only render while open, so
 * form state resets each time.
 */
export default function Modal({ open, onClose, title, description, children, className = '', dismissible = true }) {
  const ref = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  function handleCancel(event) {
    // Esc: let the parent decide (it may be mid-request).
    event.preventDefault();
    if (dismissible) onClose?.();
  }

  function handleClick(event) {
    // A click on the backdrop lands on the <dialog> element itself.
    if (event.target === ref.current && dismissible) onClose?.();
  }

  return (
    <dialog
      ref={ref}
      onCancel={handleCancel}
      onClick={handleClick}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className={`m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-lg backdrop:bg-black/40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 ${className}`}
    >
      {open && (
        <div className="p-6">
          <h2 id={titleId} className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              {description}
            </p>
          )}
          {children}
        </div>
      )}
    </dialog>
  );
}

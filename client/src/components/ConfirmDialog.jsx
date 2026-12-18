import Button from './Button';
import Modal from './Modal';

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'danger',
  onConfirm,
  onCancel,
  loading = false,
  confirmDisabled = false,
  children,
}) {
  function handleSubmit(event) {
    event.preventDefault();
    if (!loading && !confirmDisabled) onConfirm();
  }

  return (
    <Modal open={open} onClose={onCancel} title={title} description={description} dismissible={!loading}>
      <form onSubmit={handleSubmit}>
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-3">
          {/* showModal() focuses the first control: Cancel, or the first field when there is one. */}
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" variant={variant} loading={loading} disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

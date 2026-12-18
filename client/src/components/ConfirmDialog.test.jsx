import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ConfirmDialog from './ConfirmDialog';

function setup(props = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(<ConfirmDialog open title="Delete this?" description="Gone for good." confirmLabel="Delete" onConfirm={onConfirm} onCancel={onCancel} {...props} />);
  return { onConfirm, onCancel };
}

describe('ConfirmDialog', () => {
  it('renders nothing visible when closed', () => {
    render(<ConfirmDialog open={false} title="Hidden" onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.queryByText('Hidden')).toBeNull();
  });

  it('is an accessible dialog labelled by its title', () => {
    setup();
    const dialog = screen.getByRole('dialog', { name: 'Delete this?' });
    expect(dialog).toHaveAccessibleDescription('Gone for good.');
  });

  it('confirms and cancels', async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = setup();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape', () => {
    const { onCancel } = setup();
    // Pressing Esc on a modal <dialog> fires a "cancel" event.
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("can't be dismissed while the action is running", () => {
    const { onCancel, onConfirm } = setup({ loading: true });
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    fireEvent.submit(screen.getByRole('button', { name: 'Delete' }).closest('form'));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

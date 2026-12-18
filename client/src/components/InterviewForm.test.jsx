import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import InterviewForm from './InterviewForm';
import { ApiError } from '../services/api';
import { renderWithProviders } from '../test/utils';

vi.mock('../services/applicationService', () => ({
  fetchApplications: vi.fn(async () => [{ _id: 'a1', company: 'Acme Corp', role: 'Backend Developer' }]),
}));

function renderForm(props = {}) {
  const onSubmit = vi.fn(async () => {});
  renderWithProviders(<InterviewForm onSubmit={onSubmit} {...props} />);
  return { onSubmit, user: userEvent.setup() };
}

async function fillDetails(user, { date = '2026-01-15' } = {}) {
  await user.type(screen.getByLabelText(/Company/), 'Acme Corp');
  await user.type(screen.getByLabelText(/^Role/), 'Backend Developer');
  await user.type(screen.getByLabelText(/Date/), date);
  await user.selectOptions(screen.getByLabelText(/Round/), 'Technical');
}

describe('InterviewForm', () => {
  it('shows an error next to each missing field and focuses the first one', async () => {
    const { onSubmit, user } = renderForm();
    await user.click(screen.getByRole('button', { name: 'Save Interview' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Please enter the company name.')).toBeInTheDocument();
    expect(screen.getByText('Please enter the role.')).toBeInTheDocument();
    expect(screen.getByText('Please select a date.')).toBeInTheDocument();
    expect(screen.getByText('Please select the interview round.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Company/)).toHaveFocus();
    expect(screen.getByLabelText(/Company/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('clears a field error as soon as the field is edited', async () => {
    const { user } = renderForm();
    await user.click(screen.getByRole('button', { name: 'Save Interview' }));
    await user.type(screen.getByLabelText(/Company/), 'A');
    expect(screen.queryByText('Please enter the company name.')).toBeNull();
  });

  it('submits a completed interview with its rating and reflection', async () => {
    const { onSubmit, user } = renderForm();
    await fillDetails(user);
    await user.type(screen.getByLabelText('Key learning'), 'Prepare system design.');
    await user.click(screen.getByRole('button', { name: 'Save Interview' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      company: 'Acme Corp',
      role: 'Backend Developer',
      date: '2026-01-15',
      round: 'Technical',
      status: 'Completed',
      result: 'Pending',
      rating: 5,
      keyLearning: 'Prepare system design.',
    });
  });

  it('rejects a future date for an interview that already happened', async () => {
    const { onSubmit, user } = renderForm();
    await fillDetails(user, { date: '2099-01-01' });
    await user.click(screen.getByRole('button', { name: 'Save Interview' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/That date is in the future/)).toBeInTheDocument();
  });

  it('saves an upcoming interview without a rating or reflection', async () => {
    const { onSubmit, user } = renderForm();
    await user.click(screen.getByText("It's coming up"));
    expect(screen.queryByLabelText('Overall rating')).toBeNull();
    expect(screen.queryByLabelText('Key learning')).toBeNull();

    await fillDetails(user, { date: '2099-01-01' });
    await user.click(screen.getByRole('button', { name: 'Save Interview' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toEqual({
      company: 'Acme Corp',
      role: 'Backend Developer',
      date: '2099-01-01',
      round: 'Technical',
      status: 'Scheduled',
      rating: null,
    });
  });

  it('shows field errors sent back by the server', async () => {
    const onSubmit = vi.fn(async () => {
      throw new ApiError('Invalid', { status: 400, fieldErrors: { company: 'Company name is too long.' } });
    });
    const user = userEvent.setup();
    renderWithProviders(<InterviewForm onSubmit={onSubmit} />);
    await fillDetails(user);
    await user.click(screen.getByRole('button', { name: 'Save Interview' }));
    expect(await screen.findByText('Company name is too long.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Interview' })).toBeEnabled();
  });

  it('suggests companies already in the journal', async () => {
    renderForm();
    await waitFor(() => expect(document.querySelector('#company-suggestions option[value="Acme Corp"]')).not.toBeNull());
  });

  it('offers to restore an autosaved draft', async () => {
    localStorage.setItem('draft:u1:interview:new', JSON.stringify({ values: { company: 'Draft Co' }, savedAt: Date.now() - 60000 }));
    const { user } = renderForm({ draftKey: 'u1:interview:new' });
    expect(screen.getByText(/unsaved changes from 1 minute ago/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Restore' }));
    expect(screen.getByLabelText(/Company/)).toHaveValue('Draft Co');
    expect(screen.queryByText(/unsaved changes/)).toBeNull();
  });
});

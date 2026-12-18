import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, CheckCircle2 } from 'lucide-react';
import InterviewForm from '../components/InterviewForm';
import Button, { ButtonLink } from '../components/Button';
import { useAuth } from '../context/auth';
import { useCreateInterview } from '../hooks/queries';
import { ROUND_OPTIONS } from '../utils/constants';

/** Remounts on every visit to /interviews/new, so "Add" always opens a fresh form. */
export default function AddInterview() {
  const location = useLocation();
  return <AddInterviewForm key={location.key} />;
}

function AddInterviewForm() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const createInterview = useCreateInterview();
  const [saved, setSaved] = useState(null);

  // Prefill from links like "Add a round" on an application page.
  const initialValues = useMemo(() => {
    const values = {};
    const company = searchParams.get('company');
    const role = searchParams.get('role');
    const round = searchParams.get('round');
    if (company) values.company = company;
    if (role) values.role = role;
    if (round && ROUND_OPTIONS.includes(round)) values.round = round;
    if (searchParams.get('status') === 'Scheduled') values.status = 'Scheduled';
    return values;
  }, [searchParams]);

  const prefilled = Object.keys(initialValues).length > 0;

  if (saved) {
    const scheduled = saved.status === 'Scheduled';
    const Icon = scheduled ? CalendarClock : CheckCircle2;
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center" role="status">
        <Icon className="h-10 w-10 text-emerald-500" strokeWidth={1.5} aria-hidden="true" />
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          {scheduled ? 'Upcoming interview saved.' : 'Interview saved.'}
        </h1>
        {scheduled && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Its prep page has a checklist, your past learnings and questions to practise.
          </p>
        )}
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Button variant="secondary" onClick={() => navigate('/interviews/new', { replace: true })}>
            Add another
          </Button>
          <ButtonLink to={`/interviews/${saved._id}`}>{scheduled ? 'Open prep page' : 'View interview'}</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-xl font-semibold text-zinc-900 dark:text-zinc-100">Add interview</h1>
      <InterviewForm
        initialValues={initialValues}
        // A prefilled form shouldn't offer to restore an unrelated draft.
        draftKey={prefilled ? null : `${user.id}:interview:new`}
        onSubmit={async (payload) => setSaved(await createInterview.mutateAsync(payload))}
        submitLabel="Save interview"
      />
    </div>
  );
}

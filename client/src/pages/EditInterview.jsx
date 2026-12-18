import { useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import InterviewForm from '../components/InterviewForm';
import Skeleton from '../components/Skeleton';
import QueryError from '../components/QueryError';
import { useAuth } from '../context/auth';
import { useInterview, useUpdateInterview } from '../hooks/queries';
import { interviewToForm } from '../utils/interviewForm';

export default function EditInterview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const { data, error, refetch, isFetching } = useInterview(id);
  const updateInterview = useUpdateInterview(id);

  const interview = data?.interview;
  // ?complete=1 comes from "Log how it went" on an upcoming interview.
  const completing = searchParams.get('complete') === '1' && interview?.status === 'Scheduled';
  const initialValues = useMemo(
    () => (interview ? interviewToForm(interview, { complete: completing }) : null),
    // Only on first load: a background refetch must not reset what's being typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [interview?._id, completing]
  );

  if (error && !interview) return <QueryError error={error} onRetry={refetch} retrying={isFetching} />;
  if (!initialValues) return <Skeleton className="mx-auto h-96 max-w-3xl" />;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to={`/interviews/${id}`}
        className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
      </Link>
      <h1 className="mb-1 text-xl font-semibold text-zinc-900 dark:text-zinc-100">
        {completing ? 'How did it go?' : 'Edit interview'}
      </h1>
      <p className="mb-6 text-sm text-zinc-500 dark:text-zinc-400">
        {interview.company} · {interview.role}
      </p>
      <InterviewForm
        initialValues={initialValues}
        draftKey={`${user.id}:interview:${id}`}
        onSubmit={async (payload) => {
          await updateInterview.mutateAsync(payload);
          navigate(`/interviews/${id}`);
        }}
        onCancel={() => navigate(`/interviews/${id}`)}
        submitLabel={completing ? 'Save reflection' : 'Save changes'}
      />
    </div>
  );
}

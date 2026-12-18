import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookMarked, ClipboardPen, FileText, Pencil, Trash2 } from 'lucide-react';
import Card from '../components/Card';
import Badge, { InterviewBadge } from '../components/Badge';
import Button, { ButtonLink } from '../components/Button';
import Skeleton from '../components/Skeleton';
import Alert from '../components/Alert';
import QueryError from '../components/QueryError';
import ConfirmDialog from '../components/ConfirmDialog';
import AnalysisCard from '../components/AnalysisCard';
import PreInterviewChecklist from '../components/PreInterviewChecklist';
import { useApplication, useDeleteInterview, useInsights, useInterview } from '../hooks/queries';
import { daysFromToday, formatDate, formatRating, relativeDay } from '../utils/format';
import { REFLECTION_SECTIONS, SOURCE_LABELS } from '../utils/constants';

export default function InterviewDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, isPending, refetch, isFetching } = useInterview(id);
  const deleteInterview = useDeleteInterview();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (isPending) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <BackLink />
        <QueryError error={error} onRetry={error.status === 404 ? undefined : refetch} retrying={isFetching} />
      </div>
    );
  }

  const { interview, detectedWeaknesses, detectionSource, questions } = data;
  const scheduled = interview.status === 'Scheduled';
  const days = daysFromToday(interview.date);
  const isPast = days !== null && days < 0;

  async function handleDelete() {
    await deleteInterview.mutateAsync(id).then(
      () => navigate('/interviews', { replace: true }),
      () => setConfirmOpen(false)
    );
  }

  return (
    <div className={`mx-auto flex flex-col gap-6 ${scheduled ? 'max-w-5xl' : 'max-w-3xl'}`}>
      <BackLink />

      {deleteInterview.isError && <Alert>{deleteInterview.error.message}</Alert>}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{interview.company}</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {interview.role} · {interview.round}
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {formatDate(interview.date)}
              {scheduled && ` · ${relativeDay(interview.date)}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!scheduled && (
              <span className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{formatRating(interview.rating)}</span>
            )}
            <InterviewBadge interview={interview} isPast={isPast} />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
          {scheduled && (
            <ButtonLink to={`/interviews/${id}/edit?complete=1`} size="sm">
              <ClipboardPen className="h-4 w-4" aria-hidden="true" /> Log how it went
            </ButtonLink>
          )}
          <ButtonLink to={`/interviews/${id}/edit`} variant="secondary" size="sm">
            <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
          </ButtonLink>
          {interview.applicationId && (
            <ButtonLink to={`/applications/${interview.applicationId}`} variant="secondary" size="sm">
              <FileText className="h-4 w-4" aria-hidden="true" /> {scheduled ? 'Job description & prep' : 'All rounds'}
            </ButtonLink>
          )}
          <Button variant="danger-ghost" size="sm" className="ml-auto" onClick={() => setConfirmOpen(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
          </Button>
        </div>
      </Card>

      {scheduled ? (
        <PrepView interview={interview} isPast={isPast} />
      ) : (
        <CompletedView
          interview={interview}
          detectedWeaknesses={detectedWeaknesses}
          detectionSource={detectionSource}
          questions={questions}
        />
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Delete this interview?"
        description="Its reflection and any questions it added to your question bank will be deleted. This can't be undone."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
        loading={deleteInterview.isPending}
      />
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/interviews"
      className="inline-flex w-fit items-center gap-1 text-sm text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to interviews
    </Link>
  );
}

function CompletedView({ interview, detectedWeaknesses, detectionSource, questions }) {
  const sections = REFLECTION_SECTIONS.filter(({ key }) => interview[key]?.trim());
  return (
    <>
      <AnalysisCard interview={interview} detectedWeaknesses={detectedWeaknesses} detectionSource={detectionSource} />

      {sections.length === 0 ? (
        <Card>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No reflection yet.{' '}
            <Link to={`/interviews/${interview._id}/edit`} className="font-medium text-zinc-900 underline dark:text-zinc-100">
              Add one
            </Link>{' '}
            while you still remember the details.
          </p>
        </Card>
      ) : (
        sections.map(({ key, label }) => (
          <Card key={key}>
            <h2 className="mb-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{label}</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{interview[key]}</p>
          </Card>
        ))
      )}

      {questions.length > 0 && (
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">In your question bank</h2>
            <Link to="/questions" className="text-xs font-medium text-zinc-500 hover:underline dark:text-zinc-400">
              Practise
            </Link>
          </div>
          <ul className="flex flex-col gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            {questions.map((q) => (
              <li key={q._id} className="flex items-start gap-2">
                <BookMarked className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
                <span>{q.text}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function PrepView({ interview, isPast }) {
  const insights = useInsights();
  const application = useApplication(interview.applicationId);
  const prepQuestions = application.data?.questions ?? [];
  const learnings = insights.data?.previousLearnings ?? [];
  const weaknesses = insights.data?.recurringWeaknesses ?? [];
  const dueCount = insights.data?.stats?.dueQuestions ?? 0;

  return (
    <>
      {isPast && (
        <Alert
          variant="warning"
          action={
            <ButtonLink to={`/interviews/${interview._id}/edit?complete=1`} size="sm">
              Log it now
            </ButtonLink>
          }
        >
          This interview has happened. Write down how it went while it's fresh.
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Questions to prepare</h2>
              {interview.applicationId && (
                <Link
                  to={`/applications/${interview.applicationId}`}
                  className="text-xs font-medium text-zinc-500 hover:underline dark:text-zinc-400"
                >
                  {application.data?.application?.hasJobDescription ? 'Generate more from the JD' : 'Paste the JD to generate some'}
                </Link>
              )}
            </div>
            {application.isLoading ? (
              <Skeleton className="h-20" />
            ) : prepQuestions.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No questions for this role yet. Paste the job description on the application page to get likely questions.
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {prepQuestions.slice(0, 12).map((q) => (
                  <li key={q._id} className="text-sm">
                    <p className="text-zinc-800 dark:text-zinc-200">{q.text}</p>
                    <div className="mt-1 flex gap-2">
                      <Badge tone="neutral">{SOURCE_LABELS[q.source] ?? q.source}</Badge>
                      {q.topic && <Badge tone="neutral">{q.topic}</Badge>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {dueCount > 0 && (
              <p className="mt-4 border-t border-zinc-100 pt-3 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                {dueCount} question{dueCount === 1 ? ' is' : 's are'} due for review in your bank.{' '}
                <Link to="/questions" className="font-medium text-zinc-900 underline dark:text-zinc-100">
                  Review now
                </Link>
              </p>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Learn from your previous interviews</h2>
            {insights.isPending ? (
              <Skeleton className="h-20" />
            ) : learnings.length === 0 && weaknesses.length === 0 ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Once you've reflected on a few interviews, your key learnings will show up here before each new one.
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {weaknesses.length > 0 && (
                  <div>
                    <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-zinc-400">Recurring weaknesses</h3>
                    <div className="flex flex-wrap gap-2">
                      {weaknesses.slice(0, 5).map((w) => (
                        <Badge key={w.category} tone="neutral">
                          {w.category} · {w.count}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                {learnings.length > 0 && (
                  <ul className="flex flex-col gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                    {learnings.map((note, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-zinc-300 dark:text-zinc-600" aria-hidden="true">
                          ·
                        </span>
                        <span>
                          {note.text}{' '}
                          <Link to={`/interviews/${note.interviewId}`} className="text-xs text-zinc-400 hover:underline">
                            ({note.company})
                          </Link>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Card>
        </div>

        <PreInterviewChecklist interview={interview} />
      </div>
    </>
  );
}

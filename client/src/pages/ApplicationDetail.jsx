import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookMarked, CalendarPlus, Sparkles } from 'lucide-react';
import Card from '../components/Card';
import Badge, { InterviewBadge } from '../components/Badge';
import Button, { ButtonLink } from '../components/Button';
import Alert from '../components/Alert';
import Skeleton from '../components/Skeleton';
import QueryError from '../components/QueryError';
import { Field, Textarea } from '../components/Field';
import { useAiEnabled, useApplication, useGeneratePrepQuestions, useUpdateApplication } from '../hooks/queries';
import { LIMITS, SOURCE_LABELS } from '../utils/constants';
import { daysFromToday, formatDate, formatRating } from '../utils/format';

export default function ApplicationDetail() {
  const { id } = useParams();
  const { data, error, isPending, isFetching, refetch } = useApplication(id);

  if (isPending) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (error && !data) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <BackLink />
        <QueryError error={error} onRetry={error.status === 404 ? undefined : refetch} retrying={isFetching} />
      </div>
    );
  }

  const { application, questions } = data;
  const addRoundUrl = `/interviews/new?${new URLSearchParams({
    company: application.company,
    role: application.role,
    status: 'Scheduled',
  })}`;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <BackLink />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">{application.company}</h1>
            <Badge>{application.status}</Badge>
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{application.role}</p>
        </div>
        <ButtonLink to={addRoundUrl}>
          <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Add a round
        </ButtonLink>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Rounds</h2>
          <ol className="relative flex flex-col gap-4 border-l border-zinc-200 pl-5 dark:border-zinc-800">
            {application.rounds.map((round) => {
              const days = daysFromToday(round.date);
              return (
                <li key={round._id} className="relative">
                  <span
                    className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-zinc-950 ${
                      round.status === 'Scheduled' ? 'bg-violet-400' : 'bg-zinc-900 dark:bg-zinc-100'
                    }`}
                    aria-hidden="true"
                  />
                  <Link to={`/interviews/${round._id}`} className="group block">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-zinc-900 group-hover:underline dark:text-zinc-100">{round.round}</p>
                      <InterviewBadge interview={round} isPast={days !== null && days < 0} />
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {formatDate(round.date)}
                      {round.status === 'Completed' && ` · ${formatRating(round.rating)}`}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ol>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-3">
          <JobDescriptionCard application={application} />
          <PrepQuestionsCard application={application} questions={questions} />
        </div>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/interviews?view=applications"
      className="inline-flex w-fit items-center gap-1 text-sm text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All applications
    </Link>
  );
}

function JobDescriptionCard({ application }) {
  const saved = application.jobDescription ?? '';
  const [text, setText] = useState(saved);
  const update = useUpdateApplication(application._id);
  const [justSaved, setJustSaved] = useState(false);

  const dirty = text !== saved;

  async function handleSave(e) {
    e.preventDefault();
    setJustSaved(false);
    try {
      await update.mutateAsync({ jobDescription: text });
      setJustSaved(true);
    } catch {
      // shown below
    }
  }

  return (
    <Card>
      <form onSubmit={handleSave} className="flex flex-col gap-3">
        <Field
          label="Job description"
          htmlFor="jobDescription"
          error={update.error?.fieldErrors?.jobDescription}
          hint="Paste the posting. It's used to suggest questions you're likely to be asked."
        >
          <Textarea
            id="jobDescription"
            rows={8}
            maxLength={LIMITS.jobDescription}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setJustSaved(false);
            }}
            placeholder="Paste the job description here"
          />
        </Field>
        {update.isError && !update.error.fieldErrors?.jobDescription && <Alert>{update.error.message}</Alert>}
        <div className="flex items-center justify-end gap-3">
          {justSaved && !dirty && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400" role="status">
              Saved
            </span>
          )}
          <Button type="submit" variant="secondary" size="sm" loading={update.isPending} disabled={!dirty}>
            Save
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PrepQuestionsCard({ application, questions }) {
  const aiEnabled = useAiEnabled();
  const generate = useGeneratePrepQuestions(application._id);

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Questions for this role</h2>
        {aiEnabled && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => generate.mutate()}
            loading={generate.isPending}
            disabled={!application.hasJobDescription}
            title={application.hasJobDescription ? undefined : 'Save a job description first'}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Suggest questions from the JD
          </Button>
        )}
      </div>

      {generate.isPending && (
        <p className="mb-3 text-sm text-zinc-500 dark:text-zinc-400" role="status">
          Claude is reading the job description. This can take up to a minute.
        </p>
      )}
      {generate.isError && (
        <div className="mb-3">
          <Alert>{generate.error.message}</Alert>
        </div>
      )}
      {generate.isSuccess && (
        <div className="mb-3">
          <Alert variant="success">
            Added {generate.data.questions.length} question{generate.data.questions.length === 1 ? '' : 's'} to your bank
            {generate.data.skipped ? ` (${generate.data.skipped} you already had were skipped)` : ''}.
          </Alert>
        </div>
      )}

      {questions.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {aiEnabled
            ? 'None yet. Save the job description and let Claude suggest likely questions, or add your own in the question bank.'
            : "None yet. Questions you couldn't answer in these rounds will show up here, and you can add your own in the question bank."}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {questions.map((q) => (
            <li key={q._id} className="flex items-start gap-2 text-sm">
              <BookMarked className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-zinc-800 dark:text-zinc-200">{q.text}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge tone="neutral">{SOURCE_LABELS[q.source] ?? q.source}</Badge>
                  {q.topic && <Badge tone="neutral">{q.topic}</Badge>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {questions.length > 0 && (
        <Link to="/questions" className="mt-4 inline-block text-xs font-medium text-zinc-500 hover:underline dark:text-zinc-400">
          Practise in the question bank
        </Link>
      )}
    </Card>
  );
}

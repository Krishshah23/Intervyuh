import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BookMarked, CheckCircle2, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Alert from '../components/Alert';
import Skeleton from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import QueryError from '../components/QueryError';
import ConfirmDialog from '../components/ConfirmDialog';
import QuestionFormModal from '../components/QuestionFormModal';
import { Select } from '../components/Field';
import {
  useAiEnabled,
  useCreateQuestion,
  useDeleteQuestion,
  useGenerateModelAnswer,
  useQuestions,
  useReviewQuestion,
  useUpdateQuestion,
} from '../hooks/queries';
import { QUESTION_SOURCES, SOURCE_LABELS } from '../utils/constants';
import { formatInterval, relativeDay, timeAgo } from '../utils/format';

const GRADES = [
  { grade: 'again', label: 'Again', key: '1', hint: "Didn't know it" },
  { grade: 'hard', label: 'Hard', key: '2', hint: 'Struggled' },
  { grade: 'good', label: 'Good', key: '3', hint: 'Got it' },
  { grade: 'easy', label: 'Easy', key: '4', hint: 'Too easy' },
];

export default function Questions() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'all' ? 'all' : 'review';
  const [adding, setAdding] = useState(false);
  const createQuestion = useCreateQuestion();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Question bank</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Questions you couldn't answer, plus prep questions. Review them until they stick.
          </p>
        </div>
        <Button onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Add question
        </Button>
      </div>

      <div role="tablist" aria-label="Question bank view" className="inline-flex w-fit rounded-lg border border-zinc-200 p-0.5 dark:border-zinc-800">
        {[
          ['review', 'Review'],
          ['all', 'All questions'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setSearchParams(value === 'review' ? {} : { tab: value }, { replace: true })}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === value
                ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'review' ? <ReviewTab onShowAll={() => setSearchParams({ tab: 'all' }, { replace: true })} /> : <AllQuestionsTab />}

      <QuestionFormModal
        open={adding}
        question={null}
        onClose={() => setAdding(false)}
        onSubmit={(data) => createQuestion.mutateAsync(data)}
      />
    </div>
  );
}

// ---- Review (spaced repetition) ----

function ReviewTab({ onShowAll }) {
  const queryClient = useQueryClient();
  const due = useQuestions({ due: 'true' });
  // The cards for this session, fixed when it starts so it isn't reshuffled mid-way.
  const [session, setSession] = useState(null);

  function endSession() {
    setSession(null);
    queryClient.invalidateQueries({ queryKey: ['questions'] });
  }

  if (session) return <ReviewSession initialCards={session} onDone={endSession} />;

  if (due.isPending) return <Skeleton className="h-48" />;
  if (due.error) return <QueryError error={due.error} onRetry={due.refetch} retrying={due.isFetching} />;

  const { questions, dueCount, total } = due.data;

  if (total === 0) {
    return (
      <EmptyState
        icon={BookMarked}
        title="Your question bank is empty."
        description="Questions you list under “Questions I couldn't answer” in a reflection land here automatically. You can also add your own."
      />
    );
  }

  if (dueCount === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="All caught up."
        description={`Nothing is due for review. You have ${total} question${total === 1 ? '' : 's'} in your bank.`}
        action={
          <Button variant="secondary" className="mt-2" onClick={onShowAll}>
            Browse all questions
          </Button>
        }
      />
    );
  }

  return (
    <Card className="flex flex-col items-center gap-3 py-10 text-center">
      <p className="text-3xl font-semibold text-zinc-900 dark:text-zinc-100">{dueCount}</p>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">question{dueCount === 1 ? '' : 's'} due for review</p>
      <Button className="mt-2" onClick={() => setSession(questions)}>
        Start review
      </Button>
      <p className="text-xs text-zinc-400">Try to answer out loud before revealing. Shortcuts: Space to reveal, 1–4 to grade.</p>
    </Card>
  );
}

function ReviewSession({ initialCards, onDone }) {
  const [queue, setQueue] = useState(initialCards);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const review = useReviewQuestion();
  const generate = useGenerateModelAnswer();
  const aiEnabled = useAiEnabled();

  const card = queue[index];
  const finished = index >= queue.length;

  const grade = useCallback(
    async (value) => {
      if (!card || review.isPending) return;
      try {
        await review.mutateAsync({ id: card._id, grade: value });
      } catch {
        return; // error shown below; stay on this card
      }
      setReviewed((n) => n + 1);
      // "Again" comes back at the end of this session.
      if (value === 'again') setQueue((q) => [...q, card]);
      setIndex((i) => i + 1);
      setRevealed(false);
      generate.reset();
    },
    [card, review, generate]
  );

  useEffect(() => {
    if (finished) return undefined;
    function onKey(event) {
      const target = event.target;
      if (target.closest?.('input, textarea, select, dialog')) return;
      if (event.key === ' ' && !revealed) {
        // Space on a focused button or link should press that instead.
        if (target.closest?.('button, a')) return;
        event.preventDefault();
        setRevealed(true);
      } else if (revealed) {
        const match = GRADES.find((g) => g.key === event.key);
        if (match) grade(match.grade);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finished, revealed, grade]);

  if (finished) {
    return (
      <Card className="flex flex-col items-center gap-3 py-10 text-center" role="status">
        <CheckCircle2 className="h-8 w-8 text-emerald-500" aria-hidden="true" />
        <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">Session complete</p>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          You reviewed {reviewed} card{reviewed === 1 ? '' : 's'}.
        </p>
        <Button className="mt-2" onClick={onDone}>
          Done
        </Button>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
        <span>
          Card {index + 1} of {queue.length}
        </span>
        <button type="button" onClick={onDone} className="hover:underline">
          End session
        </button>
      </div>

      <Card className="flex flex-col gap-5">
        <div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <Badge tone="neutral">{SOURCE_LABELS[card.source] ?? card.source}</Badge>
            {card.topic && <Badge tone="neutral">{card.topic}</Badge>}
            {card.applicationId?.company && <Badge tone="neutral">{card.applicationId.company}</Badge>}
          </div>
          <p className="text-lg font-medium text-zinc-900 dark:text-zinc-100">{card.text}</p>
        </div>

        {!revealed ? (
          <Button variant="secondary" onClick={() => setRevealed(true)} className="w-fit">
            Show answer
          </Button>
        ) : (
          <div className="flex flex-col gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <AnswerBlock title="My answer" text={card.myAnswer} empty="You haven't written an answer yet. Add one from “All questions”." />
            {card.modelAnswer ? (
              <AnswerBlock title="Model answer" text={card.modelAnswer} />
            ) : (
              aiEnabled && (
                <div>
                  <Button size="sm" variant="secondary" onClick={() =>
                      generate.mutate(card._id, {
                        // Keep the answer on this card (and its repeat, if graded "Again").
                        onSuccess: (updated) =>
                          setQueue((list) => list.map((c) => (c._id === updated._id ? { ...c, modelAnswer: updated.modelAnswer } : c))),
                      })
                    }
                    loading={generate.isPending}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Get a model answer
                  </Button>
                  {generate.isError && <p className="mt-2 text-xs text-red-600 dark:text-red-400">{generate.error.message}</p>}
                </div>
              )
            )}
          </div>
        )}
      </Card>

      {review.isError && <Alert>{review.error.message}</Alert>}

      {revealed && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="How well did you know it?">
          {GRADES.map(({ grade: value, label, key, hint }) => (
            <Button
              key={value}
              variant={value === 'good' ? 'primary' : 'secondary'}
              onClick={() => grade(value)}
              disabled={review.isPending}
              className="flex-col gap-0.5 py-2.5"
              aria-keyshortcuts={key}
            >
              <span>{label}</span>
              <span className="text-xs font-normal opacity-70">
                {hint} · {intervalLabel(card.nextIntervals?.[value])}
              </span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

// The server reports 0 days for "Again": the card comes back in 10 minutes.
function intervalLabel(days) {
  return days === 0 ? '10 min' : formatInterval(days);
}

function AnswerBlock({ title, text, empty }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-400">{title}</h3>
      {text?.trim() ? (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{text}</p>
      ) : (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{empty}</p>
      )}
    </div>
  );
}

// ---- All questions ----

function AllQuestionsTab() {
  const [source, setSource] = useState('');
  const params = useMemo(() => (source ? { source } : {}), [source]);
  const { data, error, isPending, isFetching, isPlaceholderData, refetch } = useQuestions(params);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const updateQuestion = useUpdateQuestion();
  const deleteQuestion = useDeleteQuestion();

  return (
    <div className="flex flex-col gap-4">
      <Select aria-label="Filter by source" className="sm:w-56" value={source} onChange={(e) => setSource(e.target.value)}>
        <option value="">All sources</option>
        {QUESTION_SOURCES.map((s) => (
          <option key={s} value={s}>
            {SOURCE_LABELS[s]}
          </option>
        ))}
      </Select>

      {deleteQuestion.isError && <Alert>{deleteQuestion.error.message}</Alert>}

      {isPending ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : error && !data ? (
        <QueryError error={error} onRetry={refetch} retrying={isFetching} />
      ) : data.questions.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title={source ? 'No questions from this source.' : 'Your question bank is empty.'}
          description="Questions you list under “Questions I couldn't answer” in a reflection are added automatically."
        />
      ) : (
        <ul className={`flex flex-col gap-3 ${isPlaceholderData ? 'opacity-60' : ''}`}>
          {data.questions.map((q) => (
            <QuestionItem key={q._id} question={q} onEdit={() => setEditing(q)} onDelete={() => setDeleting(q)} />
          ))}
        </ul>
      )}

      <QuestionFormModal
        open={Boolean(editing)}
        question={editing}
        onClose={() => setEditing(null)}
        onSubmit={(payload) => updateQuestion.mutateAsync({ id: editing._id, ...payload })}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this question?"
        description={
          deleting?.source === 'unanswered'
            ? "It won't be added back, even if the reflection it came from still lists it."
            : 'Its answer and review history will be deleted.'
        }
        confirmLabel="Delete"
        loading={deleteQuestion.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleteQuestion.mutateAsync(deleting._id).then(() => setDeleting(null), () => setDeleting(null))}
      />
    </div>
  );
}

function QuestionItem({ question, onEdit, onDelete }) {
  const aiEnabled = useAiEnabled();
  const generate = useGenerateModelAnswer();
  const [showAnswers, setShowAnswers] = useState(false);
  const due = new Date(question.dueAt) <= new Date();
  const hasAnswers = question.myAnswer?.trim() || question.modelAnswer?.trim();

  return (
    <li>
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{question.text}</p>
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="sm" onClick={onEdit} aria-label="Edit question" className="px-2">
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Button variant="ghost" size="sm" onClick={onDelete} aria-label="Delete question" className="px-2">
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          <Badge tone="neutral">{SOURCE_LABELS[question.source] ?? question.source}</Badge>
          {question.topic && <Badge tone="neutral">{question.topic}</Badge>}
          {question.applicationId?._id && (
            <Link to={`/applications/${question.applicationId._id}`} className="hover:underline">
              {question.applicationId.company} · {question.applicationId.role}
            </Link>
          )}
          <span className="ml-auto">
            {due ? 'Due now' : `Next review ${relativeDay(question.dueAt)}`}
            {question.reviewCount > 0 && ` · reviewed ${question.reviewCount}×`}
            {question.lastReviewedAt && `, last ${timeAgo(question.lastReviewedAt)}`}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {hasAnswers && (
            <Button variant="ghost" size="sm" onClick={() => setShowAnswers((s) => !s)} aria-expanded={showAnswers}>
              {showAnswers ? 'Hide answers' : 'Show answers'}
            </Button>
          )}
          {aiEnabled && !question.modelAnswer && (
            <Button variant="ghost" size="sm" onClick={() => generate.mutate(question._id, { onSuccess: () => setShowAnswers(true) })} loading={generate.isPending}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Model answer
            </Button>
          )}
        </div>
        {generate.isError && <p className="text-xs text-red-600 dark:text-red-400">{generate.error.message}</p>}

        {showAnswers && (
          <div className="flex flex-col gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            {question.myAnswer?.trim() && <AnswerBlock title="My answer" text={question.myAnswer} />}
            {question.modelAnswer?.trim() && <AnswerBlock title="Model answer" text={question.modelAnswer} />}
          </div>
        )}
      </Card>
    </li>
  );
}

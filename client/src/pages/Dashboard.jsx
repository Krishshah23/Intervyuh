import { Link } from 'react-router-dom';
import { BookOpen, CalendarClock, Plus, Sparkles, Target } from 'lucide-react';
import { useInsights, useInterviews } from '../hooks/queries';
import { useAuth } from '../context/auth';
import { ButtonLink } from '../components/Button';
import Card from '../components/Card';
import Skeleton from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import InterviewRow from '../components/InterviewRow';
import QueryError from '../components/QueryError';
import InsightAlerts from '../components/InsightAlerts';

const UPCOMING_QUERY = { status: 'Scheduled', sort: 'soonest', limit: 5 };
const RECENT_QUERY = { status: 'Completed', sort: 'newest', limit: 5 };

function StatCard({ label, value, to }) {
  const content = (
    <>
      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
      <p className="mt-1 truncate text-2xl font-semibold text-zinc-900 dark:text-zinc-100">{value}</p>
    </>
  );
  if (to) {
    return (
      <Link
        to={to}
        className="rounded-xl border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/40 dark:hover:border-zinc-700"
      >
        {content}
      </Link>
    );
  }
  return <Card className="p-4">{content}</Card>;
}

export default function Dashboard() {
  const insights = useInsights();
  const upcoming = useInterviews(UPCOMING_QUERY);
  const recent = useInterviews(RECENT_QUERY);

  if (insights.isPending) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  // An error is not the same as "no interviews yet".
  if (insights.isError) {
    return (
      <div className="flex flex-col gap-6">
        <DashboardHeader />
        <QueryError error={insights.error} onRetry={insights.refetch} retrying={insights.isFetching} />
      </div>
    );
  }

  const { stats, alerts, quickInsight, improvementFocus } = insights.data;

  if (stats.completedCount + stats.scheduledCount === 0) {
    return (
      <div className="flex flex-col gap-6">
        <DashboardHeader />
        <EmptyState
          icon={BookOpen}
          title="Your interview journey starts here."
          description="Log an interview you've had, or add one that's coming up to get a prep page."
          action={
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <ButtonLink to="/interviews/new?status=Scheduled" variant="secondary">
                <CalendarClock className="h-4 w-4" aria-hidden="true" /> Add upcoming
              </ButtonLink>
              <ButtonLink to="/interviews/new">
                <Plus className="h-4 w-4" aria-hidden="true" /> Log an interview
              </ButtonLink>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <DashboardHeader />

      <InsightAlerts alerts={alerts} />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <StatCard label="Interviews done" value={stats.completedCount} />
        <StatCard label="Upcoming" value={stats.upcomingCount} />
        <StatCard label="Selected" value={stats.selected} />
        <StatCard label="Average rating" value={stats.averageRating === null ? '—' : `${stats.averageRating}/10`} />
        <StatCard label="Questions due" value={stats.dueQuestions} to="/questions" />
      </div>

      {quickInsight && (
        <Card className="flex items-start gap-3 border-zinc-300 dark:border-zinc-700">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
          <p className="text-sm text-zinc-700 dark:text-zinc-300">{quickInsight}</p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <InterviewList
            title="Coming up"
            query={upcoming}
            emptyText="Nothing scheduled. Add an upcoming interview to get a prep page for it."
            emptyAction={{ to: '/interviews/new?status=Scheduled', label: 'Add upcoming interview' }}
            viewAll="/interviews?status=Scheduled&sort=soonest"
          />
          <InterviewList
            title="Recent interviews"
            query={recent}
            emptyText="No completed interviews yet."
            viewAll="/interviews?status=Completed"
          />
        </div>

        <div className="flex flex-col gap-6">
          {improvementFocus ? (
            <Card>
              <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-zinc-400">
                <Target className="h-3.5 w-3.5" aria-hidden="true" /> Current focus
              </div>
              <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{improvementFocus.category}</p>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{improvementFocus.message}</p>
              <p className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                <span className="font-medium text-zinc-800 dark:text-zinc-200">Try this: </span>
                {improvementFocus.recommendation}
              </p>
              <Link to="/insights" className="mt-3 inline-block text-xs font-medium text-zinc-500 hover:underline dark:text-zinc-400">
                See all insights
              </Link>
            </Card>
          ) : (
            <Card>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Write reflections after your interviews and your focus areas will show up here.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function InterviewList({ title, query, emptyText, emptyAction, viewAll }) {
  const interviews = query.data?.interviews ?? [];
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
        {interviews.length > 0 && (
          <Link to={viewAll} className="text-xs font-medium text-zinc-500 hover:underline dark:text-zinc-400">
            View all
          </Link>
        )}
      </div>
      {query.isPending ? (
        <Skeleton className="h-32" />
      ) : query.isError ? (
        <QueryError error={query.error} onRetry={query.refetch} retrying={query.isFetching} />
      ) : interviews.length === 0 ? (
        <div className="rounded-lg border border-dashed border-zinc-300 px-4 py-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          <p>{emptyText}</p>
          {emptyAction && (
            <ButtonLink to={emptyAction.to} variant="secondary" size="sm" className="mt-3">
              {emptyAction.label}
            </ButtonLink>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {interviews.map((interview) => (
            <InterviewRow key={interview._id} interview={interview} />
          ))}
        </div>
      )}
    </section>
  );
}

function DashboardHeader() {
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0];
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">{firstName ? `Hi, ${firstName}` : 'Dashboard'}</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Track. Learn. Improve.</p>
      </div>
      <ButtonLink to="/interviews/new">
        <Plus className="h-4 w-4" aria-hidden="true" /> Add interview
      </ButtonLink>
    </div>
  );
}

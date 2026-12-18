import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, ChevronDown, TrendingUp } from 'lucide-react';
import { useInsights } from '../hooks/queries';
import Card from '../components/Card';
import Skeleton from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import QueryError from '../components/QueryError';
import InsightAlerts from '../components/InsightAlerts';
import { formatDate, formatShortDate } from '../utils/format';

const MODE_NOTES = {
  ai: 'Weaknesses below come from Claude reading your reflections.',
  mixed: 'Weaknesses below come from Claude where an analysis has run, and keyword matching elsewhere.',
  keywords: 'Weaknesses below are found by matching keywords in your reflections.',
};

export default function Insights() {
  const { data: insights, error, isPending, refetch, isFetching } = useInsights();

  if (isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Insights</h1>
        <QueryError error={error} onRetry={refetch} retrying={isFetching} />
      </div>
    );
  }

  if (insights.totalInterviews < 3) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Insights</h1>
        <InsightAlerts alerts={insights.alerts} />
        <EmptyState
          icon={BarChart3}
          title="Not enough data yet."
          description={`Log ${3 - insights.totalInterviews} more completed interview${
            3 - insights.totalInterviews === 1 ? '' : 's'
          } and patterns will start to show here.`}
        />
      </div>
    );
  }

  const chartData = insights.trend.map((point) => ({ ...point, label: formatShortDate(point.date) }));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Insights</h1>

      <InsightAlerts alerts={insights.alerts} />

      <Card>
        <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Performance trend</h2>
        <div className="h-64 w-full text-zinc-900 dark:text-zinc-100" role="img" aria-label="Rating of each interview over time">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="currentColor" className="text-zinc-400" />
              <YAxis domain={[0, 10]} tick={{ fontSize: 12 }} stroke="currentColor" className="text-zinc-400" />
              <Tooltip
                contentStyle={{ fontSize: 13, borderRadius: 8, color: '#18181b' }}
                formatter={(value) => [`${value}/10`, 'Rating']}
                labelFormatter={(_label, payload) => {
                  const point = payload?.[0]?.payload;
                  return point ? `${point.company} · ${point.round} · ${formatDate(point.date)}` : '';
                }}
              />
              <Line type="monotone" dataKey="rating" stroke="currentColor" strokeWidth={2} dot={{ r: 4, fill: 'currentColor' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Average scores</h2>
          <div className="flex gap-8">
            <div>
              <p className="text-xs text-zinc-400">Overall</p>
              <p className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">{insights.averageOverall}/10</p>
            </div>
            <div>
              <p className="text-xs text-zinc-400">Last 5 interviews</p>
              <p className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">{insights.averageRecent5}/10</p>
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">By round type</h2>
          <ul className="flex flex-col gap-2.5">
            {insights.byRound.map(({ round, count, average }) => (
              <li key={round} className="text-sm">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-zinc-700 dark:text-zinc-300">{round}</span>
                  <span className="text-zinc-400">
                    {average}/10 · {count} interview{count === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800" aria-hidden="true">
                  <div className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100" style={{ width: `${(average / 10) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {insights.improvementFocus && (
        <Card>
          <h2 className="mb-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">Current focus</h2>
          <p className="mb-3 text-lg font-semibold text-zinc-900 dark:text-zinc-100">{insights.improvementFocus.category}</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{insights.improvementFocus.message}</p>
          <div className="mt-3 rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
            <span className="font-medium text-zinc-800 dark:text-zinc-200">Recommended action: </span>
            {insights.improvementFocus.recommendation}
          </div>
        </Card>
      )}

      <Card>
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Recurring weaknesses</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{MODE_NOTES[insights.analysisMode]}</p>
        </div>
        {insights.recurringWeaknesses.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Nothing has come up more than once yet. Keep writing reflections and patterns will appear here.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
            {insights.recurringWeaknesses.map((weakness) => (
              <WeaknessRow key={weakness.category} weakness={weakness} />
            ))}
          </ul>
        )}
        {insights.otherWeaknesses.length > 0 && (
          <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
            Mentioned once: {insights.otherWeaknesses.map((w) => w.category).join(', ')}
          </p>
        )}
      </Card>

      {insights.improvingAreas.length > 0 && (
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Improving</h2>
          </div>
          <p className="mb-3 text-sm text-zinc-500 dark:text-zinc-400">
            These came up repeatedly before but not in your last 3 interviews.
          </p>
          <div className="flex flex-wrap gap-2">
            {insights.improvingAreas.map(({ category, earlierCount }) => (
              <span
                key={category}
                className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-400"
              >
                {category} (was {earlierCount}×)
              </span>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function WeaknessRow({ weakness }) {
  const [open, setOpen] = useState(false);
  const { category, count, examples } = weakness;
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 text-left text-sm"
      >
        <span className="text-zinc-700 dark:text-zinc-300">{category}</span>
        <span className="flex items-center gap-2 text-zinc-400">
          {count} interviews
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>
      {open && (
        <ul className="mt-2 flex flex-col gap-2 border-l-2 border-zinc-100 pl-3 dark:border-zinc-800">
          {examples.map((example, i) => (
            <li key={i} className="text-sm text-zinc-500 dark:text-zinc-400">
              “{example.text}”{' '}
              <Link to={`/interviews/${example.interviewId}`} className="text-xs text-zinc-400 hover:underline">
                {example.company}, {formatShortDate(example.date)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

import { Link } from 'react-router-dom';
import { InterviewBadge } from './Badge';
import { daysFromToday, formatDate, formatRating, relativeDay } from '../utils/format';

export default function InterviewRow({ interview, showCompany = true }) {
  const scheduled = interview.status === 'Scheduled';
  const days = daysFromToday(interview.date);
  const isPast = days !== null && days < 0;

  return (
    <Link
      to={`/interviews/${interview._id}`}
      className="flex items-center justify-between gap-4 rounded-lg border border-zinc-200 px-4 py-3 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
          {showCompany ? interview.company : interview.round}
        </p>
        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
          {showCompany ? `${interview.role} · ${interview.round}` : formatDate(interview.date)}
        </p>
      </div>
      {showCompany && (
        <div className="hidden text-right text-xs text-zinc-500 sm:block dark:text-zinc-400">
          {formatDate(interview.date)}
          {scheduled && !isPast && <div className="text-zinc-400">{relativeDay(interview.date)}</div>}
        </div>
      )}
      {!scheduled && (
        <div className="w-12 text-right text-sm font-semibold text-zinc-700 dark:text-zinc-300">{formatRating(interview.rating)}</div>
      )}
      <InterviewBadge interview={interview} isPast={isPast} />
    </Link>
  );
}

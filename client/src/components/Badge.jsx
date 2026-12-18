import { BADGE_STYLES } from '../utils/constants';

export default function Badge({ children, tone }) {
  const label = children;
  const style = BADGE_STYLES[tone ?? label] || BADGE_STYLES.neutral;
  return (
    <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}>
      {label}
    </span>
  );
}

/** The badge for an interview: its result, or where it stands if it hasn't happened or been reflected on. */
export function InterviewBadge({ interview, isPast }) {
  if (interview.status === 'Scheduled') {
    return <Badge>{isPast ? 'Needs reflection' : 'Upcoming'}</Badge>;
  }
  return <Badge>{interview.result}</Badge>;
}

// Spaced repetition scheduling, a lightly adapted SM-2.
// Intervals are shorter than classic SM-2 early on, since interview prep
// usually happens over days or weeks, not months.

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const RELEARN_DELAY_MS = 10 * MINUTE;
const MAX_INTERVAL_DAYS = 365;

const QUALITY = { again: 1, hard: 3, good: 4, easy: 5 };

/**
 * @param {{ ease?: number, intervalDays?: number, repetitions?: number }} card
 * @param {'again'|'hard'|'good'|'easy'} grade
 * @returns {{ ease: number, intervalDays: number, repetitions: number, dueAt: Date }}
 */
export function scheduleReview(card, grade, now = new Date()) {
  const quality = QUALITY[grade];
  if (quality === undefined) throw new Error(`Unknown grade: ${grade}`);

  let ease = card.ease ?? 2.5;
  let intervalDays = card.intervalDays ?? 0;
  let repetitions = card.repetitions ?? 0;
  let dueAt;

  if (quality < 3) {
    // Forgot it: start over and show it again later in this session.
    repetitions = 0;
    intervalDays = 0;
    dueAt = new Date(now.getTime() + RELEARN_DELAY_MS);
  } else {
    if (repetitions === 0) {
      intervalDays = grade === 'easy' ? 3 : 1;
    } else if (repetitions === 1) {
      intervalDays = { hard: 2, good: 3, easy: 6 }[grade];
    } else {
      const factor = { hard: 1.2, good: ease, easy: ease * 1.3 }[grade];
      intervalDays = Math.round(intervalDays * factor);
    }
    intervalDays = Math.min(Math.max(intervalDays, 1), MAX_INTERVAL_DAYS);
    repetitions += 1;
    dueAt = new Date(now.getTime() + intervalDays * DAY);
  }

  ease = Math.max(1.3, ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  ease = Math.round(ease * 100) / 100;

  return { ease, intervalDays, repetitions, dueAt };
}

/** Days until the next review for each grade (0 means "in 10 minutes"). Used for button labels. */
export function previewIntervals(card, now = new Date()) {
  return Object.fromEntries(
    Object.keys(QUALITY).map((grade) => [grade, scheduleReview(card, grade, now).intervalDays])
  );
}

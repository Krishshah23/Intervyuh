import { detectInterviewWeaknesses } from './keywordAnalyzer.js';
import { startOfTodayUTC } from '../utils/text.js';

export const RECOMMENDATIONS = {
  'Company Research':
    "Before your next interview, spend 10-15 minutes on the company's product, customers, business model and the role you're applying for.",
  'Role Knowledge':
    'Read the job description closely and practise explaining the core responsibilities of the role in your own words.',
  'Technical Knowledge':
    'Revise the core technical topics for the role and practise explaining them out loud, not just reading about them.',
  Communication:
    'Practise answering out loud, recording yourself once or twice, so key answers come out clearly under pressure.',
  'Answer Framing':
    'Use a simple structure (situation, action, result) and decide your main point before you start speaking.',
  'HR Questions':
    'Write and rehearse answers to "Tell me about yourself", "Why this company?", your goals and salary expectations.',
  'Project Explanation':
    'Prepare a two-minute walkthrough of each key project: the problem, what you built, your part, and the result.',
  'Resume Questions': 'Go through your resume line by line and make sure you can talk about every item confidently.',
  Confidence: 'Do a short mock interview beforehand to warm up and get used to speaking under pressure.',
  Preparation: 'Block dedicated prep time before each interview instead of preparing at the last minute.',
  Other: 'Review your past reflections before your next interview so you don\'t repeat the same mistake.',
};

const byDateAsc = (a, b) => new Date(a.date) - new Date(b.date);

export function average(numbers) {
  const valid = numbers.filter((n) => typeof n === 'number' && !Number.isNaN(n));
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, n) => acc + n, 0);
  return Math.round((sum / valid.length) * 10) / 10;
}

/**
 * Weaknesses for one interview: Claude's analysis when it has run, keyword
 * detection otherwise.
 */
export function interviewWeaknesses(interview) {
  if (interview.analysis?.status === 'done') {
    return {
      source: 'ai',
      weaknesses: (interview.analysis.weaknesses ?? []).map((w) => ({ category: w.category, evidence: w.evidence })),
    };
  }
  return { source: 'keywords', weaknesses: detectInterviewWeaknesses(interview) };
}

/** Counts how many interviews mention each weakness, with example evidence. */
export function buildWeaknessStats(completed) {
  const byCategory = new Map();
  let aiCount = 0;
  let keywordCount = 0;

  for (const interview of [...completed].sort(byDateAsc)) {
    const { source, weaknesses } = interviewWeaknesses(interview);
    if (source === 'ai') aiCount += 1;
    else keywordCount += 1;

    for (const { category, evidence } of weaknesses) {
      const entry = byCategory.get(category) ?? { category, count: 0, lastSeen: null, examples: [] };
      entry.count += 1;
      entry.lastSeen = interview.date;
      if (evidence && entry.examples.length < 3) {
        entry.examples.push({
          text: evidence,
          company: interview.company,
          interviewId: interview._id,
          date: interview.date,
        });
      }
      byCategory.set(category, entry);
    }
  }

  const all = [...byCategory.values()].sort(
    (a, b) => b.count - a.count || new Date(b.lastSeen) - new Date(a.lastSeen)
  );
  const analysisMode = aiCount && keywordCount ? 'mixed' : aiCount ? 'ai' : 'keywords';
  return { all, analysisMode };
}

/** Weaknesses that showed up repeatedly before but not in the last 3 interviews. */
export function buildImprovingAreas(completed) {
  if (completed.length < 5) return [];
  const sorted = [...completed].sort(byDateAsc);
  const recent = sorted.slice(-3);
  const earlier = sorted.slice(0, -3);

  const recentCategories = new Set(
    recent.flatMap((i) => interviewWeaknesses(i).weaknesses.map((w) => w.category))
  );
  const earlierCounts = new Map();
  for (const interview of earlier) {
    for (const { category } of interviewWeaknesses(interview).weaknesses) {
      earlierCounts.set(category, (earlierCounts.get(category) ?? 0) + 1);
    }
  }
  return [...earlierCounts]
    .filter(([category, count]) => count >= 2 && !recentCategories.has(category))
    .map(([category, earlierCount]) => ({ category, earlierCount }))
    .sort((a, b) => b.earlierCount - a.earlierCount);
}

export function buildPerformanceTrend(completed) {
  return [...completed].sort(byDateAsc).map((interview, index) => ({
    index: index + 1,
    interviewId: interview._id,
    date: interview.date,
    company: interview.company,
    round: interview.round,
    rating: interview.rating,
  }));
}

/** Average rating per round type, e.g. HR rounds vs technical rounds. */
export function buildByRound(completed) {
  const groups = new Map();
  for (const interview of completed) {
    const ratings = groups.get(interview.round) ?? [];
    ratings.push(interview.rating);
    groups.set(interview.round, ratings);
  }
  return [...groups]
    .map(([round, ratings]) => ({ round, count: ratings.length, average: average(ratings) }))
    .sort((a, b) => b.count - a.count || a.round.localeCompare(b.round));
}

export function buildAlerts(completed, scheduled, now = new Date()) {
  const alerts = [];
  const sorted = [...completed].sort(byDateAsc);

  // A clear drop: last 3 interviews vs the 3 before them.
  if (sorted.length >= 5) {
    const last = sorted.slice(-3).map((i) => i.rating);
    const before = sorted.slice(-6, -3).map((i) => i.rating);
    const lastAvg = average(last);
    const beforeAvg = average(before);
    if (before.length >= 2 && beforeAvg - lastAvg >= 1) {
      alerts.push({
        type: 'decline',
        message: `Your last ${last.length} interviews averaged ${lastAvg}/10, down from ${beforeAvg}/10 before that. Your recent reflections may show what changed.`,
      });
    }
  }

  const today = startOfTodayUTC(now);
  const awaiting = scheduled.filter((i) => new Date(i.date) < today);
  if (awaiting.length) {
    alerts.push({
      type: 'reflection-due',
      message:
        awaiting.length === 1
          ? `Your ${awaiting[0].company} interview has happened. Log how it went while it's fresh.`
          : `${awaiting.length} interviews have happened but haven't been reflected on yet.`,
      interviewIds: awaiting.map((i) => i._id),
    });
  }
  return alerts;
}

export function buildQuickInsight(completed, weaknessStats) {
  if (completed.length < 3) return null;

  const last5 = [...completed].sort(byDateAsc).slice(-5);
  const split = Math.ceil(last5.length / 2);
  const firstAvg = average(last5.slice(0, split).map((i) => i.rating));
  const secondAvg = average(last5.slice(split).map((i) => i.rating));
  if (secondAvg > firstAvg + 0.5) {
    return `Your interviews have improved from an average of ${firstAvg}/10 to ${secondAvg}/10 over your last ${last5.length} interviews.`;
  }

  const top = weaknessStats.all[0];
  if (top && top.count >= 2) {
    return `Your most common weakness is ${top.category.toLowerCase()} (${top.count} interviews).`;
  }
  return null;
}

export function buildImprovementFocus(weaknessStats) {
  const top = weaknessStats.all[0];
  if (!top) return null;

  const recurring = top.count >= 2;
  return {
    category: top.category,
    count: top.count,
    recurring,
    message: recurring
      ? `You've mentioned ${top.category.toLowerCase()} as a weakness in ${top.count} interviews.`
      : `${top.category} came up in your most recent reflections.`,
    recommendation: RECOMMENDATIONS[top.category] || RECOMMENDATIONS.Other,
  };
}

/** Recent "what to improve" and "key learning" notes, newest first. */
export function buildPreviousLearnings(completed, limit = 5) {
  const notes = [];
  for (const interview of [...completed].sort((a, b) => byDateAsc(b, a))) {
    for (const field of ['whatToImprove', 'keyLearning']) {
      const text = interview[field]?.trim();
      if (text) notes.push({ text, company: interview.company, interviewId: interview._id });
    }
    if (notes.length >= limit) break;
  }
  return notes.slice(0, limit);
}

/**
 * Everything the dashboard and insights pages need, in one pass.
 * @param {object} input
 * @param {object[]} input.completed  completed interviews (all fields)
 * @param {object[]} input.scheduled  scheduled interviews
 * @param {{ due: number, total: number }} input.questions
 */
export function buildInsights({ completed, scheduled, questions, now = new Date() }) {
  const weaknessStats = buildWeaknessStats(completed);
  const ratings = [...completed].sort(byDateAsc).map((i) => i.rating);
  const today = startOfTodayUTC(now);

  return {
    stats: {
      completedCount: completed.length,
      scheduledCount: scheduled.length,
      upcomingCount: scheduled.filter((i) => new Date(i.date) >= today).length,
      selected: completed.filter((i) => i.result === 'Selected').length,
      pending: completed.filter((i) => i.result === 'Pending').length,
      averageRating: average(ratings),
      dueQuestions: questions.due,
      totalQuestions: questions.total,
    },
    totalInterviews: completed.length,
    trend: buildPerformanceTrend(completed),
    averageOverall: average(ratings),
    averageRecent5: average(ratings.slice(-5)),
    byRound: buildByRound(completed),
    analysisMode: weaknessStats.analysisMode,
    recurringWeaknesses: weaknessStats.all.filter((w) => w.count >= 2),
    otherWeaknesses: weaknessStats.all.filter((w) => w.count < 2),
    improvingAreas: buildImprovingAreas(completed),
    alerts: buildAlerts(completed, scheduled, now),
    quickInsight: buildQuickInsight(completed, weaknessStats),
    improvementFocus: buildImprovementFocus(weaknessStats),
    previousLearnings: buildPreviousLearnings(completed),
  };
}

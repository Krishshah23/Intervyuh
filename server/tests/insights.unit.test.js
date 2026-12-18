import { describe, expect, it } from 'vitest';
import { detectWeaknesses, detectInterviewWeaknesses } from '../services/keywordAnalyzer.js';
import {
  average,
  buildAlerts,
  buildByRound,
  buildImprovingAreas,
  buildInsights,
  buildQuickInsight,
  buildWeaknessStats,
} from '../services/insightsService.js';

const categories = (text) => [...detectWeaknesses(text).keys()].sort();

describe('keyword weakness detection', () => {
  it('finds nothing in a purely positive sentence (the old false positive)', () => {
    expect(
      categories('Nothing major. I reacted calmly when the interviewer resumed after a short break, and my confidence held up.')
    ).toEqual([]);
  });

  it('matches whole words only', () => {
    expect(categories('The interviewer reacted strangely and the call resumed')).toEqual([]);
    expect(categories('I could not answer React questions')).toEqual(['Technical Knowledge']);
    expect(categories('They asked about my resume gap')).toEqual(['Resume Questions']);
  });

  it('does not treat "non-technical" as technical', () => {
    expect(categories('I prepared for a non-technical interview')).toEqual(['Preparation']);
  });

  it('ignores negated feelings but not negated abilities', () => {
    expect(categories('I was not nervous at all')).toEqual([]);
    expect(categories("I wasn't anxious")).toEqual([]);
    expect(categories("I couldn't explain SQL joins")).toEqual(['Technical Knowledge']);
  });

  it('skips clauses that say something went well', () => {
    expect(categories('The technical round went very well. No problem with SQL.')).toEqual([]);
    expect(categories('DSA went well, but I struggled to explain my project')).toEqual(['Project Explanation']);
  });

  it('gives a phrase to one category only', () => {
    expect(categories('client communication')).toEqual(['Project Explanation']);
    expect(categories('lack of confidence when explaining my projects')).toEqual(['Confidence', 'Project Explanation']);
  });

  it('only counts generic preparation when nothing more specific matched', () => {
    expect(categories('Need better preparation.')).toEqual(['Preparation']);
    expect(categories('Role-specific preparation')).toEqual(['Role Knowledge']);
  });

  it('only reads the fields that describe problems', () => {
    const found = detectInterviewWeaknesses({
      wentWell: 'My SQL answers were strong and I was confident',
      wentWrong: 'I fumbled "tell me about yourself"',
    });
    expect(found.map((w) => w.category)).toEqual(['HR Questions']);
    expect(found[0].evidence).toMatch(/tell me about yourself/);
  });
});

function interview(date, rating, overrides = {}) {
  return { _id: `id-${date}`, company: `Co ${date}`, date: new Date(date), round: 'Technical', rating, ...overrides };
}

describe('insights', () => {
  it('rounds averages to one decimal and ignores missing ratings', () => {
    expect(average([7, 8, 8])).toBe(7.7);
    expect(average([5, null, 6])).toBe(5.5);
    expect(average([])).toBeNull();
  });

  it('counts a weakness once per interview and keeps examples', () => {
    const stats = buildWeaknessStats([
      interview('2026-01-01', 5, { wentWrong: 'Weak on SQL. Also weak on DBMS.' }),
      interview('2026-01-02', 5, { wentWrong: 'Could not explain React.' }),
      interview('2026-01-03', 5, { wentWrong: 'Stammered a lot.' }),
    ]);
    const technical = stats.all.find((w) => w.category === 'Technical Knowledge');
    expect(technical.count).toBe(2);
    expect(technical.examples.map((e) => e.company)).toEqual(['Co 2026-01-01', 'Co 2026-01-02']);
    expect(stats.analysisMode).toBe('keywords');
  });

  it("prefers Claude's analysis when it has run", () => {
    const stats = buildWeaknessStats([
      interview('2026-01-01', 5, {
        wentWrong: 'Weak on SQL.',
        analysis: { status: 'done', weaknesses: [{ category: 'Communication', evidence: 'mumbled' }] },
      }),
      interview('2026-01-02', 5, { wentWrong: 'Weak on SQL.' }),
    ]);
    expect(stats.all.map((w) => [w.category, w.count])).toEqual([
      ['Technical Knowledge', 1],
      ['Communication', 1],
    ]);
    expect(stats.analysisMode).toBe('mixed');
  });

  it('averages ratings by round type', () => {
    const byRound = buildByRound([
      interview('2026-01-01', 4, { round: 'HR' }),
      interview('2026-01-02', 5, { round: 'HR' }),
      interview('2026-01-03', 9, { round: 'Technical' }),
    ]);
    expect(byRound).toEqual([
      { round: 'HR', count: 2, average: 4.5 },
      { round: 'Technical', count: 1, average: 9 },
    ]);
  });

  it('warns about a clear decline, not just improvements', () => {
    const declining = [8, 8, 7, 4, 5, 4].map((r, i) => interview(`2026-01-0${i + 1}`, r));
    const alerts = buildAlerts(declining, []);
    expect(alerts[0].type).toBe('decline');
    expect(alerts[0].message).toMatch(/averaged 4.3\/10, down from 7.7\/10/);

    const steady = [6, 6, 6, 6, 6, 6].map((r, i) => interview(`2026-01-0${i + 1}`, r));
    expect(buildAlerts(steady, [])).toEqual([]);
  });

  it('reminds you to reflect on interviews that have already happened', () => {
    const now = new Date('2026-06-10T12:00:00Z');
    const alerts = buildAlerts([], [{ _id: 'a', company: 'Acme', date: new Date('2026-06-09') }, { _id: 'b', company: 'Later', date: new Date('2026-06-12') }], now);
    expect(alerts).toEqual([expect.objectContaining({ type: 'reflection-due', interviewIds: ['a'] })]);
  });

  it('reports areas that stopped showing up', () => {
    const list = [
      interview('2026-01-01', 5, { wentWrong: 'Nervous throughout.' }),
      interview('2026-01-02', 5, { wentWrong: 'Very nervous again.' }),
      interview('2026-01-03', 6, { wentWrong: 'Weak on SQL.' }),
      interview('2026-01-04', 7, { wentWrong: 'Weak on SQL.' }),
      interview('2026-01-05', 8, { wentWrong: 'Weak on SQL.' }),
    ];
    expect(buildImprovingAreas(list)).toEqual([{ category: 'Confidence', earlierCount: 2 }]);
  });

  it('separates recurring weaknesses from one-offs', () => {
    const result = buildInsights({
      completed: [
        interview('2026-01-01', 5, { wentWrong: 'Weak on SQL.' }),
        interview('2026-01-02', 6, { wentWrong: 'Weak on SQL and I stammered.' }),
      ],
      scheduled: [],
      questions: { due: 2, total: 5 },
    });
    expect(result.recurringWeaknesses.map((w) => w.category)).toEqual(['Technical Knowledge']);
    expect(result.otherWeaknesses.map((w) => w.category)).toEqual(['Communication']);
    expect(result.improvementFocus).toMatchObject({ category: 'Technical Knowledge', recurring: true });
    expect(result.stats).toMatchObject({ completedCount: 2, dueQuestions: 2, totalQuestions: 5, averageRating: 5.5 });
  });

  it('describes improvement in the quick insight', () => {
    const list = [3, 4, 5, 8, 9].map((r, i) => interview(`2026-01-0${i + 1}`, r));
    expect(buildQuickInsight(list, { all: [] })).toMatch(/improved from an average of 4\/10 to 8.5\/10/);
  });
});

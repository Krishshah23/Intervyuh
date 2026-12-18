import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { scheduleReview, previewIntervals } from '../services/srs.js';
import { extractQuestions } from '../services/questionService.js';
import { deriveApplicationStatus } from '../services/applicationService.js';
import { createSchemas, parseCalendarDate } from '../../shared/schemas.js';
import { env, validateEnv } from '../config/env.js';

describe('spaced repetition', () => {
  const now = new Date('2026-01-01T00:00:00Z');

  it('grows intervals with each successful review', () => {
    let card = { ease: 2.5, intervalDays: 0, repetitions: 0 };
    const intervals = [];
    for (let i = 0; i < 4; i += 1) {
      card = scheduleReview(card, 'good', now);
      intervals.push(card.intervalDays);
    }
    expect(intervals).toEqual([1, 3, 8, 20]);
  });

  it('resets a forgotten card and shows it again in 10 minutes', () => {
    const card = scheduleReview({ ease: 2.5, intervalDays: 20, repetitions: 4 }, 'again', now);
    expect(card).toMatchObject({ intervalDays: 0, repetitions: 0 });
    expect(card.dueAt.getTime() - now.getTime()).toBe(10 * 60 * 1000);
    expect(card.ease).toBeLessThan(2.5);
  });

  it('never lets ease drop below 1.3', () => {
    let card = { ease: 1.4, intervalDays: 0, repetitions: 0 };
    for (let i = 0; i < 5; i += 1) card = scheduleReview(card, 'again', now);
    expect(card.ease).toBe(1.3);
  });

  it('previews the interval for each button', () => {
    expect(previewIntervals({ ease: 2.5, intervalDays: 0, repetitions: 0 }, now)).toEqual({ again: 0, hard: 1, good: 1, easy: 3 });
  });
});

describe('extracting questions from a reflection', () => {
  it('splits lines, bullets and multiple questions on one line', () => {
    const text = '- What is a closure?\n2) Explain hoisting; what is the TDZ?\n\nWhat is REST? What is GraphQL?';
    expect(extractQuestions(text).map((q) => q.text)).toEqual([
      'What is a closure?',
      'Explain hoisting',
      'what is the TDZ?',
      'What is REST?',
      'What is GraphQL?',
    ]);
  });

  it('ignores "none" style answers and duplicates', () => {
    expect(extractQuestions('No major question was identified as completely unanswered.')).toEqual([]);
    expect(extractQuestions('N/A')).toEqual([]);
    expect(extractQuestions('What is SQL?\nwhat is  sql?')).toHaveLength(1);
  });
});

describe('application status', () => {
  const now = new Date('2026-06-10T12:00:00Z');
  it('derives the overall state from the rounds', () => {
    expect(deriveApplicationStatus([{ result: 'Cleared Round' }, { result: 'Selected' }], now)).toBe('Offer');
    expect(deriveApplicationStatus([{ result: 'Cleared Round' }, { result: 'Rejected' }], now)).toBe('Rejected');
    expect(deriveApplicationStatus([{ result: 'Pending', status: 'Scheduled', date: new Date('2026-06-11') }], now)).toBe('Upcoming');
    expect(deriveApplicationStatus([{ result: 'Pending', status: 'Completed', date: new Date('2026-06-01') }], now)).toBe('In progress');
  });
});

describe('shared schemas', () => {
  const schemas = createSchemas(z);

  it('parses calendar dates as UTC midnight', () => {
    expect(parseCalendarDate('2026-09-03').toISOString()).toBe('2026-09-03T00:00:00.000Z');
  });

  it('normalizes emails and checks the password byte limit', () => {
    expect(schemas.login.parse({ email: ' A@B.CO ', password: 'x' }).email).toBe('a@b.co');
    expect(schemas.register.safeParse({ name: 'A', email: 'a@b.co', password: '€'.repeat(25) }).success).toBe(false);
  });

  it('applies query defaults', () => {
    expect(schemas.interviewQuery.parse({})).toEqual({ page: 1, limit: 20, sort: 'newest' });
  });
});

describe('environment validation', () => {
  function withEnv(vars, fn) {
    const saved = { ...process.env };
    Object.assign(process.env, vars);
    for (const [k, v] of Object.entries(vars)) if (v === undefined) delete process.env[k];
    try {
      return fn();
    } finally {
      process.env = saved;
    }
  }

  it('fails fast without a JWT secret or database URI', () => {
    expect(() => withEnv({ JWT_SECRET: undefined, MONGODB_URI: undefined }, validateEnv)).toThrow(/MONGODB_URI is not set[\s\S]*JWT_SECRET is not set/);
  });

  it('rejects weak secrets in production but only warns in development', () => {
    const base = { MONGODB_URI: 'mongodb://x', JWT_SECRET: 'short', CLIENT_URL: 'https://app.example.com' };
    expect(() => withEnv({ ...base, NODE_ENV: 'production', RESEND_API_KEY: 'k' }, validateEnv)).toThrow(/32 characters/);
    expect(withEnv({ ...base, NODE_ENV: 'development' }, validateEnv)).toEqual([expect.stringMatching(/32 characters/)]);
  });

  it('trusts one proxy hop in production by default', () => {
    expect(withEnv({ NODE_ENV: 'production', TRUST_PROXY: undefined }, () => env.trustProxy)).toBe(1);
    expect(withEnv({ NODE_ENV: 'development', TRUST_PROXY: undefined }, () => env.trustProxy)).toBe(false);
    expect(withEnv({ TRUST_PROXY: '2' }, () => env.trustProxy)).toBe(2);
  });

  it('only enables AI with credentials or an explicit flag', () => {
    expect(withEnv({ AI_ENABLED: undefined, ANTHROPIC_API_KEY: undefined, ANTHROPIC_AUTH_TOKEN: undefined }, () => env.aiEnabled)).toBe(false);
    expect(withEnv({ AI_ENABLED: undefined, ANTHROPIC_API_KEY: 'sk-test' }, () => env.aiEnabled)).toBe(true);
    expect(withEnv({ AI_ENABLED: 'false', ANTHROPIC_API_KEY: 'sk-test' }, () => env.aiEnabled)).toBe(false);
  });
});

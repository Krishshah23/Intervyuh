import { randomUUID } from 'crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, inject } from 'vitest';
import { createApp } from '../app.js';
import { waitForAnalyses } from '../services/analysisService.js';
import { clearOutbox } from '../services/mailer.js';

/** Connects this test file to its own fresh database and cleans up between tests. */
export function useTestDb() {
  beforeAll(async () => {
    await mongoose.connect(inject('mongoUri'), { dbName: `test_${randomUUID()}` });
    // Build unique indexes before tests rely on them.
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  });

  afterEach(async () => {
    await waitForAnalyses();
    clearOutbox();
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((c) => c.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}

export function makeApi() {
  return request(createApp());
}

let counter = 0;

/** Registers a fresh user and returns { token, user, auth } where auth is the header object. */
export async function registerUser(api, overrides = {}) {
  counter += 1;
  const body = {
    name: `Test User ${counter}`,
    email: `user${counter}-${randomUUID().slice(0, 8)}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await api.post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  const { token, user } = res.body.data;
  return { token, user, password: body.password, auth: { Authorization: `Bearer ${token}` } };
}

export function interviewBody(overrides = {}) {
  return {
    company: 'Acme Corp',
    role: 'Software Engineer',
    date: '2026-09-01',
    round: 'Technical',
    result: 'Pending',
    rating: 6,
    wentWell: 'Explained my project clearly.',
    wentWrong: 'I could not answer SQL join questions.',
    questionsICouldntAnswer: 'What is the difference between an inner join and a left join?',
    keyLearning: 'Revise SQL basics.',
    whatToImprove: 'SQL fundamentals.',
    topicsToPrepare: 'Joins, indexes.',
    additionalNotes: '',
    ...overrides,
  };
}

export async function createInterview(api, auth, overrides = {}) {
  const res = await api.post('/api/interviews').set(auth).send(interviewBody(overrides));
  if (res.status !== 201) throw new Error(`create failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.interview;
}

/** ISO calendar date N days from today (UTC). */
export function daysFromToday(days) {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

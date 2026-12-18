import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { makeApi, registerUser, useTestDb } from './helpers.js';
import { runMigrations } from '../services/migrations.js';
import Interview from '../models/Interview.js';
import Application from '../models/Application.js';
import Question from '../models/Question.js';

useTestDb();
const api = makeApi();

describe('app setup', () => {
  it('serves health and public feature flags', async () => {
    expect((await api.get('/api/health')).body.message).toBe('ok');
    const config = await api.get('/api/config');
    expect(config.body.data).toEqual({ aiEnabled: false, emailMode: 'console' });
  });

  it('allows only configured origins', async () => {
    const allowed = await api.get('/api/health').set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const blocked = await api.get('/api/health').set('Origin', 'https://evil.example');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('accepts several comma-separated client origins', async () => {
    process.env.CLIENT_URL = 'https://a.example, https://b.example';
    try {
      const res = await request(createApp()).get('/api/health').set('Origin', 'https://b.example');
      expect(res.headers['access-control-allow-origin']).toBe('https://b.example');
    } finally {
      process.env.CLIENT_URL = 'http://localhost:5173';
    }
  });

  it('uses the forwarded client IP behind a proxy in production', async () => {
    process.env.NODE_ENV = 'production';
    try {
      const app = createApp();
      expect(app.get('trust proxy')).toBe(1);
    } finally {
      process.env.NODE_ENV = 'test';
    }
  });

  it('returns JSON 404s for unknown routes', async () => {
    const res = await api.get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

describe('startup migrations', () => {
  it('upgrades interviews saved by the previous version', async () => {
    const { user } = await registerUser(api);
    // Shape of a record written before applications, statuses and the question bank existed.
    await Interview.collection.insertMany([
      {
        userId: Interview.base.Types.ObjectId.createFromHexString(user.id),
        company: 'Old Co',
        role: 'Dev',
        date: new Date('2026-01-01'),
        round: 'HR',
        result: 'Rejected',
        rating: 4,
        questionsICouldntAnswer: 'Why this company?',
      },
      {
        userId: Interview.base.Types.ObjectId.createFromHexString(user.id),
        company: 'old co',
        role: 'dev',
        date: new Date('2026-01-05'),
        round: 'Technical',
        result: 'Rejected',
        rating: 5,
      },
    ]);

    await runMigrations({ log: () => {} });
    await runMigrations({ log: () => {} }); // idempotent

    const interviews = await Interview.find({ userId: user.id }).lean();
    expect(interviews.every((i) => i.status === 'Completed' && i.applicationId)).toBe(true);
    expect(await Application.countDocuments({ userId: user.id })).toBe(1);
    expect((await Question.find({ userId: user.id }).lean()).map((q) => q.text)).toEqual(['Why this company?']);
  });
});

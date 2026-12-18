import { describe, expect, it } from 'vitest';
import { createInterview, makeApi, registerUser, useTestDb } from './helpers.js';
import Question from '../models/Question.js';

useTestDb();
const api = makeApi();

describe('question bank', () => {
  it('adds manual questions and rejects duplicates', async () => {
    const { auth } = await registerUser(api);
    const res = await api.post('/api/questions').set(auth).send({ text: 'Why should we hire you?', topic: 'HR' });
    expect(res.status).toBe(201);
    expect(res.body.data.question).toMatchObject({ source: 'manual', text: 'Why should we hire you?' });

    const dup = await api.post('/api/questions').set(auth).send({ text: '  why should WE hire you? ' });
    expect(dup.status).toBe(409);
  });

  it('lists due questions and counts them', async () => {
    const { auth, user } = await registerUser(api);
    await api.post('/api/questions').set(auth).send({ text: 'Due now?' });
    await Question.create({
      userId: user.id,
      source: 'manual',
      text: 'Due later?',
      textKey: 'due later?',
      dueAt: new Date(Date.now() + 86_400_000),
    });

    const all = await api.get('/api/questions').set(auth);
    expect(all.body.data).toMatchObject({ total: 2, dueCount: 1 });
    const due = await api.get('/api/questions?due=true').set(auth);
    expect(due.body.data.questions.map((q) => q.text)).toEqual(['Due now?']);
    expect(due.body.data.questions[0].nextIntervals).toEqual({ again: 0, hard: 1, good: 1, easy: 3 });
  });

  it('schedules the next review based on the grade', async () => {
    const { auth } = await registerUser(api);
    const { question } = (await api.post('/api/questions').set(auth).send({ text: 'Explain REST.' })).body.data;

    const good = await api.post(`/api/questions/${question._id}/review`).set(auth).send({ grade: 'good' });
    expect(good.status).toBe(200);
    const reviewed = good.body.data.question;
    expect(reviewed).toMatchObject({ repetitions: 1, intervalDays: 1, reviewCount: 1 });
    expect(new Date(reviewed.dueAt).getTime()).toBeGreaterThan(Date.now() + 23 * 3_600_000);

    const again = await api.post(`/api/questions/${question._id}/review`).set(auth).send({ grade: 'again' });
    expect(again.body.data.question).toMatchObject({ repetitions: 0, intervalDays: 0 });

    expect((await api.post(`/api/questions/${question._id}/review`).set(auth).send({ grade: 'meh' })).status).toBe(400);
  });

  it('edits the answer and text', async () => {
    const { auth } = await registerUser(api);
    const { question } = (await api.post('/api/questions').set(auth).send({ text: 'Old text?' })).body.data;
    const res = await api.patch(`/api/questions/${question._id}`).set(auth).send({ text: 'New text?', myAnswer: 'Because.' });
    expect(res.body.data.question).toMatchObject({ text: 'New text?', myAnswer: 'Because.' });
  });

  it("keeps each user's questions private", async () => {
    const owner = await registerUser(api);
    const other = await registerUser(api);
    const { question } = (await api.post('/api/questions').set(owner.auth).send({ text: 'Mine?' })).body.data;

    expect((await api.patch(`/api/questions/${question._id}`).set(other.auth).send({ myAnswer: 'x' })).status).toBe(404);
    expect((await api.delete(`/api/questions/${question._id}`).set(other.auth)).status).toBe(404);
    expect((await api.get('/api/questions').set(other.auth)).body.data.total).toBe(0);
  });

  it('filters by source', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth, { questionsICouldntAnswer: 'From an interview?' });
    await api.post('/api/questions').set(auth).send({ text: 'Typed by me?' });
    const res = await api.get('/api/questions?source=unanswered').set(auth);
    expect(res.body.data.questions.map((q) => q.text)).toEqual(['From an interview?']);
  });

  it('reports model answers as unavailable when AI is off', async () => {
    const { auth } = await registerUser(api);
    const { question } = (await api.post('/api/questions').set(auth).send({ text: 'What is Big O?' })).body.data;
    const res = await api.post(`/api/questions/${question._id}/model-answer`).set(auth);
    expect(res.status).toBe(503);
  });
});

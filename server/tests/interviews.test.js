import { describe, expect, it } from 'vitest';
import { createInterview, daysFromToday, interviewBody, makeApi, registerUser, useTestDb } from './helpers.js';
import Application from '../models/Application.js';
import Question from '../models/Question.js';

useTestDb();
const api = makeApi();

describe('creating and reading interviews', () => {
  it('stores dates as UTC midnight of the chosen day', async () => {
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth, { date: '2026-09-03' });
    expect(interview.date).toBe('2026-09-03T00:00:00.000Z');
  });

  it('strips fields the client must not set', async () => {
    const { auth } = await registerUser(api);
    const other = await registerUser(api);
    const interview = await createInterview(api, auth, { userId: other.user.id, _id: '64b000000000000000000000' });
    expect(interview.userId).not.toBe(other.user.id);
    expect(interview._id).not.toBe('64b000000000000000000000');
  });

  it('reports every invalid field', async () => {
    const { auth } = await registerUser(api);
    const res = await api
      .post('/api/interviews')
      .set(auth)
      .send({ company: 42, role: '', date: 'not-a-date', round: 'Lunch', rating: 11 });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fieldErrors)).toEqual(expect.arrayContaining(['company', 'role', 'date', 'round', 'rating']));
  });

  it('requires a rating for completed interviews but not scheduled ones', async () => {
    const { auth } = await registerUser(api);
    const noRating = await api.post('/api/interviews').set(auth).send(interviewBody({ rating: undefined }));
    expect(noRating.status).toBe(400);
    expect(noRating.body.fieldErrors.rating).toBeDefined();

    const scheduled = await api
      .post('/api/interviews')
      .set(auth)
      .send({ company: 'Acme', role: 'Dev', date: daysFromToday(5), round: 'HR', status: 'Scheduled' });
    expect(scheduled.status).toBe(201);
    expect(scheduled.body.data.interview.rating).toBeNull();
  });

  it('refuses a completed interview dated in the future', async () => {
    const { auth } = await registerUser(api);
    const res = await api.post('/api/interviews').set(auth).send(interviewBody({ date: daysFromToday(10) }));
    expect(res.status).toBe(400);
    expect(res.body.fieldErrors.date).toMatch(/upcoming/);
  });

  it("hides other users' interviews", async () => {
    const owner = await registerUser(api);
    const intruder = await registerUser(api);
    const interview = await createInterview(api, owner.auth);

    expect((await api.get(`/api/interviews/${interview._id}`).set(intruder.auth)).status).toBe(404);
    expect((await api.put(`/api/interviews/${interview._id}`).set(intruder.auth).send({ rating: 1 })).status).toBe(404);
    expect((await api.delete(`/api/interviews/${interview._id}`).set(intruder.auth)).status).toBe(404);
  });

  it('treats malformed ids as not found', async () => {
    const { auth } = await registerUser(api);
    const res = await api.get('/api/interviews/not-an-id').set(auth);
    expect(res.status).toBe(404);
  });

  it('returns detected weaknesses with the interview', async () => {
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth);
    const res = await api.get(`/api/interviews/${interview._id}`).set(auth);
    expect(res.body.data.detectionSource).toBe('keywords');
    expect(res.body.data.detectedWeaknesses.map((w) => w.category)).toContain('Technical Knowledge');
  });
});

describe('listing interviews', () => {
  it('paginates', async () => {
    const { auth } = await registerUser(api);
    for (let day = 1; day <= 5; day += 1) {
      await createInterview(api, auth, { company: `Company ${day}`, date: `2026-08-0${day}` });
    }
    const res = await api.get('/api/interviews?page=2&limit=2').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.pagination).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
    expect(res.body.data.interviews.map((i) => i.company)).toEqual(['Company 3', 'Company 2']);
  });

  it('filters by search, result, round and status', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth, { company: 'Google', result: 'Selected', round: 'HR' });
    await createInterview(api, auth, { company: 'Goodreads', result: 'Rejected' });
    await createInterview(api, auth, { company: 'Meta', status: 'Scheduled', date: daysFromToday(3), rating: null });

    const search = await api.get('/api/interviews?search=goo').set(auth);
    expect(search.body.data.interviews).toHaveLength(2);
    const selected = await api.get('/api/interviews?result=Selected&round=HR').set(auth);
    expect(selected.body.data.interviews.map((i) => i.company)).toEqual(['Google']);
    const scheduled = await api.get('/api/interviews?status=Scheduled&sort=soonest').set(auth);
    expect(scheduled.body.data.interviews.map((i) => i.company)).toEqual(['Meta']);
    // Empty filter values are ignored.
    const cleared = await api.get('/api/interviews?search=&result=&round=').set(auth);
    expect(cleared.body.data.interviews).toHaveLength(3);
  });

  it('treats regex characters in the search literally', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth, { company: 'C++ Shop' });
    await createInterview(api, auth, { company: 'Other' });
    const res = await api.get('/api/interviews?search=c%2B%2B').set(auth);
    expect(res.body.data.interviews.map((i) => i.company)).toEqual(['C++ Shop']);
  });

  it('returns 400 for repeated or invalid query values instead of crashing', async () => {
    const { auth } = await registerUser(api);
    expect((await api.get('/api/interviews?search=a&search=b').set(auth)).status).toBe(400);
    expect((await api.get('/api/interviews?result=Maybe').set(auth)).status).toBe(400);
    expect((await api.get('/api/interviews?limit=1000').set(auth)).status).toBe(400);
  });

  it('cannot be tricked into Mongo operators through the query string', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth, { result: 'Pending' });
    await createInterview(api, auth, { result: 'Rejected' });
    // With the "simple" parser this is a literal key, which validation drops.
    const res = await api.get('/api/interviews?result[$ne]=Pending').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.interviews).toHaveLength(2);
  });
});

describe('updating interviews', () => {
  it('applies partial updates without wiping other fields', async () => {
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth);
    const res = await api.put(`/api/interviews/${interview._id}`).set(auth).send({ result: 'Selected' });
    expect(res.status).toBe(200);
    expect(res.body.data.interview).toMatchObject({ result: 'Selected', wentWrong: interview.wentWrong, rating: 6 });
  });

  it('keeps the same calendar day across repeated edits', async () => {
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth, { date: '2026-09-03' });
    let current = interview;
    for (let i = 0; i < 3; i += 1) {
      const res = await api.put(`/api/interviews/${current._id}`).set(auth).send({ ...current, date: current.date.slice(0, 10) });
      current = res.body.data.interview;
    }
    expect(current.date).toBe('2026-09-03T00:00:00.000Z');
  });

  it('turns a scheduled interview into a completed one only with a rating', async () => {
    const { auth } = await registerUser(api);
    const scheduled = await createInterview(api, auth, { status: 'Scheduled', date: daysFromToday(-1), rating: null });

    const missing = await api.put(`/api/interviews/${scheduled._id}`).set(auth).send({ status: 'Completed' });
    expect(missing.status).toBe(400);

    const ok = await api.put(`/api/interviews/${scheduled._id}`).set(auth).send({ status: 'Completed', rating: 7 });
    expect(ok.status).toBe(200);
    expect(ok.body.data.interview.status).toBe('Completed');
  });

  it('ticks and unticks checklist items', async () => {
    const { auth } = await registerUser(api);
    const scheduled = await createInterview(api, auth, { status: 'Scheduled', date: daysFromToday(2), rating: null });
    const url = `/api/interviews/${scheduled._id}/checklist`;

    await api.put(url).set(auth).send({ item: 'Read the JD', done: true });
    const twice = await api.put(url).set(auth).send({ item: 'Read the JD', done: true });
    expect(twice.body.data.interview.checklist).toEqual(['Read the JD']);

    const removed = await api.put(url).set(auth).send({ item: 'Read the JD', done: false });
    expect(removed.body.data.interview.checklist).toEqual([]);

    expect((await api.put(url).set(auth).send({ item: 'Bribe the interviewer', done: true })).status).toBe(400);
  });

  it('reports the AI as unavailable when it is off', async () => {
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth);
    const res = await api.post(`/api/interviews/${interview._id}/analyze`).set(auth);
    expect(res.status).toBe(503);
  });
});

describe('applications', () => {
  it('groups rounds for the same company and role, ignoring case and spacing', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth, { company: 'Silicon Signals', role: 'Full Stack Developer', round: 'Technical', date: '2026-09-20' });
    await createInterview(api, auth, {
      company: '  silicon   signals ',
      role: 'full stack developer',
      round: 'HR',
      date: '2026-09-23',
      result: 'Selected',
    });
    await createInterview(api, auth, { company: 'Other Co', role: 'Analyst' });

    const res = await api.get('/api/applications').set(auth);
    const apps = res.body.data.applications;
    expect(apps).toHaveLength(2);
    const silicon = apps.find((a) => a.company === 'Silicon Signals');
    expect(silicon.rounds.map((r) => r.round)).toEqual(['Technical', 'HR']);
    expect(silicon.status).toBe('Offer');
  });

  it('moves a round to another application when its company changes and removes the empty one', async () => {
    const { auth, user } = await registerUser(api);
    const interview = await createInterview(api, auth, { company: 'Typo Corp' });
    await api.put(`/api/interviews/${interview._id}`).set(auth).send({ company: 'Right Corp' });

    const apps = await Application.find({ userId: user.id }).lean();
    expect(apps.map((a) => a.company)).toEqual(['Right Corp']);
  });

  it('deletes the application along with its last round', async () => {
    const { auth, user } = await registerUser(api);
    const interview = await createInterview(api, auth);
    await api.delete(`/api/interviews/${interview._id}`).set(auth);
    expect(await Application.countDocuments({ userId: user.id })).toBe(0);
  });

  it('marks applications with a future scheduled round as upcoming', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth, { status: 'Scheduled', date: daysFromToday(4), rating: null });
    const res = await api.get('/api/applications').set(auth);
    expect(res.body.data.applications[0].status).toBe('Upcoming');
  });

  it('saves a job description', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth);
    const [app] = (await api.get('/api/applications').set(auth)).body.data.applications;

    const res = await api.patch(`/api/applications/${app._id}`).set(auth).send({ jobDescription: '  Build APIs.  ' });
    expect(res.body.data.jobDescription).toBe('Build APIs.');
    const detail = await api.get(`/api/applications/${app._id}`).set(auth);
    expect(detail.body.data.application.jobDescription).toBe('Build APIs.');
  });
});

describe('question bank sync', () => {
  it('copies unanswered questions into the bank and keeps them in step with edits', async () => {
    const { auth, user } = await registerUser(api);
    const interview = await createInterview(api, auth, {
      questionsICouldntAnswer: 'What is a closure?\nExplain the event loop.',
    });
    let texts = (await Question.find({ userId: user.id }).lean()).map((q) => q.text).sort();
    expect(texts).toEqual(['Explain the event loop.', 'What is a closure?']);

    await api
      .put(`/api/interviews/${interview._id}`)
      .set(auth)
      .send({ questionsICouldntAnswer: 'What is a closure?\nWhat is hoisting?' });
    texts = (await Question.find({ userId: user.id }).lean()).map((q) => q.text).sort();
    expect(texts).toEqual(['What is a closure?', 'What is hoisting?']);
  });

  it("doesn't bring back a question the user deleted", async () => {
    const { auth, user } = await registerUser(api);
    const interview = await createInterview(api, auth, { questionsICouldntAnswer: 'What is a closure?' });
    const question = await Question.findOne({ userId: user.id });
    await api.delete(`/api/questions/${question._id}`).set(auth);

    await api.put(`/api/interviews/${interview._id}`).set(auth).send({ wentWell: 'Edited later.' });
    expect(await Question.countDocuments({ userId: user.id })).toBe(0);
  });

  it('keeps answered questions when the interview is deleted', async () => {
    const { auth, user } = await registerUser(api);
    const interview = await createInterview(api, auth, { questionsICouldntAnswer: 'Q one here?\nQ two here?' });
    const [first] = await Question.find({ userId: user.id }).sort({ text: 1 });
    await api.patch(`/api/questions/${first._id}`).set(auth).send({ myAnswer: 'My answer' });

    await api.delete(`/api/interviews/${interview._id}`).set(auth);
    const left = await Question.find({ userId: user.id }).lean();
    expect(left.map((q) => q.text)).toEqual(['Q one here?']);
    expect(left[0].interviewId).toBeNull();
  });
});

describe('export', () => {
  it('exports all of the user’s data and nothing internal', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth);
    const res = await api.get('/api/export').set(auth);
    expect(res.status).toBe(200);
    const { interviews, applications, questions, user } = res.body.data;
    expect(interviews).toHaveLength(1);
    expect(applications).toHaveLength(1);
    expect(questions).toHaveLength(1);
    expect(user.email).toMatch(/@example\.com$/);
    expect(interviews[0].userId).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|textKey|companyKey/);
  });
});

import Anthropic from '@anthropic-ai/sdk';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createInterview, makeApi, registerUser, useTestDb } from './helpers.js';
import { setAIClientForTests } from '../services/aiService.js';
import { waitForAnalyses } from '../services/analysisService.js';
import Question from '../models/Question.js';

useTestDb();
const api = makeApi();

// A stand-in for the Anthropic client: answers based on which feature is calling.
const parse = vi.fn();
const fakeClient = { beta: { messages: { parse } } };

function reply(parsedOutput, overrides = {}) {
  return { stop_reason: 'end_turn', model: 'claude-opus-5-5', parsed_output: parsedOutput, ...overrides };
}

function defaultResponder(params) {
  if (params.system.includes('reflections')) {
    return reply({
      summary: 'Work on SQL joins before your next interview.',
      strengths: ['Explained the project clearly'],
      weaknesses: [
        { category: 'Technical Knowledge', evidence: 'could not answer SQL join questions', confidence: 0.9 },
        { category: 'Technical Knowledge', evidence: 'duplicate category is merged', confidence: 0.5 },
        { category: 'Confidence', evidence: 'got flustered', confidence: 7 },
      ],
    });
  }
  if (params.system.includes('model answer')) {
    return reply({ answer: 'An inner join keeps matching rows only.', keyPoints: ['Inner: matches', 'Left: all left rows'] });
  }
  return reply({
    questions: [
      { question: 'How would you design a REST API for devices?', topic: 'API design', why: 'Core to the JD.', answerOutline: 'Resources\nVerbs' },
      { question: 'Why do you want to join us?', topic: 'Motivation', why: 'Always asked.', answerOutline: 'Mission\nRole fit' },
    ],
  });
}

beforeAll(() => {
  process.env.AI_ENABLED = 'true';
  setAIClientForTests(fakeClient);
});
afterAll(() => {
  process.env.AI_ENABLED = 'false';
  setAIClientForTests(null);
});
beforeEach(() => {
  parse.mockReset();
  parse.mockImplementation(async (params) => defaultResponder(params));
});

describe('reflection analysis', () => {
  it('runs in the background after saving and stores structured results', async () => {
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth);
    expect(interview.analysis.status).toBe('pending');

    await waitForAnalyses();
    const res = await api.get(`/api/interviews/${interview._id}`).set(auth);
    const { analysis } = res.body.data.interview;
    expect(analysis.status).toBe('done');
    expect(analysis.summary).toMatch(/SQL/);
    // Duplicate categories merged, confidence clamped to 0..1.
    expect(analysis.weaknesses.map((w) => w.category)).toEqual(['Technical Knowledge', 'Confidence']);
    expect(analysis.weaknesses[1].confidence).toBe(1);
    expect(res.body.data.detectionSource).toBe('ai');

    // Uses the configured model, structured output and the refusal fallback.
    const params = parse.mock.calls[0][0];
    expect(params.model).toBe('claude-opus-5-5');
    expect(params.output_config.effort).toBe('low');
    expect(params.output_config.format.type).toBe('json_schema');
    expect(params.fallbacks).toBe('default');
    expect(params.betas).toContain('server-side-fallback-2026-07-01');
  });

  it('does not re-analyze unchanged text, but does after an edit', async () => {
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth);
    await waitForAnalyses();
    expect(parse).toHaveBeenCalledTimes(1);

    await api.put(`/api/interviews/${interview._id}`).set(auth).send({ company: interview.company });
    await waitForAnalyses();
    expect(parse).toHaveBeenCalledTimes(1);

    await api.put(`/api/interviews/${interview._id}`).set(auth).send({ wentWrong: 'I rambled.' });
    await waitForAnalyses();
    expect(parse).toHaveBeenCalledTimes(2);
  });

  it('skips scheduled interviews and empty reflections', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth, { status: 'Scheduled', date: '2099-01-01', rating: null });
    await createInterview(api, auth, {
      wentWell: '', wentWrong: '', questionsICouldntAnswer: '', keyLearning: '', whatToImprove: '', topicsToPrepare: '',
    });
    await waitForAnalyses();
    expect(parse).not.toHaveBeenCalled();
  });

  it('marks the analysis failed with a readable reason when Claude declines', async () => {
    parse.mockResolvedValue(reply(null, { stop_reason: 'refusal' }));
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth);
    await waitForAnalyses();

    const { analysis } = (await api.get(`/api/interviews/${interview._id}`).set(auth)).body.data.interview;
    expect(analysis.status).toBe('failed');
    expect(analysis.error).toMatch(/declined/);
  });

  it('maps API errors to friendly messages', async () => {
    parse.mockRejectedValue(
      new Anthropic.RateLimitError(429, { type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } }, 'slow down', new Headers())
    );
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth);
    await waitForAnalyses();
    const { analysis } = (await api.get(`/api/interviews/${interview._id}`).set(auth)).body.data.interview;
    expect(analysis.error).toMatch(/busy/);
  });

  it('can be re-run on demand', async () => {
    const { auth } = await registerUser(api);
    const interview = await createInterview(api, auth);
    await waitForAnalyses();

    const res = await api.post(`/api/interviews/${interview._id}/analyze`).set(auth);
    expect(res.status).toBe(202);
    await waitForAnalyses();
    expect(parse).toHaveBeenCalledTimes(2);
  });

  it('uses AI results in insights instead of keyword matching', async () => {
    const { auth } = await registerUser(api);
    await createInterview(api, auth, { date: '2026-09-01' });
    await createInterview(api, auth, { date: '2026-09-02', company: 'Beta' });
    await createInterview(api, auth, { date: '2026-09-03', company: 'Gamma' });
    await waitForAnalyses();

    const insights = (await api.get('/api/insights').set(auth)).body.data;
    expect(insights.analysisMode).toBe('ai');
    expect(insights.recurringWeaknesses.map((w) => [w.category, w.count])).toEqual([
      ['Technical Knowledge', 3],
      ['Confidence', 3],
    ]);
  });
});

describe('model answers', () => {
  it('stores a model answer with key points', async () => {
    const { auth } = await registerUser(api);
    const { question } = (await api.post('/api/questions').set(auth).send({ text: 'Inner vs left join?' })).body.data;
    const res = await api.post(`/api/questions/${question._id}/model-answer`).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data.question.modelAnswer).toMatch(/inner join keeps matching rows[\s\S]*Key points:\n- Inner: matches/i);
    expect(parse.mock.calls[0][0].output_config.effort).toBe('medium');
  });
});

describe('prep questions from a job description', () => {
  async function applicationWithJd(auth, jobDescription) {
    await createInterview(api, auth, { company: 'Device Co', role: 'Full Stack Developer' });
    const [app] = (await api.get('/api/applications').set(auth)).body.data.applications;
    if (jobDescription) await api.patch(`/api/applications/${app._id}`).set(auth).send({ jobDescription });
    return app;
  }

  it('needs a job description first', async () => {
    const { auth } = await registerUser(api);
    const app = await applicationWithJd(auth, '');
    const res = await api.post(`/api/applications/${app._id}/prep-questions`).set(auth);
    expect(res.status).toBe(400);
  });

  it('adds generated questions to the bank without duplicates', async () => {
    const { auth, user } = await registerUser(api);
    const app = await applicationWithJd(auth, 'Build REST APIs for connected devices.');
    await api.post('/api/questions').set(auth).send({ text: 'Why do you want to join us?' });

    const res = await api.post(`/api/applications/${app._id}/prep-questions`).set(auth);
    expect(res.status).toBe(201);
    expect(res.body.data.questions.map((q) => q.text)).toEqual(['How would you design a REST API for devices?']);
    expect(res.body.data.skipped).toBe(1);

    const saved = await Question.findOne({ userId: user.id, source: 'ai-prep' }).lean();
    expect(saved.applicationId.toString()).toBe(app._id);
    expect(saved.modelAnswer).toMatch(/Why it may come up: Core to the JD\.[\s\S]*How to approach it:\nResources/);

    // The JD and past weak areas are sent; the JD is fenced off as data.
    const prompt = parse.mock.calls.at(-1)[0].messages[0].content;
    expect(prompt).toMatch(/<job_description>\nBuild REST APIs/);
    expect(prompt).toMatch(/<past_weak_areas>/);
  });
});

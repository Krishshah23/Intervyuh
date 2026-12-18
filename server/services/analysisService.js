import crypto from 'crypto';
import Interview from '../models/Interview.js';
import { env } from '../config/env.js';
import { REFLECTION_FIELDS } from '../../shared/constants.js';
import { analyzeReflection } from './aiService.js';

const running = new Set();

export function hasReflection(interview) {
  return REFLECTION_FIELDS.some((field) => interview[field]?.trim());
}

/** Fingerprint of everything the analysis reads, so unchanged text isn't re-sent. */
export function reflectionHash(interview) {
  const parts = [interview.company, interview.role, interview.round, interview.result, interview.rating];
  for (const field of REFLECTION_FIELDS) parts.push(interview[field] ?? '');
  return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

/**
 * Starts an AI analysis in the background if this interview needs one.
 * The HTTP response doesn't wait for Claude; the client polls while the
 * status is "pending".
 */
export async function queueAnalysis(interview, { force = false } = {}) {
  if (!env.aiEnabled || interview.status !== 'Completed' || !hasReflection(interview)) return false;

  const hash = reflectionHash(interview);
  const current = interview.analysis ?? {};
  if (!force && current.sourceHash === hash && ['done', 'pending'].includes(current.status)) return false;

  await Interview.updateOne(
    { _id: interview._id },
    { $set: { 'analysis.status': 'pending', 'analysis.error': '', 'analysis.sourceHash': hash } }
  );
  interview.analysis = { ...(current.toObject?.() ?? current), status: 'pending', error: '', sourceHash: hash };

  const job = runAnalysis(interview._id, hash)
    .catch((err) => console.error('Interview analysis failed unexpectedly:', err))
    .finally(() => running.delete(job));
  running.add(job);
  return true;
}

export async function runAnalysis(interviewId, hash) {
  const interview = await Interview.findById(interviewId);
  // Edited again since this job started: the newer job will handle it.
  if (!interview || interview.analysis?.sourceHash !== hash) return;

  try {
    const result = await analyzeReflection(interview);
    await Interview.updateOne(
      { _id: interviewId, 'analysis.sourceHash': hash },
      {
        $set: {
          analysis: {
            status: 'done',
            summary: result.summary,
            strengths: result.strengths,
            weaknesses: result.weaknesses,
            model: result.model,
            analyzedAt: new Date(),
            error: '',
            sourceHash: hash,
          },
        },
      }
    );
  } catch (err) {
    const message = err?.statusCode ? err.message : 'The analysis failed. Please try again.';
    if (!err?.statusCode) console.error('Interview analysis failed:', err);
    await Interview.updateOne(
      { _id: interviewId, 'analysis.sourceHash': hash },
      { $set: { 'analysis.status': 'failed', 'analysis.error': message } }
    );
  }
}

/** Resolves once every background analysis has finished (used by tests and shutdown). */
export async function waitForAnalyses() {
  while (running.size) {
    await Promise.allSettled([...running]);
  }
}

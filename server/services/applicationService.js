import Application from '../models/Application.js';
import Interview from '../models/Interview.js';
import Question from '../models/Question.js';
import { normalizeKey, startOfTodayUTC } from '../utils/text.js';

export const ROUND_SUMMARY_FIELDS = 'company role date round result rating status applicationId checklist createdAt updatedAt';

/** Finds the user's application for this company + role, creating it if needed. */
export async function findOrCreateApplication(userId, company, role) {
  const companyKey = normalizeKey(company);
  const roleKey = normalizeKey(role);
  const filter = { userId, companyKey, roleKey };
  const update = { $setOnInsert: { userId, company: company.trim(), role: role.trim(), companyKey, roleKey } };

  try {
    return await Application.findOneAndUpdate(filter, update, { upsert: true, returnDocument: 'after' });
  } catch (err) {
    // Two concurrent upserts can race on the unique index; the loser just reads.
    if (err?.code === 11000) return Application.findOne(filter);
    throw err;
  }
}

/** Deletes an application once its last round is gone. Its questions are kept. */
export async function removeApplicationIfEmpty(userId, applicationId) {
  if (!applicationId) return;
  const remaining = await Interview.countDocuments({ userId, applicationId });
  if (remaining > 0) return;
  await Question.updateMany({ userId, applicationId }, { $set: { applicationId: null } });
  await Application.deleteOne({ _id: applicationId, userId });
}

/**
 * Overall state of an application, derived from its rounds:
 * an offer beats everything, then a rejection ends it, then anything still
 * scheduled makes it upcoming.
 */
export function deriveApplicationStatus(rounds, now = new Date()) {
  if (rounds.some((r) => r.result === 'Selected')) return 'Offer';
  if (rounds.some((r) => r.result === 'Rejected')) return 'Rejected';
  const today = startOfTodayUTC(now);
  if (rounds.some((r) => r.status === 'Scheduled' && new Date(r.date) >= today)) return 'Upcoming';
  return 'In progress';
}

export function summarizeApplication(application, rounds, now = new Date()) {
  const sorted = [...rounds].sort((a, b) => new Date(a.date) - new Date(b.date));
  return {
    _id: application._id,
    company: application.company,
    role: application.role,
    status: deriveApplicationStatus(sorted, now),
    hasJobDescription: Boolean(application.jobDescription?.trim()),
    roundCount: sorted.length,
    firstDate: sorted[0]?.date ?? null,
    lastDate: sorted.at(-1)?.date ?? null,
    rounds: sorted.map((r) => ({
      _id: r._id,
      round: r.round,
      date: r.date,
      result: r.result,
      status: r.status,
      rating: r.rating,
    })),
    createdAt: application.createdAt,
  };
}

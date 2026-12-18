import Interview from '../models/Interview.js';
import { findOrCreateApplication } from './applicationService.js';
import { syncQuestionsFromInterview } from './questionService.js';

/**
 * Brings data saved by older versions up to date. Safe to run on every
 * start: each step only touches records that still need it.
 */
export async function runMigrations({ log = console.log } = {}) {
  // 1. Interviews from before scheduling existed are all completed.
  const statusResult = await Interview.updateMany(
    { status: { $exists: false } },
    { $set: { status: 'Completed' } }
  );

  // 2. Group every round under an application.
  const unlinked = await Interview.find({ $or: [{ applicationId: { $exists: false } }, { applicationId: null }] }).select(
    '_id userId company role'
  );
  for (const interview of unlinked) {
    const application = await findOrCreateApplication(interview.userId, interview.company, interview.role);
    await Interview.updateOne({ _id: interview._id }, { $set: { applicationId: application._id } });
  }

  // 3. Seed the question bank from existing "Questions I couldn't answer".
  const unsynced = await Interview.find({ status: 'Completed', questionsSyncedAt: null });
  for (const interview of unsynced) {
    await syncQuestionsFromInterview(interview);
  }

  // 4. An AI analysis can't still be running after a restart.
  const interrupted = await Interview.updateMany(
    { 'analysis.status': 'pending' },
    { $set: { 'analysis.status': 'failed', 'analysis.error': 'The analysis was interrupted. Please try again.' } }
  );

  const changed = statusResult.modifiedCount + unlinked.length + unsynced.length + interrupted.modifiedCount;
  if (changed) {
    log(
      `Migrations: ${statusResult.modifiedCount} statuses set, ${unlinked.length} interviews grouped, ` +
        `${unsynced.length} synced to the question bank, ${interrupted.modifiedCount} interrupted analyses reset.`
    );
  }
}

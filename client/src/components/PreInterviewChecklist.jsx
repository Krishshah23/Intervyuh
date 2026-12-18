import { useChecklist } from '../hooks/queries';
import { CHECKLIST_ITEMS } from '../utils/constants';
import Card from './Card';
import Alert from './Alert';

/** The prep checklist for one upcoming interview, saved to the server. */
export default function PreInterviewChecklist({ interview }) {
  const checklist = useChecklist(interview._id);
  const done = new Set(interview.checklist ?? []);
  const completedCount = CHECKLIST_ITEMS.filter((item) => done.has(item)).length;
  const percent = Math.round((completedCount / CHECKLIST_ITEMS.length) * 100);

  return (
    <Card>
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Prep checklist</h2>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          {completedCount} / {CHECKLIST_ITEMS.length}
        </span>
      </div>
      <div
        className="mb-4 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
        role="progressbar"
        aria-label="Checklist progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-full rounded-full bg-zinc-900 transition-all dark:bg-zinc-100" style={{ width: `${percent}%` }} />
      </div>
      {checklist.isError && (
        <div className="mb-3">
          <Alert>{checklist.error.message}</Alert>
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {CHECKLIST_ITEMS.map((item) => {
          const checked = done.has(item);
          return (
            <li key={item}>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => checklist.mutate({ item, done: e.target.checked })}
                  className="h-4 w-4 shrink-0 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-600 dark:accent-zinc-100"
                />
                <span className={checked ? 'text-zinc-400 line-through' : ''}>{item}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Briefcase, Download, ListChecks, Plus, Search } from 'lucide-react';
import { useApplications, useInterviews } from '../hooks/queries';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { fetchExport } from '../services/configService';
import { Input, Select } from '../components/Field';
import Button, { ButtonLink } from '../components/Button';
import Badge from '../components/Badge';
import InterviewRow from '../components/InterviewRow';
import Pagination from '../components/Pagination';
import Skeleton from '../components/Skeleton';
import EmptyState from '../components/EmptyState';
import Alert from '../components/Alert';
import QueryError from '../components/QueryError';
import { RESULT_OPTIONS, ROUND_OPTIONS } from '../utils/constants';
import { downloadCsv, interviewsToCsv } from '../utils/csv';
import { formatDate, todayInputValue } from '../utils/format';

const SORT_LABELS = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  soonest: 'Upcoming first',
  highest: 'Highest rating',
  lowest: 'Lowest rating',
};

const FILTER_KEYS = ['search', 'status', 'result', 'round', 'sort', 'page', 'view'];

export default function Interviews() {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? '']));
  const view = params.view === 'applications' ? 'applications' : 'rounds';

  // The search box updates instantly; the URL (and the request) follow 300ms later.
  const [searchText, setSearchText] = useState(params.search);
  const debouncedSearch = useDebouncedValue(searchText.trim(), 300);

  function setParams(updates, { resetPage = true } = {}) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(updates)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        if (resetPage) next.delete('page');
        return next;
      },
      { replace: true }
    );
  }

  useEffect(() => {
    if (debouncedSearch !== (searchParams.get('search') ?? '')) setParams({ search: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  async function handleExport() {
    setExporting(true);
    setExportError('');
    try {
      // The whole history, not just the page or filter on screen.
      const data = await fetchExport();
      downloadCsv(`interviews-${todayInputValue()}.csv`, interviewsToCsv(data.interviews));
    } catch (err) {
      setExportError(err.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Interviews</h1>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleExport} loading={exporting}>
            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
          </Button>
          <ButtonLink to="/interviews/new">
            <Plus className="h-4 w-4" aria-hidden="true" /> Add interview
          </ButtonLink>
        </div>
      </div>

      {exportError && <Alert>{exportError}</Alert>}

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div role="tablist" aria-label="View" className="inline-flex rounded-lg border border-zinc-200 p-0.5 dark:border-zinc-800">
            {[
              ['rounds', 'Rounds', ListChecks],
              ['applications', 'Applications', Briefcase],
            ].map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={view === value}
                onClick={() => setParams({ view: value === 'rounds' ? '' : value })}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${
                  view === value
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
            <Input
              type="search"
              aria-label="Search by company or role"
              className="pl-9"
              placeholder="Search by company or role"
              maxLength={100}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>
        </div>

        {view === 'rounds' && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Select aria-label="Filter by status" value={params.status} onChange={(e) => setParams({ status: e.target.value })}>
              <option value="">All interviews</option>
              <option value="Completed">Done</option>
              <option value="Scheduled">Upcoming</option>
            </Select>
            <Select aria-label="Filter by result" value={params.result} onChange={(e) => setParams({ result: e.target.value })}>
              <option value="">All results</option>
              {RESULT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
            <Select aria-label="Filter by round" value={params.round} onChange={(e) => setParams({ round: e.target.value })}>
              <option value="">All rounds</option>
              {ROUND_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
            <Select aria-label="Sort" value={params.sort || 'newest'} onChange={(e) => setParams({ sort: e.target.value === 'newest' ? '' : e.target.value })}>
              {Object.entries(SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {view === 'rounds' ? (
        <RoundsList params={params} search={debouncedSearch} onPageChange={(page) => setParams({ page: page > 1 ? String(page) : '' }, { resetPage: false })} />
      ) : (
        <ApplicationsList search={debouncedSearch} />
      )}
    </div>
  );
}

function RoundsList({ params, search, onPageChange }) {
  const query = useMemo(() => {
    const q = { page: Number(params.page) || 1, sort: params.sort || 'newest' };
    if (search) q.search = search;
    if (params.status) q.status = params.status;
    if (params.result) q.result = params.result;
    if (params.round) q.round = params.round;
    return q;
  }, [params.page, params.sort, params.status, params.result, params.round, search]);

  const { data, error, isPending, isFetching, isPlaceholderData, refetch } = useInterviews(query);
  const hasFilters = Boolean(search || params.status || params.result || params.round);

  if (isPending) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    );
  }

  if (error && !data) return <QueryError error={error} onRetry={refetch} retrying={isFetching} />;

  const { interviews, pagination } = data;

  if (interviews.length === 0) {
    return hasFilters ? (
      <EmptyState icon={Search} title="No interviews match your filters." description="Try a different search or filter." />
    ) : (
      <EmptyState
        icon={ListChecks}
        title="Your interview journey starts here."
        description="Log your first interview and start tracking what you learn."
        action={
          <ButtonLink to="/interviews/new" className="mt-2">
            <Plus className="h-4 w-4" aria-hidden="true" /> Add first interview
          </ButtonLink>
        }
      />
    );
  }

  return (
    <div className={`flex flex-col gap-2 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`} aria-busy={isFetching}>
      {error && <QueryError error={error} onRetry={refetch} retrying={isFetching} />}
      {interviews.map((interview) => (
        <InterviewRow key={interview._id} interview={interview} />
      ))}
      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        total={pagination.total}
        onPageChange={(page) => {
          onPageChange(page);
          window.scrollTo({ top: 0 });
        }}
        disabled={isPlaceholderData}
      />
    </div>
  );
}

function ApplicationsList({ search }) {
  const { data, error, isPending, isFetching, refetch } = useApplications();

  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    return (data ?? []).filter((a) => !term || a.company.toLowerCase().includes(term) || a.role.toLowerCase().includes(term));
  }, [data, search]);

  if (isPending) {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }
  if (error) return <QueryError error={error} onRetry={refetch} retrying={isFetching} />;
  if (filtered.length === 0) {
    return search ? (
      <EmptyState icon={Search} title="No applications match your search." />
    ) : (
      <EmptyState
        icon={Briefcase}
        title="No applications yet."
        description="Each company and role you interview for becomes an application, with all its rounds in one place."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {filtered.map((app) => (
        <Link
          key={app._id}
          to={`/applications/${app._id}`}
          className="flex flex-col gap-3 rounded-xl border border-zinc-200 p-4 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{app.company}</p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{app.role}</p>
            </div>
            <Badge>{app.status}</Badge>
          </div>
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400" aria-label="Rounds">
            {app.rounds.map((round, i) => (
              <li key={round._id} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden="true">→</span>}
                <span className={round.status === 'Scheduled' ? 'italic' : ''}>{round.round}</span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-zinc-400">
            {app.roundCount} round{app.roundCount === 1 ? '' : 's'}
            {app.lastDate && ` · latest ${formatDate(app.lastDate)}`}
          </p>
        </Link>
      ))}
    </div>
  );
}

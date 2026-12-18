import { Suspense } from 'react';
import { Link, NavLink, Outlet, matchPath, useLocation } from 'react-router-dom';
import { BarChart3, BookMarked, LayoutDashboard, ListChecks, LogOut, Moon, PlusCircle, Settings, Sun } from 'lucide-react';
import { useAuth } from '../context/auth';
import { useTheme } from '../context/theme';
import { PageLoader } from '../components/Spinner';
import ErrorBoundary from '../components/ErrorBoundary';

// `match` decides when an item is highlighted, so "Add" (/interviews/new)
// doesn't also light up "Interviews".
const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, match: ['/dashboard'] },
  {
    to: '/interviews',
    label: 'Interviews',
    icon: ListChecks,
    match: ['/interviews', '/interviews/:id', '/interviews/:id/edit', '/applications/:id'],
    exclude: ['/interviews/new'],
  },
  { to: '/interviews/new', label: 'Add', icon: PlusCircle, match: ['/interviews/new'] },
  { to: '/questions', label: 'Questions', icon: BookMarked, match: ['/questions'] },
  { to: '/insights', label: 'Insights', icon: BarChart3, match: ['/insights'] },
];

function isActive(item, pathname) {
  if (item.exclude?.some((pattern) => matchPath(pattern, pathname))) return false;
  return item.match.some((pattern) => matchPath(pattern, pathname));
}

const iconButton =
  'rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();

  return (
    <div className="flex min-h-screen flex-col bg-white dark:bg-zinc-950">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4 dark:bg-white dark:text-zinc-900"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/dashboard" className="whitespace-nowrap text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Interview Journal
            </Link>
            <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map((item) => {
                const active = isActive(item, pathname);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={iconButton}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <NavLink
              to="/settings"
              aria-label="Settings"
              className={({ isActive: active }) => `${iconButton} ${active ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100' : ''}`}
            >
              <Settings className="h-4 w-4" />
            </NavLink>
            <span className="hidden max-w-40 truncate px-2 text-sm text-zinc-500 lg:inline dark:text-zinc-400">{user?.name}</span>
            <button type="button" onClick={logout} aria-label="Log out" className={iconButton}>
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-6">
        {/* Keyed by path so an error on one page clears when you navigate away. */}
        <ErrorBoundary key={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-zinc-200 bg-white py-2 md:hidden dark:border-zinc-800 dark:bg-zinc-950"
      >
        {NAV_ITEMS.map((item) => {
          const active = isActive(item, pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-medium ${
                active ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400'
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

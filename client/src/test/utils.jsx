import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/auth';
import { ThemeContext } from '../context/theme';

export const testUser = { id: 'u1', name: 'Test User', email: 'test@example.com' };

/** Renders with a fresh query client, a router and stub auth/theme contexts. */
export function renderWithProviders(ui, { route = '/', auth = {}, theme = {} } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const authValue = { user: testUser, status: 'ready', logout: () => {}, startSession: () => {}, updateUser: () => {}, ...auth };
  const themeValue = { theme: 'light', toggleTheme: () => {}, ...theme };
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={authValue}>
          <ThemeContext.Provider value={themeValue}>
            <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
          </ThemeContext.Provider>
        </AuthContext.Provider>
      </QueryClientProvider>
    ),
  };
}

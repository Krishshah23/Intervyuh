import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import AppLayout from './AppLayout';
import { renderWithProviders } from '../test/utils';

function renderAt(route) {
  renderWithProviders(
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="*" element={<p>page</p>} />
      </Route>
    </Routes>,
    { route }
  );
}

function currentNavItems() {
  // Desktop and mobile navs both render; take the desktop one.
  const [desktopNav] = screen.getAllByRole('navigation', { name: 'Main' });
  return [...desktopNav.querySelectorAll('[aria-current="page"]')].map((el) => el.textContent.trim());
}

describe('AppLayout navigation', () => {
  it('highlights only "Add" on the add page', () => {
    renderAt('/interviews/new');
    expect(currentNavItems()).toEqual(['Add']);
  });

  it('highlights "Interviews" on an interview, its edit page and an application', () => {
    for (const route of ['/interviews', '/interviews/abc', '/interviews/abc/edit', '/applications/xyz']) {
      renderAt(route);
      expect(currentNavItems()).toEqual(['Interviews']);
      document.body.innerHTML = '';
    }
  });
});

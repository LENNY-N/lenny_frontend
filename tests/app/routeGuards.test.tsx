import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { AccountResponse } from '@/api/types';
import { RequireRole } from '@/app/guards/RequireRole';
import { AuthSessionProvider } from '@/features/auth/AuthContext';
import { createSessionStore } from '@/features/auth/sessionStore';

function buildAccount(roles: AccountResponse['roles'], status: AccountResponse['status'] = 'ACTIVE'): AccountResponse {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    email: 'user@example.test',
    phone: null,
    status,
    roles,
    contactVerification: { emailVerified: true, phoneVerified: false },
    marketplaceVerifications: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  };
}

describe('RequireRole route guard', () => {
  it('redirects unauthenticated visitors to /auth/login', () => {
    const store = createSessionStore();

    render(
      <AuthSessionProvider sessionStore={store}>
        <MemoryRouter
          initialEntries={['/customer']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <Routes>
            <Route path="/auth/login" element={<div>Login Page</div>} />
            <Route
              path="/customer"
              element={
                <RequireRole allowedRoles={['CUSTOMER']}>
                  <div>Customer Dashboard</div>
                </RequireRole>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthSessionProvider>,
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Customer Dashboard')).not.toBeInTheDocument();
  });

  it('blocks CUSTOMER from accessing /admin and renders access-denied boundary or role redirect', () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'jwt-cust',
      accessTokenExpiresAt: '2026-12-01T00:00:00Z',
      refreshToken: 'refresh-cust',
      refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
      user: buildAccount(['CUSTOMER']),
    });

    render(
      <AuthSessionProvider sessionStore={store}>
        <MemoryRouter
          initialEntries={['/admin']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <Routes>
            <Route path="/auth/login" element={<div>Login Page</div>} />
            <Route
              path="/admin"
              element={
                <RequireRole allowedRoles={['ADMIN']}>
                  <div>Admin Console</div>
                </RequireRole>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthSessionProvider>,
    );

    expect(screen.queryByText('Admin Console')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/access denied/i);
  });

  it('clears inactive (SUSPENDED/DEACTIVATED) accounts and redirects to /auth/login', () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'jwt-suspended',
      accessTokenExpiresAt: '2026-12-01T00:00:00Z',
      refreshToken: 'refresh-suspended',
      refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
      user: buildAccount(['SERVICE_PROVIDER'], 'SUSPENDED'),
    });

    render(
      <AuthSessionProvider sessionStore={store}>
        <MemoryRouter
          initialEntries={['/provider']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <Routes>
            <Route path="/auth/login" element={<div>Login Page</div>} />
            <Route
              path="/provider"
              element={
                <RequireRole allowedRoles={['SERVICE_PROVIDER']}>
                  <div>Provider Dashboard</div>
                </RequireRole>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthSessionProvider>,
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(store.getSnapshot().isAuthenticated).toBe(false);
  });

  it('allows matching ACTIVE role through to protected route content', () => {
    const store = createSessionStore();
    store.setSession({
      tokenType: 'Bearer',
      accessToken: 'jwt-admin',
      accessTokenExpiresAt: '2026-12-01T00:00:00Z',
      refreshToken: 'refresh-admin',
      refreshTokenExpiresAt: '2026-12-30T00:00:00Z',
      user: buildAccount(['ADMIN'], 'ACTIVE'),
    });

    render(
      <AuthSessionProvider sessionStore={store}>
        <MemoryRouter
          initialEntries={['/admin']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <Routes>
            <Route
              path="/admin"
              element={
                <RequireRole allowedRoles={['ADMIN']}>
                  <div>Admin Console</div>
                </RequireRole>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthSessionProvider>,
    );

    expect(screen.getByText('Admin Console')).toBeInTheDocument();
  });
});

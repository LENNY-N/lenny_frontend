import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { AccountRole } from '@/api/types';
import { Button, Card } from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';

export interface RequireRoleProps {
  allowedRoles: AccountRole[];
  children: ReactNode;
}

/**
 * Resolves the default workspace route for an authenticated user's primary role.
 */
export function getDefaultHomeForRoles(roles: AccountRole[]): string {
  if (roles.includes('ADMIN')) return '/admin';
  if (roles.includes('SERVICE_PROVIDER')) return '/provider';
  if (roles.includes('CUSTOMER')) return '/customer';
  return '/';
}

/**
 * Web route guard enforcing:
 * 1. Authenticated session presence (redirects to `/auth/login` preserving `state.from`)
 * 2. Active account status (`ACTIVE` only; `SUSPENDED` / `DEACTIVATED` clears session cleanly)
 * 3. Role authorization (`CUSTOMER`, `SERVICE_PROVIDER`, `ADMIN`)
 */
export function RequireRole({ allowedRoles, children }: RequireRoleProps) {
  const location = useLocation();
  const { session, sessionStore } = useAuthSession();

  const isInactiveAccount =
    session.isAuthenticated && session.user !== null && session.user.status !== 'ACTIVE';

  useEffect(() => {
    if (isInactiveAccount) {
      sessionStore.clearSession('identity.account_inactive');
    }
  }, [isInactiveAccount, sessionStore]);

  if (!session.isAuthenticated || !session.user) {
    return <Navigate to="/auth/login" replace state={{ from: location }} />;
  }

  if (isInactiveAccount) {
    return <Navigate to="/auth/login" replace state={{ from: location }} />;
  }

  const hasAllowedRole = session.user.roles.some((role) => allowedRoles.includes(role));
  if (!hasAllowedRole) {
    const home = getDefaultHomeForRoles(session.user.roles);
    return (
      <div style={{ padding: '2rem', maxWidth: '560px', marginInline: 'auto' }}>
        <Card padding="lg">
          <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Access denied</h1>
            <p style={{ color: 'var(--color-text-secondary)' }}>
              Your account role does not permit access to this workspace area.
            </p>
            <div>
              <a href={home}>
                <Button variant="primary">Return to my workspace</Button>
              </a>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

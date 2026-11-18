import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AuthResponse, PreferredLanguage } from '@/api/types';
import { AppRouter } from '@/app/router';

export interface RenderAppOptions {
  language?: PreferredLanguage;
  authResponse?: AuthResponse;
}

/**
 * Renders the real `<AppRouter />` at the requested URL path with optional
 * pre-seeded language preference or authenticated browser session.
 */
export function renderAppAt(path: string, options: RenderAppOptions = {}) {
  if (options.language) {
    window.localStorage.setItem('lenny.web.ui.language', options.language);
  }
  if (options.authResponse) {
    window.sessionStorage.setItem(
      'lenny.web.auth.session',
      JSON.stringify({
        accessToken: options.authResponse.accessToken,
        accessTokenExpiresAt: options.authResponse.accessTokenExpiresAt,
        refreshToken: options.authResponse.refreshToken,
        refreshTokenExpiresAt: options.authResponse.refreshTokenExpiresAt,
        user: options.authResponse.user,
      }),
    );
  }

  window.history.pushState({}, '', path);
  const user = userEvent.setup();
  const result = render(<AppRouter />);
  return { user, ...result };
}

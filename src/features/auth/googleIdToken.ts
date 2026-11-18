import { ApiError } from '@/api/problemDetail';

declare global {
  interface Window {
    __LENNY_GOOGLE_ID_TOKEN_PROVIDER__?: () => Promise<string> | string;
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          prompt: (
            listener?: (notification: {
              isNotDisplayed?: () => boolean;
              isSkippedMoment?: () => boolean;
            }) => void,
          ) => void;
        };
      };
    };
  }
}

/**
 * Obtains a Google Identity Services ID token from the browser client SDK
 * (or test harness hook). Never sent as a platform Bearer header directly;
 * exchanged via `/api/v1/auth/google` or `/api/v1/me/auth-identities/google`.
 */
export async function acquireGoogleIdToken(): Promise<string> {
  if (typeof window.__LENNY_GOOGLE_ID_TOKEN_PROVIDER__ === 'function') {
    const token = await window.__LENNY_GOOGLE_ID_TOKEN_PROVIDER__();
    if (!token) {
      throw new ApiError({
        title: 'Google authentication cancelled',
        status: 400,
        detail: 'No Google ID token was returned.',
        code: 'identity.google_auth_unavailable',
      });
    }
    return token;
  }

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const gis = window.google?.accounts?.id;
  if (clientId && gis) {
    return new Promise<string>((resolve, reject) => {
      gis.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response.credential) {
            resolve(response.credential);
          } else {
            reject(
              new ApiError({
                title: 'Google Sign-In failed',
                status: 401,
                detail: 'Google did not provide a valid ID credential.',
                code: 'identity.google_auth_unavailable',
              }),
            );
          }
        },
      });
      gis.prompt((notification) => {
        if (notification?.isNotDisplayed?.() || notification?.isSkippedMoment?.()) {
          reject(
            new ApiError({
              title: 'Google prompt dismissed',
              status: 400,
              detail: 'Google Sign-In prompt could not be displayed in this browser session.',
              code: 'identity.google_auth_unavailable',
            }),
          );
        }
      });
    });
  }

  throw new ApiError({
    title: 'Google Sign-In unavailable',
    status: 503,
    detail:
      'Google Identity Services client ID is not configured in this environment. Please use email and password.',
    code: 'identity.google_auth_unavailable',
  });
}

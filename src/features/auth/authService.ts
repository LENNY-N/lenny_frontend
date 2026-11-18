import type { HttpClient } from '@/api/httpClient';
import { ApiError, hasProblemCode } from '@/api/problemDetail';
import type {
  AccountResponse,
  AccountRole,
  AuthResponse,
  CustomerOnboardingStatusResponse,
  CustomerRegistrationRequest,
  ExternalIdentityResponse,
  GoogleAuthRequest,
  GoogleLinkRequest,
  LoginRequest,
  ProviderOnboardingStatusResponse,
  RegistrationRequest,
} from '@/api/types';
import type { SessionStore } from './sessionStore';

const E164_PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;
const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

export interface CreateAuthServiceOptions {
  httpClient: HttpClient;
  sessionStore: SessionStore;
}

export interface AuthService {
  registerCustomer(input: CustomerRegistrationRequest): Promise<AuthResponse>;
  registerServiceProvider(input: RegistrationRequest): Promise<AuthResponse>;
  login(input: LoginRequest): Promise<AuthResponse>;
  authenticateWithGoogle(input: {
    idToken: string;
    requestedRole?: Exclude<AccountRole, 'ADMIN'> | null;
    phone?: string | null;
  }): Promise<AuthResponse>;
  linkGoogleIdentity(idToken?: string): Promise<ExternalIdentityResponse>;
  logout(): Promise<void>;
  getCurrentAccount(): Promise<AccountResponse>;
  getCustomerOnboarding(): Promise<CustomerOnboardingStatusResponse>;
  getProviderOnboarding(): Promise<ProviderOnboardingStatusResponse>;
}

function validatePasswordLength(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(
      `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
    );
  }
}

function validateOptionalPhone(phone: string | null | undefined): string | undefined {
  if (phone === null || phone === undefined || phone.trim() === '') {
    return undefined;
  }
  const trimmed = phone.trim();
  if (!E164_PHONE_REGEX.test(trimmed)) {
    throw new Error('Phone number must be in E.164 format (e.g. +251911234567).');
  }
  return trimmed;
}

/**
 * Domain service encapsulating Customer/Provider registration, native login,
 * Google Web ID-token exchange, explicit Google account linking, logout,
 * and explicit onboarding readiness checks.
 */
export function createAuthService({ httpClient, sessionStore }: CreateAuthServiceOptions): AuthService {
  return {
    async registerCustomer(input) {
      validatePasswordLength(input.password);
      // Customer registration intentionally sends ONLY { email, password }.
      const payload: CustomerRegistrationRequest = {
        email: input.email.trim(),
        password: input.password,
      };
      const authResponse = await httpClient.post<AuthResponse>(
        '/auth/register/customers',
        payload,
        { auth: 'none' },
      );
      sessionStore.setSession(authResponse);
      return authResponse;
    },

    async registerServiceProvider(input) {
      validatePasswordLength(input.password);
      const normalizedPhone = validateOptionalPhone(input.phone);
      const payload: RegistrationRequest = {
        email: input.email.trim(),
        password: input.password,
        ...(normalizedPhone ? { phone: normalizedPhone } : {}),
      };
      const authResponse = await httpClient.post<AuthResponse>(
        '/auth/register/service-providers',
        payload,
        { auth: 'none' },
      );
      sessionStore.setSession(authResponse);
      return authResponse;
    },

    async login(input) {
      const payload: LoginRequest = {
        email: input.email.trim(),
        password: input.password,
      };
      const authResponse = await httpClient.post<AuthResponse>('/auth/login', payload, {
        auth: 'none',
      });
      sessionStore.setSession(authResponse);
      return authResponse;
    },

    async authenticateWithGoogle(input) {
      const normalizedPhone = validateOptionalPhone(input.phone);
      const payload: GoogleAuthRequest = {
        idToken: input.idToken,
        ...(input.requestedRole ? { requestedRole: input.requestedRole } : {}),
        ...(normalizedPhone ? { phone: normalizedPhone } : {}),
      };

      try {
        // Google ID token is exchanged in the JSON body; NEVER sent in Authorization: Bearer.
        const authResponse = await httpClient.post<AuthResponse>('/auth/google', payload, {
          auth: 'none',
        });
        sessionStore.setPendingGoogleIdToken(null);
        sessionStore.setSession(authResponse);
        return authResponse;
      } catch (error) {
        if (hasProblemCode(error, 'identity.google_account_link_required')) {
          sessionStore.setPendingGoogleIdToken(input.idToken);
        }
        throw error;
      }
    },

    async linkGoogleIdentity(explicitIdToken) {
      const tokenToLink = explicitIdToken ?? sessionStore.getPendingGoogleIdToken();
      if (!tokenToLink) {
        throw new ApiError({
          title: 'Google token required',
          status: 400,
          detail: 'Please sign in with Google again before linking your account.',
          code: 'identity.google_token_missing',
        });
      }

      const payload: GoogleLinkRequest = { idToken: tokenToLink };
      const result = await httpClient.post<ExternalIdentityResponse>(
        '/me/auth-identities/google',
        payload,
        { auth: 'bearer' },
      );
      sessionStore.setPendingGoogleIdToken(null);
      return result;
    },

    async logout() {
      try {
        if (sessionStore.getSnapshot().accessToken) {
          await httpClient.post<void>('/auth/logout', undefined, { auth: 'bearer' });
        }
      } catch (error) {
        // Clear session locally even if the server token was already invalidated/expired.
        if (error instanceof ApiError && error.status !== 401) {
          sessionStore.clearSession('manual_logout');
          throw error;
        }
      } finally {
        sessionStore.clearSession('manual_logout');
      }
    },

    async getCurrentAccount() {
      const account = await httpClient.get<AccountResponse>('/me', { auth: 'bearer' });
      sessionStore.updateUser(account);
      return account;
    },

    async getCustomerOnboarding() {
      return httpClient.get<CustomerOnboardingStatusResponse>('/customers/me/onboarding', {
        auth: 'bearer',
      });
    },

    async getProviderOnboarding() {
      return httpClient.get<ProviderOnboardingStatusResponse>('/providers/me/onboarding', {
        auth: 'bearer',
      });
    },
  };
}

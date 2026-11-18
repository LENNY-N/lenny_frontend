import { http, HttpResponse } from 'msw';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  BlockResponse,
  ContactVerificationResponse,
  CustomerProfileResponse,
  DistrictResponse,
  ExternalIdentityResponse,
  PhoneOtpRequestedResponse,
  PreferencesResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const DISTRICTS: DistrictResponse[] = [
  { id: 'bole', name: 'Bole', city: 'Addis Ababa' },
  { id: 'yeka', name: 'Yeka', city: 'Addis Ababa' },
];

const BLOCKED_ID = '99999999-9999-9999-9999-999999999999';

function makeAuth(overrides: Partial<AccountResponse> = {}): AuthResponse {
  return {
    tokenType: 'Bearer',
    accessToken: 'jwt-settings-1',
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: 'ref-settings-1',
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user: {
      id: 'acc-set-1',
      email: 'sara@example.test',
      phone: '+251911234567',
      status: 'ACTIVE',
      roles: ['CUSTOMER'],
      contactVerification: { emailVerified: true, phoneVerified: false },
      marketplaceVerifications: [{ role: 'CUSTOMER', status: 'APPROVED' }],
      createdAt: '2026-11-01T08:00:00Z',
      updatedAt: '2026-11-01T08:00:00Z',
      ...overrides,
    },
  };
}

const SAMPLE_PROFILE: CustomerProfileResponse = {
  accountId: 'acc-set-1',
  email: 'sara@example.test',
  emailVerified: true,
  fullName: 'Sara Tadesse',
  phone: '+251911234567',
  phoneVerified: false,
  preferredLanguage: 'EN',
  profilePhotoUrl: null,
  serviceAreaId: 'bole',
  serviceAreaName: 'Bole',
  setupComplete: true,
  createdAt: '2026-11-01T08:00:00Z',
  updatedAt: '2026-11-18T08:00:00Z',
};

describe('Account Settings, Security & Blocks (/settings)', () => {
  it('uploads & deletes profile photo via Blob URL (10 MiB limit, no Change Password), verifies Phone OTP, links Google handling 400/409, unblocks accounts, updates EN/AM preferences, and logs out', async () => {
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:http://localhost/settings-avatar-1');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    window.__LENNY_GOOGLE_ID_TOKEN_PROVIDER__ = () => 'google-id-token-settings';

    let profileState = { ...SAMPLE_PROFILE };
    let prefsState: PreferencesResponse = {
      preferredLanguage: 'EN',
      marketplaceNotificationsEnabled: true,
      communicationNotificationsEnabled: true,
      supportNotificationsEnabled: true,
      updatedAt: '2026-11-18T08:00:00Z',
    };
    let blocks: BlockResponse[] = [
      {
        blockedAccountId: BLOCKED_ID,
        reasonCategory: 'SPAM',
        createdAt: '2026-11-17T10:00:00Z',
      },
    ];
    let googleLinkAttempt = 0;
    let logoutCalled = false;
    let photoUploadPartNameOk = false;

    server.use(
      http.get('/api/v1/me', () => HttpResponse.json(makeAuth().user)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/customers/me/profile', () => HttpResponse.json(profileState)),
      http.put('/api/v1/customers/me/profile', async ({ request }) => {
        const body = (await request.json()) as {
          fullName: string;
          phone: string | null;
          preferredLanguage: string;
          serviceAreaId: string;
        };
        profileState = {
          ...profileState,
          fullName: body.fullName,
          phone: body.phone,
          preferredLanguage: body.preferredLanguage,
          serviceAreaId: body.serviceAreaId,
          serviceAreaName: DISTRICTS.find((d) => d.id === body.serviceAreaId)?.name ?? body.serviceAreaId,
        };
        return HttpResponse.json(profileState);
      }),
      http.put('/api/v1/me/profile-photo', async ({ request }) => {
        const fd = await request.formData();
        photoUploadPartNameOk = fd.get('file') instanceof File;
        profileState = {
          ...profileState,
          profilePhotoUrl: '/api/v1/me/profile-photo?v=set-v1',
        };
        return HttpResponse.json({ profilePhotoUrl: profileState.profilePhotoUrl });
      }),
      http.get('/api/v1/me/profile-photo', () =>
        new HttpResponse(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
        }),
      ),
      http.delete('/api/v1/me/profile-photo', () => {
        profileState = { ...profileState, profilePhotoUrl: null };
        return new HttpResponse(null, { status: 204 });
      }),
      http.post('/api/v1/me/contact-verification/phone/otp', () =>
        HttpResponse.json<PhoneOtpRequestedResponse>(
          {
            challengeId: 'chal-set-1',
            expiresAt: new Date(Date.now() + 300_000).toISOString(),
            resendAvailableAt: new Date(Date.now() + 800).toISOString(),
          },
          { status: 202 },
        ),
      ),
      http.post('/api/v1/me/contact-verification/phone/otp/verify', () => {
        profileState = { ...profileState, phoneVerified: true };
        return HttpResponse.json<ContactVerificationResponse>({
          emailVerified: true,
          phoneVerified: true,
        });
      }),
      http.post('/api/v1/me/auth-identities/google', () => {
        googleLinkAttempt += 1;
        if (googleLinkAttempt === 1) {
          return HttpResponse.json(
            {
              title: 'Email Mismatch',
              status: 400,
              detail: 'Google verified email does not match account email.',
              code: 'identity.google_email_mismatch',
              requestId: 'req-g-400',
            },
            { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        if (googleLinkAttempt === 2) {
          return HttpResponse.json(
            {
              title: 'Already Linked',
              status: 409,
              detail: 'Google identity is already linked.',
              code: 'identity.google_already_linked',
              requestId: 'req-g-409',
            },
            { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json<ExternalIdentityResponse>({
          provider: 'GOOGLE',
          verifiedEmail: 'sara@example.test',
          linkedAt: '2026-11-18T10:00:00Z',
        });
      }),
      http.get('/api/v1/me/preferences', () => HttpResponse.json(prefsState)),
      http.put('/api/v1/me/preferences', async ({ request }) => {
        const body = (await request.json()) as PreferencesResponse;
        prefsState = { ...body, updatedAt: '2026-11-18T10:01:00Z' };
        return HttpResponse.json(prefsState);
      }),
      http.get('/api/v1/me/blocks', () => HttpResponse.json(blocks)),
      http.delete(`/api/v1/me/blocks/${BLOCKED_ID}`, () => {
        blocks = [];
        return new HttpResponse(null, { status: 204 });
      }),
      http.post('/api/v1/auth/logout', () => {
        logoutCalled = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const { user, container, unmount } = renderAppAt('/settings', {
      authResponse: makeAuth(),
    });

    expect(await screen.findByDisplayValue('Sara Tadesse')).toBeInTheDocument();

    // No Change Password form & enforces 10 MiB photo copy (never 5MB)
    expect(container.textContent ?? '').not.toMatch(/change password|5mb/i);
    expect(screen.getByText(/10 MiB/i)).toBeInTheDocument();

    // Email is read-only for customers
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute('readonly');

    // Upload & delete profile photo
    const photoInput = screen.getByLabelText(/upload photo/i);
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], 'avatar.png', {
      type: 'image/png',
    });
    await user.upload(photoInput, pngFile);
    await waitFor(() => {
      expect(photoUploadPartNameOk).toBe(true);
      expect(createObjectUrlSpy).toHaveBeenCalled();
    });
    expect(screen.getByAltText(/account profile photo/i)).toHaveAttribute(
      'src',
      'blob:http://localhost/settings-avatar-1',
    );

    await user.click(screen.getByRole('button', { name: /remove photo/i }));
    await waitFor(() => {
      expect(screen.queryByAltText(/account profile photo/i)).not.toBeInTheDocument();
    });

    // Phone OTP flow
    await user.click(screen.getByRole('button', { name: /send otp code/i }));
    expect(await screen.findByRole('button', { name: /resend in/i })).toBeDisabled();
    await user.type(screen.getByLabelText(/6-digit verification code/i), '123456');
    await user.click(screen.getByRole('button', { name: /verify phone/i }));
    expect(await screen.findByText(/phone verified/i)).toBeInTheDocument();

    // Google Linking: 400 -> 409 -> 200
    const linkBtn = screen.getByRole('button', { name: /link google account/i });
    await user.click(linkBtn);
    expect(await screen.findByRole('alert')).toHaveTextContent('identity.google_email_mismatch');

    await user.click(linkBtn);
    expect(await screen.findByRole('alert')).toHaveTextContent('identity.google_already_linked');

    await user.click(linkBtn);
    expect(await screen.findByText(/google linked: sara@example.test/i)).toBeInTheDocument();

    // Blocked accounts + Unblock preserving message history & booking obligations
    expect(screen.getByText(BLOCKED_ID)).toBeInTheDocument();
    expect(screen.getByText(/unblocking preserves message history/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /unblock/i }));
    await waitFor(() => {
      expect(screen.queryByText(BLOCKED_ID)).not.toBeInTheDocument();
    });

    // Update language to AM -> syncs with global LanguageProvider immediately
    await user.click(screen.getByRole('button', { name: /amharic \(አማርኛ\)/i }));
    await waitFor(() => {
      expect(document.documentElement.lang).toBe('am');
    });

    // Log out calls POST /api/v1/auth/logout and clears session
    await user.click(screen.getByRole('button', { name: /ውጣ|log out/i }));
    await waitFor(() => {
      expect(logoutCalled).toBe(true);
      expect(window.sessionStorage.getItem('lenny.web.auth.session')).toBeNull();
    });

    unmount();
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:http://localhost/settings-avatar-1');
    delete window.__LENNY_GOOGLE_ID_TOKEN_PROVIDER__;
  });
});

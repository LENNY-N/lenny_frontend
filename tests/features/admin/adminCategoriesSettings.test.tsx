import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type {
  AccountResponse,
  AuthResponse,
  CategoryResponse,
  PreferencesResponse,
  UpdatePreferencesRequest,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const ADMIN_ID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const ROOT_PLUMBING_ID = 'cat-root-1111-1111-111111111111';
const SUB_PIPE_ID = 'cat-sub-1111-1111-111111111111';
const ROOT_ARCHIVED_ID = 'cat-root-2222-2222-222222222222';

function makeAuth(role: 'ADMIN' | 'CUSTOMER' | 'SERVICE_PROVIDER' = 'ADMIN'): AuthResponse {
  const user: AccountResponse = {
    id: ADMIN_ID,
    email: role === 'ADMIN' ? 'ops.settings@lenny.et' : `${role.toLowerCase()}@example.test`,
    phone: '+251911234567',
    status: 'ACTIVE',
    roles: [role],
    contactVerification: { emailVerified: true, phoneVerified: true },
    marketplaceVerifications: [{ role, status: 'APPROVED' }],
    createdAt: '2026-11-01T08:00:00Z',
    updatedAt: '2026-11-01T08:00:00Z',
  };
  return {
    tokenType: 'Bearer',
    accessToken: `jwt-${role.toLowerCase()}-settings`,
    accessTokenExpiresAt: '2026-12-01T12:00:00Z',
    refreshToken: `ref-${role.toLowerCase()}-settings`,
    refreshTokenExpiresAt: '2026-12-30T12:00:00Z',
    user,
  };
}

function makeCategories(): CategoryResponse[] {
  return [
    {
      id: ROOT_PLUMBING_ID,
      name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
      description: 'Pipe leak repairs, fixtures, and tank connections.',
      parentId: null,
      active: true,
      subcategories: [
        {
          id: SUB_PIPE_ID,
          name: { en: 'Pipe Leak Repair', am: 'የቧንቧ ፍሳሽ ጥገና' },
          description: 'Copper and PPR joint leak sealing.',
          parentId: ROOT_PLUMBING_ID,
          active: false,
          subcategories: [],
          createdAt: '2026-11-01T00:00:00Z',
          updatedAt: '2026-11-05T00:00:00Z',
        },
      ],
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
    {
      id: ROOT_ARCHIVED_ID,
      name: { en: 'Seasonal Maintenance', am: 'ወቅታዊ ጥገና' },
      description: 'Paused seasonal inspection bundle.',
      parentId: null,
      active: false,
      subcategories: [],
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-10T00:00:00Z',
    },
  ];
}

describe('Admin Categories & Console Settings (/admin/settings)', () => {
  let categories: CategoryResponse[];
  let preferences: PreferencesResponse;

  beforeEach(() => {
    categories = makeCategories();
    preferences = {
      preferredLanguage: 'EN',
      marketplaceNotificationsEnabled: true,
      communicationNotificationsEnabled: true,
      supportNotificationsEnabled: true,
      updatedAt: '2026-11-18T08:00:00Z',
    };

    server.use(
      http.get('/api/v1/me', () => HttpResponse.json(makeAuth('ADMIN').user)),
      http.get('/api/v1/me/preferences', () => HttpResponse.json(preferences)),
      http.put('/api/v1/me/preferences', async ({ request }) => {
        const body = (await request.json()) as UpdatePreferencesRequest;
        preferences = { ...body, updatedAt: '2026-11-18T12:00:00Z' };
        return HttpResponse.json(preferences);
      }),
      http.post('/api/v1/auth/logout', () => new HttpResponse(null, { status: 204 })),
      http.get('/api/v1/admin/categories', () => HttpResponse.json(categories)),
    );
  });

  it('renders both active and inactive categories/subcategories, displays /me identity, and omits Change Password and Hanna Tadesse', async () => {
    const { container } = renderAppAt('/admin/settings', { authResponse: makeAuth('ADMIN') });

    expect(
      await screen.findByRole('heading', { level: 1, name: /categories & console settings/i }),
    ).toBeInTheDocument();

    expect(await screen.findByText('Plumbing')).toBeInTheDocument();
    expect(screen.getByText('የቧንቧ ስራ')).toBeInTheDocument();
    expect(screen.getByText('Pipe Leak Repair')).toBeInTheDocument();
    expect(screen.getByText('የቧንቧ ፍሳሽ ጥገና')).toBeInTheDocument();
    expect(screen.getByText('Seasonal Maintenance')).toBeInTheDocument();
    expect(screen.getByText('ወቅታዊ ጥገና')).toBeInTheDocument();

    expect(screen.getAllByText(/^inactive$/i).length).toBeGreaterThanOrEqual(2);
    const identityRegion = screen.getByRole('region', { name: /admin identity/i });
    expect(within(identityRegion).getByText('ops.settings@lenny.et')).toBeInTheDocument();

    const bodyText = container.textContent ?? '';
    expect(bodyText).not.toMatch(
      /change password|current password|new password|active sessions|hanna tadesse/i,
    );
  });

  it('creates a root category and one-level subcategory via POST /api/v1/admin/categories and prevents nesting deeper than 1 level', async () => {
    const postedBodies: Array<Record<string, unknown>> = [];
    let seq = 1;

    server.use(
      http.post('/api/v1/admin/categories', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        postedBodies.push(body);
        seq += 1;
        const created: CategoryResponse = {
          id: `cat-new-${seq}`,
          name: { en: String(body.nameEn), am: String(body.nameAm) },
          description: (body.description as string | null) ?? null,
          parentId: (body.parentId as string | null) ?? null,
          active: Boolean(body.active),
          subcategories: [],
          createdAt: '2026-11-18T12:10:00Z',
          updatedAt: '2026-11-18T12:10:00Z',
        };
        if (created.parentId) {
          categories = categories.map((root) =>
            root.id === created.parentId
              ? { ...root, subcategories: [...root.subcategories, created] }
              : root,
          );
        } else {
          categories = [...categories, created];
        }
        return HttpResponse.json(created, { status: 201 });
      }),
    );

    const { user } = renderAppAt('/admin/settings', { authResponse: makeAuth('ADMIN') });

    await screen.findByText('Plumbing');

    // Subcategory row must NOT have an "Add Subcategory" trigger (one-level hierarchy enforced)
    expect(screen.queryByRole('button', { name: /add subcategory under pipe leak repair/i })).not.toBeInTheDocument();

    // Open Create Category dialog
    await user.click(screen.getByRole('button', { name: /add category/i }));
    const dialog = await screen.findByRole('dialog');

    // Parent dropdown only lists root categories (Plumbing, Seasonal Maintenance) — never Pipe Leak Repair
    const parentSelect = within(dialog).getByLabelText(/parent category/i);
    expect(within(parentSelect).queryByRole('option', { name: /pipe leak repair/i })).not.toBeInTheDocument();

    // Client validation on short names
    await user.type(within(dialog).getByLabelText(/english name/i), 'A');
    await user.type(within(dialog).getByLabelText(/amharic name/i), 'ሀ');
    await user.click(within(dialog).getByRole('button', { name: /create category/i }));
    expect(await within(dialog).findByText(/between 2 and 120 characters/i)).toBeInTheDocument();
    expect(postedBodies).toHaveLength(0);

    // Create a root category
    await user.clear(within(dialog).getByLabelText(/english name/i));
    await user.type(within(dialog).getByLabelText(/english name/i), 'Solar & Backup');
    await user.clear(within(dialog).getByLabelText(/amharic name/i));
    await user.type(within(dialog).getByLabelText(/amharic name/i), 'የፀሐይ ኃይል');
    await user.type(within(dialog).getByLabelText(/description/i), 'Inverter and solar water heating.');
    await user.click(within(dialog).getByRole('button', { name: /create category/i }));

    await waitFor(() => {
      expect(postedBodies[0]).toEqual({
        active: true,
        nameEn: 'Solar & Backup',
        nameAm: 'የፀሐይ ኃይል',
        description: 'Inverter and solar water heating.',
        parentId: null,
      });
    });
    expect(await screen.findByText('Solar & Backup')).toBeInTheDocument();

    // Create a one-level subcategory under Plumbing
    await user.click(screen.getByRole('button', { name: /add subcategory under plumbing/i }));
    const subDialog = await screen.findByRole('dialog');
    await user.type(within(subDialog).getByLabelText(/english name/i), 'Water Tank Cleaning');
    await user.type(within(subDialog).getByLabelText(/amharic name/i), 'የውሃ ታንከር ጽዳት');
    await user.click(within(subDialog).getByRole('button', { name: /create category/i }));

    await waitFor(() => {
      expect(postedBodies[1]).toEqual({
        active: true,
        nameEn: 'Water Tank Cleaning',
        nameAm: 'የውሃ ታንከር ጽዳት',
        description: null,
        parentId: ROOT_PLUMBING_ID,
      });
    });
    expect(await screen.findByText('Water Tank Cleaning')).toBeInTheDocument();
  });

  it('updates bilingual names and active toggle via PATCH /api/v1/admin/categories/{id} and renders CATEGORY_DUPLICATE / CATEGORY_NOT_FOUND inline', async () => {
    const patchCalls: Array<{ id: string; body: Record<string, unknown> }> = [];
    let nextPatchError: 'duplicate' | 'not_found' | null = null;

    server.use(
      http.patch('/api/v1/admin/categories/:categoryId', async ({ params, request }) => {
        if (nextPatchError === 'duplicate') {
          nextPatchError = null;
          return HttpResponse.json(
            {
              title: 'Conflict',
              status: 409,
              detail: 'Category English name already exists under this parent.',
              code: 'CATEGORY_DUPLICATE',
              requestId: 'req-cat-409',
            },
            { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        if (nextPatchError === 'not_found') {
          nextPatchError = null;
          return HttpResponse.json(
            {
              title: 'Not Found',
              status: 404,
              detail: 'Category no longer exists.',
              code: 'CATEGORY_NOT_FOUND',
              requestId: 'req-cat-404',
            },
            { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        const categoryId = String(params.categoryId);
        const body = (await request.json()) as Record<string, unknown>;
        patchCalls.push({ id: categoryId, body });

        let updatedResult: CategoryResponse | null = null;
        categories = categories.map((root) => {
          if (root.id === categoryId) {
            updatedResult = {
              ...root,
              active: typeof body.active === 'boolean' ? body.active : root.active,
              name: {
                en: typeof body.nameEn === 'string' ? body.nameEn : root.name.en,
                am: typeof body.nameAm === 'string' ? body.nameAm : root.name.am,
              },
              description:
                body.description !== undefined ? (body.description as string | null) : root.description,
              updatedAt: '2026-11-18T12:20:00Z',
            };
            return updatedResult;
          }
          return {
            ...root,
            subcategories: root.subcategories.map((sub) => {
              if (sub.id === categoryId) {
                updatedResult = {
                  ...sub,
                  active: typeof body.active === 'boolean' ? body.active : sub.active,
                  name: {
                    en: typeof body.nameEn === 'string' ? body.nameEn : sub.name.en,
                    am: typeof body.nameAm === 'string' ? body.nameAm : sub.name.am,
                  },
                  description:
                    body.description !== undefined
                      ? (body.description as string | null)
                      : sub.description,
                  updatedAt: '2026-11-18T12:20:00Z',
                };
                return updatedResult;
              }
              return sub;
            }),
          };
        });
        return HttpResponse.json(updatedResult);
      }),
    );

    const { user } = renderAppAt('/admin/settings', { authResponse: makeAuth('ADMIN') });

    // Reactivate Pipe Leak Repair
    await user.click(await screen.findByRole('button', { name: /activate pipe leak repair/i }));
    await waitFor(() => {
      expect(patchCalls[0]).toEqual({ id: SUB_PIPE_ID, body: { active: true } });
    });

    // Edit Plumbing and trigger 409 CATEGORY_DUPLICATE inline inside dialog
    await user.click(screen.getByRole('button', { name: /edit plumbing/i }));
    const dialog = await screen.findByRole('dialog');
    nextPatchError = 'duplicate';
    await user.clear(within(dialog).getByLabelText(/english name/i));
    await user.type(within(dialog).getByLabelText(/english name/i), 'Electrical');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    const dupAlert = await within(dialog).findByRole('alert');
    expect(dupAlert).toHaveTextContent('CATEGORY_DUPLICATE');
    expect(dupAlert).toHaveTextContent('req-cat-409');

    // Valid update succeeds
    await user.clear(within(dialog).getByLabelText(/english name/i));
    await user.type(within(dialog).getByLabelText(/english name/i), 'Plumbing & Sanitation');
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText('Plumbing & Sanitation')).toBeInTheDocument();

    // Toggle error CATEGORY_NOT_FOUND surfaces cleanly
    nextPatchError = 'not_found';
    await user.click(screen.getByRole('button', { name: /deactivate plumbing & sanitation/i }));
    const notFoundAlert = await screen.findByRole('alert');
    expect(notFoundAlert).toHaveTextContent('CATEGORY_NOT_FOUND');
    expect(notFoundAlert).toHaveTextContent('req-cat-404');
  });

  it('updates admin language and notification preferences via PUT /api/v1/me/preferences, logs out, and denies non-admin roles', async () => {
    let putCalls = 0;
    let logoutCalls = 0;

    server.use(
      http.put('/api/v1/me/preferences', async ({ request }) => {
        putCalls += 1;
        const body = (await request.json()) as UpdatePreferencesRequest;
        preferences = { ...body, updatedAt: '2026-11-18T12:40:00Z' };
        return HttpResponse.json(preferences);
      }),
      http.post('/api/v1/auth/logout', () => {
        logoutCalls += 1;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const custView = renderAppAt('/admin/settings', { authResponse: makeAuth('CUSTOMER') });
    expect(await custView.findByRole('alert')).toHaveTextContent(/access denied/i);
    custView.unmount();

    const { user } = renderAppAt('/admin/settings', { authResponse: makeAuth('ADMIN') });

    const prefsSection = await screen.findByRole('region', { name: /console preferences/i });
    await user.click(within(prefsSection).getByRole('button', { name: /amharic/i }));
    await waitFor(() => {
      expect(putCalls).toBe(1);
    });

    await user.click(within(prefsSection).getByRole('switch', { name: /support notifications/i }));
    await waitFor(() => {
      expect(putCalls).toBe(2);
    });

    const identitySection = screen.getByRole('region', { name: /admin identity/i });
    await user.click(within(identitySection).getByRole('button', { name: /log out/i }));
    await waitFor(() => {
      expect(logoutCalls).toBe(1);
    });
  });
});

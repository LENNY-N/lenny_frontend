import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type {
  CategoryResponse,
  DistrictResponse,
  PageResponse,
  PublicProviderResponse,
} from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const CATEGORIES: CategoryResponse[] = [
  {
    id: 'cat-plumbing',
    name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
    description: 'Pipes and fixtures',
    parentId: null,
    active: true,
    subcategories: [
      {
        id: 'sub-pipe-repair',
        name: { en: 'Pipe Repair', am: 'የቧንቧ ጥገና' },
        description: null,
        parentId: 'cat-plumbing',
        active: true,
        subcategories: [],
        createdAt: '2026-11-01T00:00:00Z',
        updatedAt: '2026-11-01T00:00:00Z',
      },
    ],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'cat-electrical',
    name: { en: 'Electrical', am: 'የኤሌክትሪክ ስራ' },
    description: 'Wiring and lighting',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

const DISTRICTS: DistrictResponse[] = [
  { id: 'bole', name: 'Bole', city: 'Addis Ababa' },
  { id: 'yeka', name: 'Yeka', city: 'Addis Ababa' },
  { id: 'kirkos', name: 'Kirkos', city: 'Addis Ababa' },
];

function makeProvider(
  id: string,
  overrides: Partial<PublicProviderResponse> = {},
): PublicProviderResponse {
  return {
    providerId: id,
    available: true,
    availability: [{ dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '17:00' }],
    averageRating: 4.8,
    ratingCount: 24,
    categories: [CATEGORIES[0]!],
    experienceYears: 5,
    portfolioSummary: 'Completed residential plumbing projects across Bole.',
    pricingSummary: 'ETB 500 standard service callout',
    professionalDescription: 'Licensed residential plumbing specialist.',
    profilePhotoAvailable: true,
    profilePhotoUrl: `/api/v1/providers/${id}/profile-photo?v=1`,
    profileUpdatedAt: '2026-11-12T10:00:00Z',
    serviceArea: 'Bole',
    skills: ['Pipe Repair', 'Leak Detection'],
    verificationApproved: true,
    ...overrides,
  };
}

const PROVIDERS_SIX: PublicProviderResponse[] = [
  makeProvider('11111111-1111-1111-1111-111111111111'),
  makeProvider('22222222-2222-2222-2222-222222222222', {
    averageRating: null,
    ratingCount: 0,
    serviceArea: 'Yeka',
    experienceYears: 3,
    profilePhotoUrl: 'https://s3.supabase.co/bucket/unsafe-leak.png',
    pricingSummary: 'ETB 400 inspection estimate',
  }),
  makeProvider('33333333-3333-3333-3333-333333333333', { serviceArea: 'Kirkos', experienceYears: 7 }),
  makeProvider('44444444-4444-4444-4444-444444444444', { serviceArea: 'Bole', experienceYears: 6 }),
  makeProvider('55555555-5555-5555-5555-555555555555', { serviceArea: 'Yeka', experienceYears: 8 }),
  makeProvider('66666666-6666-6666-6666-666666666666', { serviceArea: 'Kirkos', experienceYears: 4 }),
];

describe('Provider Directory, Search & Compare (/providers, /providers/compare)', () => {
  it('serializes discovery filters into GET /api/v1/providers query params and renders PageResponse pagination via items/totalItems/hasNext', async () => {
    const capturedQueries: URLSearchParams[] = [];

    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/providers', ({ request }) => {
        const url = new URL(request.url);
        capturedQueries.push(url.searchParams);
        const page = Number(url.searchParams.get('page') ?? '0');
        return HttpResponse.json<PageResponse<PublicProviderResponse>>({
          items: page === 0 ? PROVIDERS_SIX.slice(0, 2) : [PROVIDERS_SIX[2]!],
          page,
          size: 20,
          totalItems: 3,
          totalPages: 2,
          hasNext: page === 0,
        });
      }),
    );

    const { user } = renderAppAt('/providers');

    await screen.findByText(/3 matching providers|3 providers found/i);

    // Apply every discovery filter
    await user.type(screen.getByLabelText(/pricing.*keywords/i), 'callout');
    await user.selectOptions(screen.getByLabelText(/sub-city|service area/i), 'Bole');
    await user.click(screen.getByRole('button', { name: 'Plumbing' }));
    await user.click(screen.getByLabelText(/available/i));
    await user.clear(screen.getByLabelText(/minimum experience/i));
    await user.type(screen.getByLabelText(/minimum experience/i), '4');
    await user.click(screen.getByRole('button', { name: /4\.0\+/i }));
    await user.type(screen.getByLabelText(/preferred service date/i), '2026-11-25');
    await user.type(screen.getByLabelText(/start time/i), '09:00');
    await user.type(screen.getByLabelText(/end time/i), '12:00');
    await user.selectOptions(screen.getByLabelText(/sort by/i), 'rating,desc');
    await user.click(screen.getByRole('button', { name: /apply filters|find matches/i }));

    await waitFor(() => {
      const latest = capturedQueries[capturedQueries.length - 1]!;
      expect(latest.get('categoryId')).toBe('cat-plumbing');
      expect(latest.get('serviceArea')).toBe('Bole');
      expect(latest.get('available')).toBe('true');
      expect(latest.get('minExperience')).toBe('4');
      expect(latest.get('minRating')).toBe('4');
      expect(latest.get('requestedDate')).toBe('2026-11-25');
      expect(latest.get('startTime')).toBe('09:00');
      expect(latest.get('endTime')).toBe('12:00');
      expect(latest.get('pricingText')).toBe('callout');
      expect(latest.get('sort')).toBe('rating,desc');
    });

    // Next page via hasNext
    await user.click(screen.getByRole('button', { name: /next/i }));
    await waitFor(() => {
      const latest = capturedQueries[capturedQueries.length - 1]!;
      expect(latest.get('page')).toBe('1');
    });
  });

  it('renders "Unrated / New" when averageRating is null (never 0.0) and handles relative vs unsafe photo URLs', async () => {
    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/providers', () =>
        HttpResponse.json<PageResponse<PublicProviderResponse>>({
          items: PROVIDERS_SIX.slice(0, 2),
          page: 0,
          size: 20,
          totalItems: 2,
          totalPages: 1,
          hasNext: false,
        }),
      ),
    );

    renderAppAt('/providers');

    expect(await screen.findByText('Unrated / New')).toBeInTheDocument();
    expect(screen.queryByText('0.0')).not.toBeInTheDocument();
    expect(screen.getByText('4.8')).toBeInTheDocument();

    // Relative photo loads cleanly without external bucket URL construction
    const imgs = screen.getAllByRole('img');
    const photoImg = imgs.find((img) =>
      img.getAttribute('src')?.includes('/api/v1/providers/11111111-1111-1111-1111-111111111111/profile-photo?v=1'),
    );
    expect(photoImg).toBeDefined();

    // External supabase URL must NEVER be rendered directly in <img src>
    const leakedImg = imgs.find((img) => img.getAttribute('src')?.includes('supabase.co'));
    expect(leakedImg).toBeUndefined();
  });

  it('enforces 2-5 provider selection range and renders unranked matrix on /providers/compare', async () => {
    let capturedCompareIds: string[] = [];
    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/providers', () =>
        HttpResponse.json<PageResponse<PublicProviderResponse>>({
          items: PROVIDERS_SIX,
          page: 0,
          size: 20,
          totalItems: 6,
          totalPages: 1,
          hasNext: false,
        }),
      ),
      http.get('/api/v1/providers/compare', ({ request }) => {
        const url = new URL(request.url);
        capturedCompareIds = url.searchParams.getAll('ids');
        return HttpResponse.json(
          PROVIDERS_SIX.filter((p) => capturedCompareIds.includes(p.providerId)),
        );
      }),
    );

    const { user } = renderAppAt('/providers');
    const checkboxes = await screen.findAllByRole('checkbox', { name: /compare/i });
    expect(checkboxes).toHaveLength(6);

    // Selecting 1 disables Compare CTA
    await user.click(checkboxes[0]!);
    const compareBtn = screen.getByRole('button', { name: /compare selected/i });
    expect(compareBtn).toBeDisabled();

    // Selecting 2..5 works; 6th is prevented and shows max 5 limit hint
    await user.click(checkboxes[1]!);
    await user.click(checkboxes[2]!);
    await user.click(checkboxes[3]!);
    await user.click(checkboxes[4]!);

    expect(compareBtn).toBeEnabled();
    expect(checkboxes[5]).toBeDisabled();
    expect(screen.getByText(/maximum 5 providers/i)).toBeInTheDocument();

    // Open comparison matrix
    await user.click(compareBtn);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/providers/compare');
    });

    expect(capturedCompareIds).toHaveLength(5);
    expect(await screen.findByRole('table', { name: /provider comparison/i })).toBeInTheDocument();
    // Neutral comparison: zero ranking/winner labels
    const matrixText = screen.getByRole('main').textContent ?? '';
    expect(matrixText).not.toMatch(/\b(#1|best match|winner|recommended top)\b/i);
    expect(within(screen.getByRole('table')).getByText('Unrated / New')).toBeInTheDocument();
  });

  it('handles UNSUPPORTED_PROVIDER_SORT, 400/404 compare errors via ProblemAlert, and empty results with Clear Filters CTA', async () => {
    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/providers', () =>
        HttpResponse.json(
          {
            title: 'Bad Request',
            status: 400,
            detail: 'Unsupported sort parameter.',
            code: 'UNSUPPORTED_PROVIDER_SORT',
            requestId: 'req-sort-400',
          },
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    const { unmount } = renderAppAt('/providers?sort=invalid,asc');
    const sortAlert = await screen.findByRole('alert');
    expect(sortAlert).toHaveTextContent('UNSUPPORTED_PROVIDER_SORT');
    expect(sortAlert).toHaveTextContent('req-sort-400');
    unmount();

    // Empty state with Clear Filters CTA
    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json(CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json(DISTRICTS)),
      http.get('/api/v1/providers', () =>
        HttpResponse.json<PageResponse<PublicProviderResponse>>({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
    );

    const emptyView = renderAppAt('/providers?serviceArea=Yeka');
    expect(await screen.findByText(/no matching approved providers/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /clear filters/i })).toBeInTheDocument();
    emptyView.unmount();

    // Compare 404 non-public provider
    server.use(
      http.get('/api/v1/providers/compare', () =>
        HttpResponse.json(
          {
            title: 'Not Found',
            status: 404,
            detail: 'One or more providers are not publicly discoverable.',
            code: 'PROVIDER_NOT_PUBLICLY_AVAILABLE',
            requestId: 'req-cmp-404',
          },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    renderAppAt('/providers/compare?ids=11111111-1111-1111-1111-111111111111&ids=99999999-9999-9999-9999-999999999999');
    const compareAlert = await screen.findByRole('alert');
    expect(compareAlert).toHaveTextContent('PROVIDER_NOT_PUBLICLY_AVAILABLE');
    expect(compareAlert).toHaveTextContent('req-cmp-404');
  });
});

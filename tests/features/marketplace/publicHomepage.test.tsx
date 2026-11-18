import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse, delay } from 'msw';
import { describe, expect, it } from 'vitest';
import type { CategoryResponse } from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const SAMPLE_CATEGORIES: CategoryResponse[] = [
  {
    id: 'cat-1111-1111-1111-111111111111',
    name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
    description: 'Pipe repair, leak detection, and fixture installation.',
    parentId: null,
    active: true,
    subcategories: [
      {
        id: 'sub-1111-1111-1111-111111111111',
        name: { en: 'Pipe Repair', am: 'የቧንቧ ጥገና' },
        description: null,
        parentId: 'cat-1111-1111-1111-111111111111',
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
    id: 'cat-2222-2222-2222-222222222222',
    name: { en: 'Electrical', am: 'የኤሌክትሪክ ስራ' },
    description: 'Residential wiring, breaker panels, and lighting.',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 'cat-3333-3333-3333-333333333333',
    name: { en: 'House Cleaning', am: 'የቤት ጽዳት' },
    description: 'Residential deep cleaning and regular upkeep.',
    parentId: null,
    active: true,
    subcategories: [],
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
  },
];

describe('Public Homepage & Category Browse (/)', () => {
  it('renders loading skeletons before GET /api/v1/categories resolves, then displays bilingual categories and switches EN <-> AM', async () => {
    server.use(
      http.get('/api/v1/categories', async () => {
        await delay(80);
        return HttpResponse.json<CategoryResponse[]>(SAMPLE_CATEGORIES);
      }),
    );

    const { user } = renderAppAt('/');

    // Loading state skeleton while categories are in-flight
    expect(screen.getByRole('status', { name: /loading service categories/i })).toBeInTheDocument();

    // English titles appear once loaded
    expect(await screen.findByText('Plumbing')).toBeInTheDocument();
    expect(screen.getByText('Electrical')).toBeInTheDocument();
    expect(screen.getByText('House Cleaning')).toBeInTheDocument();

    // Hero headline matches Figma 2130:5
    expect(
      screen.getByRole('heading', { level: 1, name: /find the right professional for your job/i }),
    ).toBeInTheDocument();

    // Switch UI language to Amharic via PublicShell toggle
    const header = screen.getByRole('banner');
    await user.click(within(header).getByRole('button', { name: 'አማ' }));

    expect(await screen.findByText('የቧንቧ ስራ')).toBeInTheDocument();
    expect(screen.getByText('የኤሌክትሪክ ስራ')).toBeInTheDocument();
    expect(screen.getByText('የቤት ጽዳት')).toBeInTheDocument();
  });

  it('navigates to /providers?categoryId=<uuid> when clicking a category card', async () => {
    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json<CategoryResponse[]>(SAMPLE_CATEGORIES)),
      http.get('/api/v1/districts', () => HttpResponse.json([])),
      http.get('/api/v1/providers', () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
    );

    const { user } = renderAppAt('/');
    const plumbingLink = await screen.findByRole('link', { name: /plumbing/i });
    await user.click(plumbingLink);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/providers');
      expect(window.location.search).toContain('categoryId=cat-1111-1111-1111-111111111111');
    });
  });

  it('routes unauthenticated Post a Job clicks via /auth/login?next=/customer/requests/new', async () => {
    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json<CategoryResponse[]>(SAMPLE_CATEGORIES)),
    );

    const { user } = renderAppAt('/');
    await screen.findByText('Plumbing');

    const postJobLinks = screen.getAllByRole('link', { name: /post a job/i });
    expect(postJobLinks.length).toBeGreaterThan(0);
    await user.click(postJobLinks[0]!);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/auth/login');
      expect(window.location.search).toBe('?next=%2Fcustomer%2Frequests%2Fnew');
    });
  });

  it('renders graceful empty state when zero active categories exist', async () => {
    server.use(http.get('/api/v1/categories', () => HttpResponse.json<CategoryResponse[]>([])));

    renderAppAt('/');
    expect(await screen.findByText(/no active service categories/i)).toBeInTheDocument();
  });

  it('renders ProblemAlert with retry trigger when GET /api/v1/categories fails with 503 and recovers on retry', async () => {
    let attempt = 0;
    server.use(
      http.get('/api/v1/categories', () => {
        attempt += 1;
        if (attempt === 1) {
          return HttpResponse.json(
            {
              title: 'Service Unavailable',
              status: 503,
              detail: 'Category catalog is temporarily unavailable.',
              code: 'platform.catalog_unavailable',
              requestId: 'req-cat-503',
            },
            { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
          );
        }
        return HttpResponse.json<CategoryResponse[]>(SAMPLE_CATEGORIES);
      }),
    );

    const { user } = renderAppAt('/');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/service unavailable/i);
    expect(alert).toHaveTextContent('req-cat-503');

    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Plumbing')).toBeInTheDocument();
  });

  it('never describes platform verification as a government, criminal, or safety guarantee', async () => {
    server.use(
      http.get('/api/v1/categories', () => HttpResponse.json<CategoryResponse[]>(SAMPLE_CATEGORIES)),
    );

    const { container } = renderAppAt('/');
    await screen.findByText('Plumbing');

    const bodyText = container.textContent ?? '';
    expect(bodyText).not.toMatch(/government\s+(check|database|verified)/i);
    expect(bodyText).not.toMatch(/criminal\s+(check|record|background)/i);
    expect(bodyText).not.toMatch(/(safety|competence)\s+guarantee/i);
    expect(bodyText).toMatch(/submitted/i);
  });
});

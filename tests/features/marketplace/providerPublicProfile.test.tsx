import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { PageResponse, PublicProviderResponse, PublicProviderReviewResponse } from '@/api/types';
import { renderAppAt } from '../../helpers/renderWithRouter';
import { server } from '../../setup';

const PROVIDER_ID = '11111111-1111-1111-1111-111111111111';

const BASE_PROVIDER: PublicProviderResponse = {
  providerId: PROVIDER_ID,
  available: true,
  availability: [
    { dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '17:00' },
    { dayOfWeek: 'WEDNESDAY', startTime: '10:00', endTime: '15:00' },
  ],
  averageRating: 4.8,
  ratingCount: 2,
  categories: [
    {
      id: 'cat-plumbing',
      name: { en: 'Plumbing', am: 'የቧንቧ ስራ' },
      description: 'Residential pipes and fixtures',
      parentId: null,
      active: true,
      subcategories: [],
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-11-01T00:00:00Z',
    },
  ],
  experienceYears: 5,
  portfolioSummary: 'Installed 40+ double-basin kitchen sinks and bathroom fixtures in Bole and CMC.',
  pricingSummary: 'ETB 500 / service call',
  professionalDescription:
    'Five years of residential plumbing repairs, leak detection, and fixture installations across Addis Ababa.',
  profilePhotoAvailable: true,
  profilePhotoUrl: `/api/v1/providers/${PROVIDER_ID}/profile-photo?v=abc`,
  profileUpdatedAt: '2026-11-15T08:30:00Z',
  serviceArea: 'Bole',
  skills: ['Pipe Repair', 'Leak Detection', 'Sink Installation'],
  verificationApproved: true,
};

const PAGE_0_REVIEWS: PageResponse<PublicProviderReviewResponse> = {
  items: [
    {
      id: 'rev-1',
      rating: 5,
      comment: 'Arrived on time and fixed the concealed kitchen leak cleanly.',
      reviewerLabel: 'Verified customer',
      createdAt: '2026-11-10T14:00:00Z',
    },
  ],
  page: 0,
  size: 20,
  totalItems: 2,
  totalPages: 2,
  hasNext: true,
};

const PAGE_1_REVIEWS: PageResponse<PublicProviderReviewResponse> = {
  items: [
    {
      id: 'rev-2',
      rating: 4,
      comment: 'Clear communication and tidy pressure testing.',
      reviewerLabel: 'Verified customer',
      createdAt: '2026-11-02T11:00:00Z',
    },
  ],
  page: 1,
  size: 20,
  totalItems: 2,
  totalPages: 2,
  hasNext: false,
};

describe('Public Provider Profile & Reviews (/providers/:providerId)', () => {
  it('renders public projection, compliant verification badge, localized categories, availability disclaimer, and paginates reviews using items/hasNext', async () => {
    server.use(
      http.get(`/api/v1/providers/${PROVIDER_ID}`, () => HttpResponse.json(BASE_PROVIDER)),
      http.get(`/api/v1/providers/${PROVIDER_ID}/reviews`, ({ request }) => {
        const page = new URL(request.url).searchParams.get('page') ?? '0';
        return HttpResponse.json(page === '1' ? PAGE_1_REVIEWS : PAGE_0_REVIEWS);
      }),
    );

    const { user, container } = renderAppAt(`/providers/${PROVIDER_ID}`);

    expect(await screen.findByText(/platform verification approved/i)).toBeInTheDocument();
    expect(screen.getByText(BASE_PROVIDER.professionalDescription)).toBeInTheDocument();
    expect(screen.getByText('Pipe Repair')).toBeInTheDocument();
    expect(screen.getByText('Leak Detection')).toBeInTheDocument();
    expect(screen.getByText(BASE_PROVIDER.portfolioSummary!)).toBeInTheDocument();
    expect(screen.getByText(/ETB 500 \/ service call/i)).toBeInTheDocument();
    expect(screen.getByText(/schedule hint/i)).toBeInTheDocument();
    expect(screen.getByText(/review of submitted/i)).toBeInTheDocument();

    // Privacy & cold-contact reconciliation
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/government\s+(check|database)/i);
    expect(text).not.toMatch(/criminal|background check/i);
    expect(screen.queryByRole('button', { name: /^contact$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /invite provider/i })).toHaveAttribute(
      'href',
      `/customer/requests/invite/${PROVIDER_ID}`,
    );

    // Reviews page 0
    expect(await screen.findByText('Verified customer')).toBeInTheDocument();
    expect(
      screen.getByText('Arrived on time and fixed the concealed kitchen leak cleanly.'),
    ).toBeInTheDocument();

    // Load next page of reviews via hasNext
    await user.click(screen.getByRole('button', { name: /load more reviews|more reviews/i }));
    await waitFor(() => {
      expect(screen.getByText('Clear communication and tidy pressure testing.')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /load more reviews|more reviews/i })).not.toBeInTheDocument();
  });

  it('renders "Unrated / New" and "No customer reviews yet" when averageRating is null and ratingCount is 0', async () => {
    server.use(
      http.get(`/api/v1/providers/${PROVIDER_ID}`, () =>
        HttpResponse.json<PublicProviderResponse>({
          ...BASE_PROVIDER,
          averageRating: null,
          ratingCount: 0,
        }),
      ),
      http.get(`/api/v1/providers/${PROVIDER_ID}/reviews`, () =>
        HttpResponse.json<PageResponse<PublicProviderReviewResponse>>({
          items: [],
          page: 0,
          size: 20,
          totalItems: 0,
          totalPages: 0,
          hasNext: false,
        }),
      ),
    );

    renderAppAt(`/providers/${PROVIDER_ID}`);

    expect(await screen.findByText('Unrated / New')).toBeInTheDocument();
    expect(screen.getByText(/no customer reviews yet/i)).toBeInTheDocument();
    expect(screen.queryByText('0.0')).not.toBeInTheDocument();
  });

  it('renders graceful 404 screen with link back to /providers when provider is unapproved or inactive', async () => {
    server.use(
      http.get(`/api/v1/providers/${PROVIDER_ID}`, () =>
        HttpResponse.json(
          {
            title: 'Not Found',
            status: 404,
            detail: 'Provider profile is not publicly available.',
            code: 'PROVIDER_NOT_PUBLICLY_AVAILABLE',
            requestId: 'req-prof-404',
          },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
      http.get(`/api/v1/providers/${PROVIDER_ID}/reviews`, () =>
        HttpResponse.json(
          { title: 'Not Found', status: 404, code: 'PROVIDER_NOT_PUBLICLY_AVAILABLE' },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    renderAppAt(`/providers/${PROVIDER_ID}`);

    expect(await screen.findByText(/provider profile unavailable/i)).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: /back to directory|find providers/i }),
    ).toHaveAttribute('href', '/providers');
  });
});

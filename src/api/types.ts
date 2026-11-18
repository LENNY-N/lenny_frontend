/**
 * Strictly-typed DTOs and Enums mapped 1:1 from docs/backend/openapi.json.
 *
 * Whenever prose docs diverge from OpenAPI, OpenAPI is authoritative:
 * e.g., PageResponse<T> uses { items, page, size, totalItems, totalPages, hasNext }.
 */

export type UUID = string;
export type ISODateTime = string;
export type ISODate = string;
export type LocalTime = string;

/** Platform roles supported across Customer, Service Provider, and Admin Web clients. */
export type AccountRole = 'CUSTOMER' | 'SERVICE_PROVIDER' | 'ADMIN';

/** Account lifecycle statuses enforced by Identity. */
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

/** Supported UI and preference languages. */
export type PreferredLanguage = 'AM' | 'EN';

/** Marketplace verification subject types accepted by GET /api/v1/admin/verifications. */
export type AdminVerificationSubjectType = 'CUSTOMER' | 'PROVIDER';

/** Marketplace verification review states. */
export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** Onboarding profile setup progress states. */
export type SetupStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETE';

export type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY';

export type ServiceRequestType = 'DIRECT_INVITATION' | 'JOB_POSTING';

export type ServiceRequestStatus =
  | 'DRAFT'
  | 'AWAITING_POSTING_FEE'
  | 'OPEN'
  | 'PROVIDER_SELECTED'
  | 'CANCELLED';

export type ServiceUrgency = 'FLEXIBLE' | 'NORMAL' | 'URGENT';

export type InvitationStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'WITHDRAWN'
  | 'EXPIRED';

export type ProposalStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'EXPIRED';

export type BookingStatus =
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETION_PENDING'
  | 'COMPLETED'
  | 'UNDER_REVIEW'
  | 'CANCELLED';

export type PaymentTransactionStatus = 'PENDING' | 'FAILED' | 'SUCCESSFUL';
export type PaymentNextActionType = 'REDIRECT' | 'DISPLAY_INSTRUCTIONS' | 'NONE';

export type FeedbackDirection = 'CUSTOMER_TO_PROVIDER' | 'PROVIDER_TO_CUSTOMER';

export type BlockReasonCategory = 'HARASSMENT' | 'SAFETY' | 'SPAM' | 'OTHER';

export type ReportCategory =
  | 'HARASSMENT'
  | 'SAFETY'
  | 'SPAM'
  | 'FRAUD'
  | 'INAPPROPRIATE_CONTENT'
  | 'OTHER';

export type ReportEntityType = 'USER' | 'REQUEST' | 'BOOKING' | 'CONVERSATION';
export type ReportStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED';

export type SupportCaseType = 'SUPPORT' | 'BOOKING_DISPUTE';
export type SupportCaseStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED';
export type ConversationState = 'ACTIVE' | 'CLOSED';

/**
 * Stable platform-owned pagination envelope defined in openapi.json (PageResponse*).
 */
export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
}

/**
 * RFC 9457 application/problem+json payload returned on backend errors.
 */
export interface ProblemDetail {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  code?: string;
  requestId?: string;
  [key: string]: unknown;
}

/* ===========================
 * System & Identity / Auth
 * =========================== */

export interface HealthResponse {
  status: string;
}

export interface DistrictResponse {
  id: string;
  name: string;
  city: string;
}

export interface ContactVerificationResponse {
  emailVerified: boolean;
  phoneVerified: boolean;
}

export type ContactVerificationStatusResponse = ContactVerificationResponse;

export interface MarketplaceVerificationResponse {
  role: string;
  status: string;
}

export interface AccountResponse {
  id: UUID;
  email: string;
  phone: string | null;
  status: AccountStatus | string;
  roles: AccountRole[];
  contactVerification: ContactVerificationResponse;
  marketplaceVerifications: MarketplaceVerificationResponse[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface AuthResponse {
  tokenType: string;
  accessToken: string;
  accessTokenExpiresAt: ISODateTime;
  refreshToken: string;
  refreshTokenExpiresAt: ISODateTime;
  user: AccountResponse;
}

export interface CustomerRegistrationRequest {
  email: string;
  password: string;
}

export interface RegistrationRequest {
  email: string;
  password: string;
  phone?: string | null;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface GoogleAuthRequest {
  idToken: string;
  requestedRole?: Exclude<AccountRole, 'ADMIN'> | null;
  phone?: string | null;
}

export interface GoogleLinkRequest {
  idToken: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface ExternalIdentityResponse {
  provider: string;
  verifiedEmail: string;
  linkedAt: ISODateTime;
}

export interface RequestPhoneOtpRequest {
  phone: string;
}

export interface PhoneOtpRequestedResponse {
  challengeId: UUID;
  expiresAt: ISODateTime;
  resendAvailableAt: ISODateTime;
}

export interface VerifyPhoneOtpRequest {
  challengeId: UUID;
  code: string;
}

/* ===========================
 * Profiles, Onboarding & Verification
 * =========================== */

export interface CustomerSetupRequirementsResponse {
  fullNameProvided: boolean;
  preferredLanguageSelected: boolean;
  requiredContactVerified: boolean;
  serviceAreaSelected: boolean;
}

export interface CustomerOnboardingStatusResponse {
  accountStatus: AccountStatus | string;
  role: AccountRole | string;
  setupStatus: SetupStatus | string;
  setupComplete: boolean;
  verificationStatus: VerificationStatus | string;
  verificationSubmittedAt: ISODateTime | null;
  marketplaceEligible: boolean;
  contactVerification: ContactVerificationStatusResponse;
  requirements: CustomerSetupRequirementsResponse;
}

export interface CustomerProfileRequest {
  email: string;
  fullName: string;
  phone: string | null;
  preferredLanguage: string;
  serviceAreaId: string;
}

export interface CustomerProfileResponse {
  accountId: UUID;
  email: string;
  emailVerified: boolean;
  fullName: string;
  phone: string | null;
  phoneVerified: boolean;
  preferredLanguage: string;
  profilePhotoUrl: string | null;
  serviceAreaId: string;
  serviceAreaName: string;
  setupComplete: boolean;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ProviderSetupRequirementsResponse {
  fullNameProvided: boolean;
  professionalProfileProvided: boolean;
  requiredContactVerified: boolean;
}

export interface ProviderOnboardingStatusResponse {
  accountStatus: AccountStatus | string;
  role: AccountRole | string;
  setupStatus: SetupStatus | string;
  setupComplete: boolean;
  verificationStatus: VerificationStatus | string;
  verificationSubmittedAt?: ISODateTime | null;
  marketplaceEligible: boolean;
  contactVerification: ContactVerificationStatusResponse;
  requirements: ProviderSetupRequirementsResponse;
}

export interface ProviderProfileRequest {
  email?: string | null;
  phone?: string | null;
  fullName?: string | null;
  experienceYears: number;
  pricingSummary: string;
  professionalDescription: string;
  portfolioSummary?: string | null;
  serviceArea: string;
  skills: string[];
}

export interface ProviderProfileResponse {
  accountId: UUID;
  email: string;
  emailVerified: boolean;
  fullName: string | null;
  phone: string | null;
  phoneVerified: boolean;
  experienceYears: number;
  pricingSummary: string;
  professionalDescription: string;
  portfolioSummary: string | null;
  profilePhotoAvailable: boolean;
  profilePhotoUrl: string | null;
  serviceArea: string;
  setupComplete: boolean;
  skills: string[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ProfilePhotoResponse {
  profilePhotoUrl: string;
}

export interface AvailabilityRangeRequest {
  dayOfWeek: DayOfWeek;
  startTime: LocalTime;
  endTime: LocalTime;
}

export interface AvailabilityRangeResponse {
  id: UUID;
  dayOfWeek: DayOfWeek;
  startTime: LocalTime;
  endTime: LocalTime;
}

export interface ProviderAvailabilityRequest {
  available: boolean;
  ranges: AvailabilityRangeRequest[];
}

export interface ProviderAvailabilityResponse {
  available: boolean;
  ranges: AvailabilityRangeResponse[];
  updatedAt: ISODateTime | null;
}

export interface EvidenceDescriptorRequest {
  identifier: string;
  type: string;
}

export interface VerificationSubmissionRequest {
  evidence: EvidenceDescriptorRequest[];
}

export interface VerificationEvidenceResponse {
  id: UUID;
  identifier: string;
  type: string;
  contentType: string;
  originalFilename: string;
  sizeBytes: number;
  downloadPath: string;
  uploadedAt: ISODateTime;
}

export interface VerificationSubmissionResponse {
  id: UUID;
  evidence: VerificationEvidenceResponse[];
  submittedAt: ISODateTime;
}

export interface VerificationDecisionResponse {
  decidedAt: ISODateTime;
  reason: string;
  resultingStatus: VerificationStatus | string;
  reviewerAdminId: UUID | null;
}

export interface VerificationResponse {
  id: UUID;
  subjectType: string;
  subjectUserId: UUID;
  status: VerificationStatus | string;
  submittedAt: ISODateTime | null;
  reviewedAt: ISODateTime | null;
  reviewerAdminId: UUID | null;
  decisionReason: string | null;
  decisions: VerificationDecisionResponse[];
  submissions: VerificationSubmissionResponse[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface VerificationSummaryResponse {
  id: UUID;
  subjectType: string;
  subjectUserId: UUID;
  status: VerificationStatus | string;
  submittedAt: ISODateTime | null;
  updatedAt: ISODateTime;
}

export interface VerificationDecisionRequest {
  decision: 'APPROVED' | 'REJECTED';
  reason: string;
}

/* ===========================
 * Categories & Discovery
 * =========================== */

export interface LocalizedCategoryName {
  en: string;
  am: string;
}

export interface CategoryResponse {
  id: UUID;
  name: LocalizedCategoryName;
  description: string | null;
  parentId: UUID | null;
  active: boolean;
  subcategories: CategoryResponse[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface CreateCategoryRequest {
  active: boolean;
  nameEn: string;
  nameAm: string;
  description?: string | null;
  parentId?: UUID | null;
}

export interface UpdateCategoryRequest {
  active?: boolean | null;
  nameEn?: string | null;
  nameAm?: string | null;
  description?: string | null;
}

export interface ProviderCategoriesRequest {
  categoryIds: UUID[];
}

export interface PublicAvailabilityRangeResponse {
  dayOfWeek: DayOfWeek;
  startTime: LocalTime;
  endTime: LocalTime;
}

export interface PublicProviderResponse {
  providerId: UUID;
  available: boolean;
  availability: PublicAvailabilityRangeResponse[];
  averageRating: number | null;
  ratingCount: number;
  categories: CategoryResponse[];
  experienceYears: number;
  portfolioSummary: string | null;
  pricingSummary: string;
  professionalDescription: string;
  profilePhotoAvailable: boolean;
  profilePhotoUrl: string | null;
  profileUpdatedAt: ISODateTime;
  serviceArea: string;
  skills: string[];
  verificationApproved: boolean;
}

export interface PublicProviderReviewResponse {
  id: UUID;
  rating: number;
  comment: string | null;
  reviewerLabel: string;
  createdAt: ISODateTime;
}

/* ===========================
 * Service Requests, Invitations, Posting Fee, Proposals & Bookings
 * =========================== */

export interface CategorySuggestionRequest {
  description: string;
}

export interface CategorySuggestionResponse {
  advisory: boolean;
  suggestedCategoryId: UUID;
  name: LocalizedCategoryName;
  confidence: number | null;
  explanation: string | null;
}

export interface RequestAttachmentResponse {
  id: UUID;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  downloadPath: string;
  uploadedAt: ISODateTime;
}

export interface CreateServiceRequestRequest {
  type: ServiceRequestType;
  categoryId: UUID;
  description: string;
  generalArea: string;
  exactLocation: string;
  preferredDate: ISODate;
  preferredStartTime?: LocalTime | null;
  preferredEndTime?: LocalTime | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  urgency?: ServiceUrgency | null;
  specialInstructions?: string | null;
  providerId?: UUID | null;
}

export interface UpdateServiceRequestRequest {
  description?: string | null;
  generalArea?: string | null;
  exactLocation?: string | null;
  preferredDate?: ISODate | null;
  preferredStartTime?: LocalTime | null;
  preferredEndTime?: LocalTime | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  urgency?: ServiceUrgency | null;
  specialInstructions?: string | null;
}

export interface CustomerServiceRequestResponse {
  id: UUID;
  type: ServiceRequestType;
  status: ServiceRequestStatus;
  categoryId: UUID;
  providerId: UUID | null;
  invitationStatus: InvitationStatus | null;
  description: string;
  generalArea: string;
  exactLocation: string;
  preferredDate: ISODate;
  preferredStartTime: LocalTime | null;
  preferredEndTime: LocalTime | null;
  budgetMin: number | null;
  budgetMax: number | null;
  urgency: ServiceUrgency | null;
  specialInstructions: string | null;
  postingFeeRequired: boolean;
  published: boolean;
  attachments: RequestAttachmentResponse[];
  cancelledAt: ISODateTime | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface PostingFeeStatusResponse {
  requestId: UUID;
  paymentId: UUID | null;
  amount: number;
  currency: string;
  paymentRequired: boolean;
  published: boolean;
  transactionStatus: PaymentTransactionStatus | null;
}

export interface PaymentNextActionResponse {
  type: PaymentNextActionType;
  url: string | null;
  instructions: string | null;
}

export interface PostingFeePaymentResponse {
  paymentId: UUID;
  requestId: UUID;
  amount: number;
  currency: string;
  provider: string;
  status: PaymentTransactionStatus;
  published: boolean;
  nextAction: PaymentNextActionResponse | null;
  createdAt: ISODateTime;
  verifiedAt: ISODateTime | null;
}

export interface ProviderInvitationResponse {
  invitationId: UUID;
  requestId: UUID;
  categoryId: UUID;
  invitationStatus: InvitationStatus;
  description: string;
  generalArea: string;
  preferredDate: ISODate;
  preferredStartTime: LocalTime | null;
  preferredEndTime: LocalTime | null;
  budgetMin: number | null;
  budgetMax: number | null;
  urgency: ServiceUrgency | null;
  specialInstructions: string | null;
  attachments: RequestAttachmentResponse[];
  createdAt: ISODateTime;
}

export interface InvitationStateResponse {
  invitationId: UUID;
  requestId: UUID;
  status: InvitationStatus;
  updatedAt: ISODateTime;
}

export interface ProviderJobResponse {
  requestId: UUID;
  categoryId: UUID;
  description: string;
  generalArea: string;
  preferredDate: ISODate;
  preferredStartTime: LocalTime | null;
  preferredEndTime: LocalTime | null;
  budgetMin: number | null;
  budgetMax: number | null;
  urgency: ServiceUrgency | null;
  specialInstructions: string | null;
  attachments: RequestAttachmentResponse[];
  publishedAt: ISODateTime;
}

export interface SubmitProposalRequest {
  proposedPrice: number;
  expectedTimeline: string;
  providerMessage: string;
  conditions?: string | null;
}

export interface ProposalResponse {
  id: UUID;
  requestId: UUID;
  providerId: UUID;
  status: ProposalStatus;
  proposedPrice: number;
  expectedTimeline: string;
  providerMessage: string;
  conditions: string | null;
  rejectedAt: ISODateTime | null;
  withdrawnAt: ISODateTime | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ProposalProviderSummary {
  providerId: UUID;
  experienceYears: number;
  pricingSummary: string;
  professionalDescription: string;
  profilePhotoAvailable: boolean;
  serviceArea: string;
  skills: string[];
}

export interface CustomerProposalResponse {
  proposal: ProposalResponse;
  provider: ProposalProviderSummary;
}

export interface ConfirmBookingRequest {
  scheduledStart: ISODateTime;
  scheduledEnd: ISODateTime;
}

export interface CancelBookingRequest {
  reason?: string | null;
}

export interface BookingStatusHistoryResponse {
  fromStatus: BookingStatus | string | null;
  toStatus: BookingStatus | string;
  actorContext: string;
  reason: string | null;
  occurredAt: ISODateTime;
}

export interface CustomerBookingResponse {
  id: UUID;
  requestId: UUID;
  proposalId: UUID;
  providerId: UUID;
  status: BookingStatus | string;
  agreedPrice: number;
  currency: string;
  description: string;
  generalArea: string;
  exactLocation: string;
  scheduledStart: ISODateTime;
  scheduledEnd: ISODateTime;
  confirmedAt: ISODateTime;
  startedAt: ISODateTime | null;
  providerReportedCompleteAt: ISODateTime | null;
  completedAt: ISODateTime | null;
  cancelledAt: ISODateTime | null;
  cancellationReason: string | null;
  statusHistory: BookingStatusHistoryResponse[];
}

export interface ProviderBookingResponse extends CustomerBookingResponse {
  customerId: UUID;
  customerPhone: string | null;
}

export interface SubmitFeedbackRequest {
  rating: number;
  comment?: string | null;
}

export interface FeedbackResponse {
  id: UUID;
  bookingId: UUID;
  direction: FeedbackDirection;
  rating: number;
  comment: string | null;
  visible: boolean;
  createdAt: ISODateTime;
}

/* ===========================
 * Communication, Moderation, Support & Preferences
 * =========================== */

export interface CreateConversationRequest {
  bookingId?: UUID | null;
  requestId?: UUID | null;
  counterpartAccountId?: UUID | null;
}

export interface ConversationResponse {
  id: UUID;
  customerId: UUID;
  providerId: UUID;
  bookingId: UUID | null;
  requestId: UUID | null;
  state: ConversationState;
  createdAt: ISODateTime;
  lastActivityAt: ISODateTime;
}

export interface SendMessageRequest {
  body: string;
}

export interface MessageResponse {
  id: UUID;
  conversationId: UUID;
  senderAccountId: UUID;
  body: string;
  sentAt: ISODateTime;
  readAt: ISODateTime | null;
}

export interface NotificationResponse {
  id: UUID;
  type: string;
  title: string;
  message: string;
  relatedEntityType: string | null;
  relatedEntityId: UUID | null;
  createdAt: ISODateTime;
  readAt: ISODateTime | null;
}

export interface CreateBlockRequest {
  blockedAccountId: UUID;
  reasonCategory?: BlockReasonCategory | null;
}

export interface BlockResponse {
  blockedAccountId: UUID;
  reasonCategory: BlockReasonCategory | null;
  createdAt: ISODateTime;
}

export interface CreateReportRequest {
  reportedAccountId: UUID;
  category: ReportCategory;
  description: string;
  relatedEntityType?: ReportEntityType | null;
  relatedEntityId?: UUID | null;
}

export interface ReportResponse {
  id: UUID;
  reporterAccountId: UUID;
  reportedAccountId: UUID;
  category: ReportCategory;
  description: string;
  relatedEntityType: ReportEntityType | null;
  relatedEntityId: UUID | null;
  status: ReportStatus;
  moderationNote: string | null;
  reviewedAt: ISODateTime | null;
  createdAt: ISODateTime;
}

export interface ReviewReportRequest {
  status: ReportStatus;
  moderationNote?: string | null;
}

export interface CreateSupportCaseRequest {
  type: SupportCaseType;
  description: string;
  bookingId?: UUID | null;
  requestId?: UUID | null;
}

export interface SupportCaseResponse {
  id: UUID;
  creatorAccountId: UUID;
  type: SupportCaseType;
  status: SupportCaseStatus;
  description: string;
  bookingId: UUID | null;
  requestId: UUID | null;
  assignedAdminId: UUID | null;
  internalNote: string | null;
  resolutionOutcome: string | null;
  resolvedAt: ISODateTime | null;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface ReviewSupportCaseRequest {
  status: SupportCaseStatus;
  internalNote?: string | null;
  resolutionOutcome?: string | null;
}

export interface PreferencesResponse {
  preferredLanguage: PreferredLanguage;
  marketplaceNotificationsEnabled: boolean;
  communicationNotificationsEnabled: boolean;
  supportNotificationsEnabled: boolean;
  updatedAt: ISODateTime | null;
}

export interface UpdatePreferencesRequest {
  preferredLanguage: PreferredLanguage;
  marketplaceNotificationsEnabled: boolean;
  communicationNotificationsEnabled: boolean;
  supportNotificationsEnabled: boolean;
}

/* ===========================
 * Administration
 * =========================== */

export interface AdminActivityEvent {
  id: UUID;
  eventType: string;
  actorAccountId: UUID | null;
  subjectType: string;
  subjectId: UUID;
  occurredAt: ISODateTime;
}

export interface AdminDashboardMetrics {
  totalCustomers: number;
  totalProviders: number;
  activeCategories: number;
  averageProviderRating: number | null;
  completedServices: number;
  cancellationCount: number;
  openReports: number;
  openSupportCases: number;
  verificationCounts: Record<string, number>;
  requestCounts: Record<string, number>;
  bookingCounts: Record<string, number>;
  postingFeeCounts: Record<string, number>;
  recentActivity: AdminActivityEvent[];
}

export interface ChangeAccountStatusRequest {
  status: AccountStatus;
}

export interface AdminAccountResponse {
  id: UUID;
  roles: AccountRole[];
  status: AccountStatus;
  updatedAt: ISODateTime;
}

export interface AdminFeedbackResponse {
  id: UUID;
  bookingId: UUID;
  direction: FeedbackDirection;
  raterAccountId: UUID;
  rateeAccountId: UUID;
  rating: number;
  comment: string | null;
  visible: boolean;
  moderatedAt: ISODateTime | null;
  moderatedBy: UUID | null;
  moderationReason: string | null;
  createdAt: ISODateTime;
}

export interface ModerateFeedbackRequest {
  visible: boolean;
  reason?: string | null;
}

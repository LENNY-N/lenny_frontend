/**
 * Service Requests feature module (Direct Invitation vs. Job Posting,
 * advisory AI category suggestion, protected attachments, and Posting Fee initiation/polling).
 */
export { CustomerInviteProviderPage } from './CustomerInviteProviderPage';
export { CustomerPostingFeePage } from './CustomerPostingFeePage';
export { CustomerPostJobPage, type CustomerPostJobPageProps } from './CustomerPostJobPage';
export {
  createCustomerRequestsService,
  type CustomerRequestsService,
} from './customerRequestsService';
export type {
  CategorySuggestionRequest,
  CategorySuggestionResponse,
  CreateServiceRequestRequest,
  CustomerServiceRequestResponse,
  PostingFeePaymentResponse,
  PostingFeeStatusResponse,
  RequestAttachmentResponse,
  UpdateServiceRequestRequest,
} from '@/api/types';

/**
 * Communication, notifications, safety, support & account settings feature module.
 */
export { AccountSettingsPage } from './AccountSettingsPage';
export { ConversationsMessagesPage } from './ConversationsMessagesPage';
export { HelpSupportPage } from './HelpSupportPage';
export { SharedNotificationsPage } from './SharedNotificationsPage';
export { createCommunicationService, type CommunicationService } from './communicationService';
export type {
  BlockResponse,
  ConversationResponse,
  CreateBlockRequest,
  CreateConversationRequest,
  CreateReportRequest,
  CreateSupportCaseRequest,
  MessageResponse,
  NotificationResponse,
  PreferencesResponse,
  ReportResponse,
  SendMessageRequest,
  SupportCaseResponse,
  UpdatePreferencesRequest,
} from '@/api/types';

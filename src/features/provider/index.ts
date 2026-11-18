/**
 * Slice 5 Service Provider Web Workspace feature module.
 */
export { ProviderHomePage } from './ProviderHomePage';
export { ProviderJobsFeedPage } from './ProviderJobsFeedPage';
export { ProviderJobDetailPage } from './ProviderJobDetailPage';
export { ProviderProposalsInvitationsPage } from './ProviderProposalsInvitationsPage';
export { ProviderInvitationDetailPage } from './ProviderInvitationDetailPage';
export { ProviderProfileSettingsPage } from './ProviderProfileSettingsPage';
export { ProviderAvailabilitySchedulePage } from './ProviderAvailabilitySchedulePage';
export {
  createProviderWorkspaceService,
  type ProviderWorkspaceService,
} from './providerWorkspaceService';
export {
  saveTrackedProposal,
  useTrackedProviderProposals,
} from './providerProposalStore';

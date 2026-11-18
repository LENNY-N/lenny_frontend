import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  NotificationResponse,
  PageResponse,
  PreferencesResponse,
  UpdatePreferencesRequest,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import { useParticipantShell } from '@/app/shells/ParticipantShell';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  getButtonClassName,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { createCommunicationService } from './communicationService';
import styles from './SharedNotificationsPage.module.css';

type CategoryFilter = 'ALL' | 'MARKETPLACE' | 'COMMUNICATION' | 'SUPPORT';

function formatTimestamp(iso: string, isAm: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function classifyNotificationCategory(item: NotificationResponse): Exclude<CategoryFilter, 'ALL'> {
  const typeUpper = item.type.toUpperCase();
  const entityUpper = item.relatedEntityType?.toUpperCase() ?? '';
  if (entityUpper === 'CONVERSATION' || typeUpper.includes('MESSAGE') || typeUpper.includes('CONVERSATION')) {
    return 'COMMUNICATION';
  }
  if (
    entityUpper === 'SUPPORT_CASE' ||
    entityUpper === 'REPORT' ||
    entityUpper === 'VERIFICATION' ||
    typeUpper.includes('SUPPORT') ||
    typeUpper.includes('VERIFICATION')
  ) {
    return 'SUPPORT';
  }
  return 'MARKETPLACE';
}

function resolveNotificationTarget(
  item: NotificationResponse,
  role: 'CUSTOMER' | 'SERVICE_PROVIDER' | 'ADMIN',
  isAm: boolean,
): { href: string; label: string } | null {
  const entityId = item.relatedEntityId;
  const entityType = item.relatedEntityType?.toUpperCase();

  switch (entityType) {
    case 'BOOKING':
      return {
        href:
          role === 'ADMIN'
            ? '/admin/jobs'
            : role === 'SERVICE_PROVIDER'
              ? entityId
                ? `/provider/bookings/${encodeURIComponent(entityId)}`
                : '/provider'
              : entityId
                ? `/customer/bookings/${encodeURIComponent(entityId)}`
                : '/customer/jobs',
        label: isAm ? 'ቀጠሮውን ይመልከቱ' : 'View Booking',
      };
    case 'REQUEST':
    case 'SERVICE_REQUEST':
      return {
        href:
          role === 'ADMIN'
            ? '/admin/jobs'
            : role === 'SERVICE_PROVIDER'
              ? entityId
                ? `/provider/jobs/${encodeURIComponent(entityId)}`
                : '/provider/jobs'
              : entityId
                ? `/customer/requests/${encodeURIComponent(entityId)}`
                : '/customer/jobs',
        label: isAm ? 'ጥያቄውን ይመልከቱ' : 'View Request',
      };
    case 'INVITATION':
      return {
        href:
          role === 'SERVICE_PROVIDER'
            ? entityId
              ? `/provider/invitations/${encodeURIComponent(entityId)}`
              : '/provider/proposals'
            : '/customer/jobs',
        label: isAm ? 'ግብዣውን ይመልከቱ' : 'View Invitation',
      };
    case 'PROPOSAL':
      return {
        href: role === 'SERVICE_PROVIDER' ? '/provider/proposals' : '/customer/jobs',
        label: isAm ? 'የዋጋ ሀሳብ ይመልከቱ' : 'View Proposal',
      };
    case 'CONVERSATION':
      return {
        href: entityId ? `/messages/${encodeURIComponent(entityId)}` : '/messages',
        label: isAm ? 'ውይይት ክፈት' : 'Open Conversation',
      };
    case 'SUPPORT_CASE':
      return {
        href:
          role === 'ADMIN'
            ? '/admin/support'
            : entityId
              ? `/support?caseId=${encodeURIComponent(entityId)}`
              : '/support',
        label: isAm ? 'የድጋፍ ጉዳይ ይመልከቱ' : 'View Support Case',
      };
    case 'VERIFICATION':
      return {
        href:
          role === 'ADMIN'
            ? entityId
              ? `/admin/verifications/${encodeURIComponent(entityId)}`
              : '/admin/verifications'
            : role === 'SERVICE_PROVIDER'
              ? '/provider/onboarding/verification'
              : '/customer/onboarding/verification',
        label: isAm ? 'ማረጋገጫ ይመልከቱ' : 'View Verification',
      };
    default:
      return null;
  }
}

/**
 * Shared Notifications & Preferences Screen (`/notifications`) matching Figma `2130:6010`.
 * Supports Customer, Service Provider, and Admin roles with live unread filtering,
 * authoritative entity navigation, and category notification preference toggles.
 */
export function SharedNotificationsPage() {
  const { language, setLanguage } = useLanguage();
  const { httpClient, session } = useAuthSession();
  const { setUnreadNotificationCount } = useParticipantShell();
  const service = useMemo(() => createCommunicationService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const primaryRole: 'CUSTOMER' | 'SERVICE_PROVIDER' | 'ADMIN' = session.user?.roles.includes('ADMIN')
    ? 'ADMIN'
    : session.user?.roles.includes('SERVICE_PROVIDER')
      ? 'SERVICE_PROVIDER'
      : 'CUSTOMER';

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [notifications, setNotifications] = useState<NotificationResponse[]>([]);
  const [pageMeta, setPageMeta] = useState<PageResponse<NotificationResponse> | null>(null);
  const [preferences, setPreferences] = useState<PreferencesResponse | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);

  const loadData = useCallback(
    async (filterUnread: boolean, signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [notifRes, prefsRes] = await Promise.all([
          service.listNotifications({ unreadOnly: filterUnread, page: 0, size: 20 }, signal),
          service.getPreferences(signal),
        ]);
        if (signal?.aborted) return;

        setNotifications(notifRes.items);
        setPageMeta(notifRes);
        setPreferences(prefsRes);
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [service],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(unreadOnly, controller.signal);
    return () => controller.abort();
  }, [loadData, unreadOnly]);

  useEffect(() => {
    if (isLoading || loadError) return;
    const count = unreadOnly
      ? (pageMeta?.totalItems ?? notifications.length)
      : notifications.filter((n) => n.readAt === null).length;
    setUnreadNotificationCount(count);
  }, [isLoading, loadError, notifications, pageMeta?.totalItems, setUnreadNotificationCount, unreadOnly]);

  const handleLoadMore = async () => {
    if (!pageMeta?.hasNext || isLoadingMore) return;
    setActionError(null);
    setIsLoadingMore(true);
    try {
      const next = await service.listNotifications({
        unreadOnly,
        page: pageMeta.page + 1,
        size: pageMeta.size,
      });
      setNotifications((prev) => [...prev, ...next.items]);
      setPageMeta(next);
    } catch (err) {
      setActionError(err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleMarkRead = async (notificationId: string) => {
    if (markingId) return;
    setActionError(null);
    setMarkingId(notificationId);
    try {
      const updated = await service.markNotificationRead(notificationId);
      setNotifications((prev) =>
        unreadOnly
          ? prev.filter((item) => item.id !== notificationId)
          : prev.map((item) => (item.id === notificationId ? updated : item)),
      );
      if (unreadOnly && pageMeta) {
        setPageMeta({
          ...pageMeta,
          totalItems: Math.max(0, pageMeta.totalItems - 1),
        });
      }
    } catch (err) {
      setActionError(err);
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (isMarkingAll) return;
    setActionError(null);
    setIsMarkingAll(true);
    try {
      await service.markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((prev) =>
        unreadOnly ? [] : prev.map((item) => ({ ...item, readAt: item.readAt ?? readAt })),
      );
      if (pageMeta && unreadOnly) {
        setPageMeta({ ...pageMeta, totalItems: 0, hasNext: false });
      }
    } catch (err) {
      setActionError(err);
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleUpdatePreferences = async (patch: Partial<UpdatePreferencesRequest>) => {
    if (!preferences || isSavingPrefs) return;
    setActionError(null);
    setPrefsNotice(null);
    const payload: UpdatePreferencesRequest = {
      preferredLanguage: patch.preferredLanguage ?? preferences.preferredLanguage,
      marketplaceNotificationsEnabled:
        patch.marketplaceNotificationsEnabled ?? preferences.marketplaceNotificationsEnabled,
      communicationNotificationsEnabled:
        patch.communicationNotificationsEnabled ?? preferences.communicationNotificationsEnabled,
      supportNotificationsEnabled:
        patch.supportNotificationsEnabled ?? preferences.supportNotificationsEnabled,
    };

    setIsSavingPrefs(true);
    try {
      const updated = await service.updatePreferences(payload);
      setPreferences(updated);
      if (patch.preferredLanguage) {
        setLanguage(updated.preferredLanguage);
      }
      setPrefsNotice(isAm ? 'ምርጫዎች ተቀምጠዋል።' : 'Preferences updated.');
    } catch (err) {
      setActionError(err);
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const visibleNotifications = useMemo(() => {
    if (categoryFilter === 'ALL') return notifications;
    return notifications.filter((item) => classifyNotificationCategory(item) === categoryFilter);
  }, [categoryFilter, notifications]);

  const unreadCount = unreadOnly
    ? (pageMeta?.totalItems ?? notifications.length)
    : notifications.filter((n) => n.readAt === null).length;

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <header className={styles.headerRow}>
          <div className={styles.titleGroup}>
            <div className={styles.titleRow}>
              <h1 className={styles.pageTitle}>{isAm ? 'ማሳወቂያዎች' : 'Notifications'}</h1>
              <Badge tone={unreadCount > 0 ? 'brand' : 'neutral'}>
                <span className="lenny-tabular-nums">
                  {unreadCount} {isAm ? 'ያልተነበቡ' : 'Unread'}
                </span>
              </Badge>
            </div>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'ስለ ስራዎችዎ፣ የዋጋ ሀሳቦች፣ መልዕክቶች እና የመለያ ማሻሻያዎች ወቅታዊ መረጃ ያግኙ።'
                : 'Stay updated on your requests, proposals, bookings, messages, and support activity.'}
            </p>
          </div>

          <div className={styles.utilityActions}>
            <Button
              size="sm"
              variant="secondary"
              isLoading={isMarkingAll}
              disabled={unreadCount === 0}
              onClick={() => void handleMarkAllRead()}
            >
              {isAm ? 'ሁሉንም እንደተነበበ ምልክት አድርግ' : 'Mark All as Read'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void loadData(unreadOnly)}>
              {isAm ? 'አድስ' : 'Refresh'}
            </Button>
          </div>
        </header>

        {actionError ? <ProblemAlert error={actionError} /> : null}

        <div className={styles.grid9_3}>
          {/* Left 9 Cols: Notification Feed */}
          <div className={styles.feedCol}>
            <div className={styles.tabsBar}>
              <div
                className={styles.tabList}
                role="tablist"
                aria-label={isAm ? 'የማሳወቂያ ማጣሪያ' : 'Notification read status filter'}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!unreadOnly}
                  className={`${styles.tabButton} ${
                    !unreadOnly ? styles.tabButtonActive : ''
                  }`.trim()}
                  onClick={() => setUnreadOnly(false)}
                >
                  {isAm ? 'ሁሉም ማሳወቂያዎች' : 'All'}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={unreadOnly}
                  className={`${styles.tabButton} ${
                    unreadOnly ? styles.tabButtonActive : ''
                  }`.trim()}
                  onClick={() => setUnreadOnly(true)}
                >
                  {isAm ? 'ያልተነበቡ ብቻ' : 'Unread Only'}
                </button>
              </div>
            </div>

            {isLoading ? (
              <div className={styles.skeletonStack} role="status" aria-label="Loading notifications">
                <Skeleton width="100%" height="110px" radius="lg" />
                <Skeleton width="100%" height="110px" radius="lg" />
                <Skeleton width="100%" height="110px" radius="lg" />
              </div>
            ) : loadError ? (
              <ProblemAlert
                error={loadError}
                fallbackTitle={isAm ? 'ማሳወቂያዎችን መጫን አልተቻለም' : 'Unable to load notifications'}
                action={
                  <Button size="sm" variant="secondary" onClick={() => void loadData(unreadOnly)}>
                    {isAm ? 'እንደገና ሞክር' : 'Retry'}
                  </Button>
                }
              />
            ) : visibleNotifications.length === 0 ? (
              <Card padding="lg">
                <EmptyState
                  title={
                    unreadOnly
                      ? isAm
                        ? 'ምንም ያልተነበበ ማሳወቂያ የለም'
                        : 'All caught up'
                      : isAm
                        ? 'ምንም ማሳወቂያ የለም'
                        : 'No notifications yet'
                  }
                  description={
                    unreadOnly
                      ? isAm
                        ? 'ሁሉንም ማሳወቂያዎች አንብበዋል።'
                        : 'You have no unread notifications right now.'
                      : isAm
                        ? 'የቀጠሮ፣ የመልዕክት እና የድጋፍ ዝመናዎች እዚህ ይታያሉ።'
                        : 'Updates for jobs, proposals, bookings, and support cases will appear here.'
                  }
                />
              </Card>
            ) : (
              <div className={styles.feedList}>
                {visibleNotifications.map((item) => {
                  const isUnread = item.readAt === null;
                  const target = resolveNotificationTarget(item, primaryRole, isAm);
                  return (
                    <article
                      key={item.id}
                      className={`${styles.notifCard} ${
                        isUnread ? styles.notifCardUnread : ''
                      }`.trim()}
                    >
                      <div className={styles.notifTopRow}>
                        <div className={styles.notifBodyGroup}>
                          <div className={styles.notifMetaLine}>
                            {isUnread ? (
                              <span
                                className={styles.unreadDot}
                                aria-label={isAm ? 'ያልተነበበ' : 'Unread'}
                              />
                            ) : null}
                            <Badge tone={isUnread ? 'brand' : 'neutral'}>{item.type}</Badge>
                            <span>{formatTimestamp(item.createdAt, isAm)}</span>
                          </div>
                          <h2 className={styles.notifTitle}>{item.title}</h2>
                          <p className={styles.notifMessage}>{item.message}</p>
                        </div>

                        <div className={styles.notifActions}>
                          {target ? (
                            <Link
                              to={target.href}
                              className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                            >
                              {target.label}
                            </Link>
                          ) : null}
                          {isUnread ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              isLoading={markingId === item.id}
                              onClick={() => void handleMarkRead(item.id)}
                            >
                              {isAm ? 'እንደተነበበ ምልክት አድርግ' : 'Mark Read'}
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })}

                {pageMeta?.hasNext ? (
                  <div className={styles.loadMoreRow}>
                    <Button
                      size="sm"
                      variant="secondary"
                      isLoading={isLoadingMore}
                      onClick={() => void handleLoadMore()}
                    >
                      {isAm ? 'ተጨማሪ ማሳወቂያዎችን ጫን' : 'Load More Notifications'}
                    </Button>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* Right 3 Cols: Category Filter & Delivery Preferences */}
          <aside className={styles.sidebarCol}>
            <Card padding="md">
              <div className={styles.prefStack}>
                <h2 className={styles.sidebarTitle}>
                  {isAm ? 'ማሳወቂያዎችን አጣራ' : 'Filter Alerts'}
                </h2>
                <div className={styles.filterStack}>
                  {(
                    [
                      ['ALL', isAm ? 'ሁሉም አይነቶች' : 'All Notification Types'],
                      ['MARKETPLACE', isAm ? 'ስራዎች፣ ሀሳቦች እና ቀጠሮዎች' : 'Marketplace & Bookings'],
                      ['COMMUNICATION', isAm ? 'ቀጥታ መልዕክቶች' : 'Direct Messages'],
                      ['SUPPORT', isAm ? 'ድጋፍ እና ማረጋገጫ' : 'Support & Verification'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`${styles.filterButton} ${
                        categoryFilter === key ? styles.filterButtonActive : ''
                      }`.trim()}
                      onClick={() => setCategoryFilter(key)}
                    >
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </Card>

            <Card padding="md">
              <div className={styles.prefStack}>
                <h2 className={styles.sidebarTitle}>
                  {isAm ? 'የማሳወቂያ ምርጫዎች' : 'Notification Preferences'}
                </h2>
                {preferences ? (
                  <>
                    <div className={styles.prefRow}>
                      <div className={styles.prefLabelGroup}>
                        <span className={styles.prefLabel}>
                          {isAm ? 'የገበያ ማሳወቂያዎች' : 'Marketplace Alerts'}
                        </span>
                        <span className={styles.prefHint}>
                          {isAm ? 'ግብዣዎች፣ ሀሳቦች እና ቀጠሮዎች' : 'Requests, proposals & bookings'}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-label="Marketplace Alerts"
                        aria-checked={preferences.marketplaceNotificationsEnabled}
                        disabled={isSavingPrefs}
                        className={`${styles.switchBtn} ${
                          preferences.marketplaceNotificationsEnabled ? styles.switchBtnActive : ''
                        }`.trim()}
                        onClick={() =>
                          void handleUpdatePreferences({
                            marketplaceNotificationsEnabled:
                              !preferences.marketplaceNotificationsEnabled,
                          })
                        }
                      >
                        <span className={styles.switchThumb} />
                      </button>
                    </div>

                    <div className={styles.prefRow}>
                      <div className={styles.prefLabelGroup}>
                        <span className={styles.prefLabel}>
                          {isAm ? 'የመልዕክት ማሳወቂያዎች' : 'Communication Alerts'}
                        </span>
                        <span className={styles.prefHint}>
                          {isAm ? 'ቀጥታ የውይይት መልዕክቶች' : 'Direct conversation messages'}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-label="Communication Alerts"
                        aria-checked={preferences.communicationNotificationsEnabled}
                        disabled={isSavingPrefs}
                        className={`${styles.switchBtn} ${
                          preferences.communicationNotificationsEnabled
                            ? styles.switchBtnActive
                            : ''
                        }`.trim()}
                        onClick={() =>
                          void handleUpdatePreferences({
                            communicationNotificationsEnabled:
                              !preferences.communicationNotificationsEnabled,
                          })
                        }
                      >
                        <span className={styles.switchThumb} />
                      </button>
                    </div>

                    <div className={styles.prefRow}>
                      <div className={styles.prefLabelGroup}>
                        <span className={styles.prefLabel}>
                          {isAm ? 'የድጋፍ ዝመናዎች' : 'Support Updates'}
                        </span>
                        <span className={styles.prefHint}>
                          {isAm ? 'የድጋፍ ጉዳይ እና ማረጋገጫ' : 'Support cases & verification'}
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-label="Support Updates"
                        aria-checked={preferences.supportNotificationsEnabled}
                        disabled={isSavingPrefs}
                        className={`${styles.switchBtn} ${
                          preferences.supportNotificationsEnabled ? styles.switchBtnActive : ''
                        }`.trim()}
                        onClick={() =>
                          void handleUpdatePreferences({
                            supportNotificationsEnabled: !preferences.supportNotificationsEnabled,
                          })
                        }
                      >
                        <span className={styles.switchThumb} />
                      </button>
                    </div>

                    {prefsNotice ? (
                      <p className={styles.statusNote} role="status">
                        {prefsNotice}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <Skeleton width="100%" height="140px" radius="md" />
                )}

                <Link
                  to="/settings"
                  className={getButtonClassName({ variant: 'ghost', size: 'sm' })}
                >
                  {isAm ? 'ሙሉ የመለያ ቅንብሮች →' : 'Full Notification & Language Settings →'}
                </Link>
              </div>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}

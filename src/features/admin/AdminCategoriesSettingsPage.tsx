import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import type {
  AccountResponse,
  CategoryResponse,
  PreferencesResponse,
  PreferredLanguage,
  UpdatePreferencesRequest,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import {
  createAdminCategory,
  getAdminCurrentAccount,
  getAdminPreferences,
  getStatusBadgeTone,
  listAdminCategories,
  updateAdminCategory,
  updateAdminPreferences,
} from './adminService';
import styles from './AdminConsole.module.css';

type CategoryStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

interface CategoryModalState {
  mode: 'create' | 'edit';
  targetId: string | null;
  parentId: string;
  nameEn: string;
  nameAm: string;
  description: string;
  active: boolean;
}

function normalizeRootCategories(raw: CategoryResponse[]): CategoryResponse[] {
  const roots = new Map<string, CategoryResponse>();
  const strayChildren: CategoryResponse[] = [];

  for (const item of raw) {
    if (item.parentId === null) {
      roots.set(item.id, {
        ...item,
        subcategories: [...(item.subcategories ?? [])],
      });
    } else {
      strayChildren.push(item);
    }
  }

  for (const child of strayChildren) {
    if (!child.parentId) continue;
    const parent = roots.get(child.parentId);
    if (parent && !parent.subcategories.some((s) => s.id === child.id)) {
      parent.subcategories.push(child);
    }
  }

  return Array.from(roots.values());
}

function mergeCategoryUpdate(
  existing: CategoryResponse[],
  updated: CategoryResponse,
): CategoryResponse[] {
  if (updated.parentId === null) {
    const found = existing.some((root) => root.id === updated.id);
    if (!found) {
      return [...existing, { ...updated, subcategories: updated.subcategories ?? [] }];
    }
    return existing.map((root) =>
      root.id === updated.id
        ? {
            ...updated,
            subcategories:
              updated.subcategories && updated.subcategories.length > 0
                ? updated.subcategories
                : root.subcategories,
          }
        : root,
    );
  }

  return existing.map((root) => {
    if (root.id !== updated.parentId) return root;
    const existsInParent = root.subcategories.some((sub) => sub.id === updated.id);
    return {
      ...root,
      subcategories: existsInParent
        ? root.subcategories.map((sub) => (sub.id === updated.id ? updated : sub))
        : [...root.subcategories, updated],
    };
  });
}

function getEmailInitials(email: string | undefined): string {
  if (!email) return 'AD';
  const local = email.split('@')[0]?.trim() ?? '';
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`.toUpperCase();
  }
  return (local.slice(0, 2) || 'AD').toUpperCase();
}

function getEmailDisplayName(email: string | undefined): string {
  if (!email) return 'Console Administrator';
  return email.split('@')[0]?.trim() || email;
}

/**
 * Admin Categories & Console Settings (`/admin/settings`)
 * matching Figma `2130:12044` and `docs/screens/admin/admin-categories-settings.md`.
 */
export function AdminCategoriesSettingsPage() {
  const { language, setLanguage } = useLanguage();
  const isAm = language === 'AM';
  const { authService, httpClient, session } = useAuthSession();

  // Left Column: Categories
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<unknown>(null);
  const [statusFilter, setStatusFilter] = useState<CategoryStatusFilter>('ALL');
  const [inlineCategoryError, setInlineCategoryError] = useState<unknown>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [categoryNotice, setCategoryNotice] = useState<string | null>(null);

  // Category Modal State
  const [modal, setModal] = useState<CategoryModalState | null>(null);
  const [modalValidationError, setModalValidationError] = useState<string | null>(null);
  const [modalSubmitError, setModalSubmitError] = useState<unknown>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);

  // Right Column: Admin Identity & Preferences
  const [account, setAccount] = useState<AccountResponse | null>(session.user);
  const [preferences, setPreferences] = useState<PreferencesResponse | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState<unknown>(null);
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsError, setPrefsError] = useState<unknown>(null);
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const modalTitleId = useId();
  const nameEnInputId = useId();
  const nameAmInputId = useId();
  const parentSelectId = useId();
  const descInputId = useId();
  const activeCheckboxId = useId();

  const loadCategories = useCallback(
    (signal?: AbortSignal) => {
      setCategoriesLoading(true);
      setCategoriesError(null);

      listAdminCategories(httpClient, signal)
        .then((res) => {
          setCategories(normalizeRootCategories(res));
          setCategoriesLoading(false);
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setCategoriesError(err);
          setCategoriesLoading(false);
        });
    },
    [httpClient],
  );

  const loadAccountAndPreferences = useCallback(
    (signal?: AbortSignal) => {
      setAccountLoading(true);
      setAccountError(null);

      Promise.all([
        getAdminCurrentAccount(httpClient, signal),
        getAdminPreferences(httpClient, signal),
      ])
        .then(([accRes, prefsRes]) => {
          setAccount(accRes);
          setPreferences(prefsRes);
          setAccountLoading(false);
        })
        .catch((err: unknown) => {
          if (signal?.aborted) return;
          setAccountError(err);
          setAccountLoading(false);
        });
    },
    [httpClient],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadCategories(controller.signal);
    loadAccountAndPreferences(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadAccountAndPreferences, loadCategories]);

  useEffect(() => {
    if (!modal) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !modalSubmitting) {
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, modalSubmitting]);

  const openCreateModal = (parentId = '') => {
    setModalValidationError(null);
    setModalSubmitError(null);
    setModal({
      mode: 'create',
      targetId: null,
      parentId,
      nameEn: '',
      nameAm: '',
      description: '',
      active: true,
    });
  };

  const openEditModal = (category: CategoryResponse) => {
    setModalValidationError(null);
    setModalSubmitError(null);
    setModal({
      mode: 'edit',
      targetId: category.id,
      parentId: category.parentId ?? '',
      nameEn: category.name.en,
      nameAm: category.name.am,
      description: category.description ?? '',
      active: category.active,
    });
  };

  const handleModalSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!modal || modalSubmitting) return;

    const trimmedEn = modal.nameEn.trim();
    const trimmedAm = modal.nameAm.trim();
    const trimmedDesc = modal.description.trim();

    if (
      trimmedEn.length < 2 ||
      trimmedEn.length > 120 ||
      trimmedAm.length < 2 ||
      trimmedAm.length > 120
    ) {
      setModalValidationError(
        'Category English and Amharic names must each be between 2 and 120 characters.',
      );
      return;
    }

    if (trimmedDesc.length > 1000) {
      setModalValidationError('Description must not exceed 1000 characters.');
      return;
    }

    setModalValidationError(null);
    setModalSubmitError(null);
    setModalSubmitting(true);
    setInlineCategoryError(null);

    try {
      if (modal.mode === 'create') {
        const created = await createAdminCategory(httpClient, {
          active: modal.active,
          nameEn: trimmedEn,
          nameAm: trimmedAm,
          description: trimmedDesc || null,
          parentId: modal.parentId || null,
        });
        setCategories((prev) => mergeCategoryUpdate(prev, created));
        setCategoryNotice(`Created category "${created.name.en}".`);
      } else if (modal.targetId) {
        const updated = await updateAdminCategory(httpClient, modal.targetId, {
          active: modal.active,
          nameEn: trimmedEn,
          nameAm: trimmedAm,
          description: trimmedDesc || null,
        });
        setCategories((prev) => mergeCategoryUpdate(prev, updated));
        setCategoryNotice(`Updated category "${updated.name.en}".`);
      }
      setModalSubmitting(false);
      setModal(null);
    } catch (err: unknown) {
      setModalSubmitError(err);
      setModalSubmitting(false);
    }
  };

  const handleToggleActive = async (category: CategoryResponse) => {
    if (togglingId) return;
    setInlineCategoryError(null);
    setCategoryNotice(null);
    setTogglingId(category.id);

    try {
      const updated = await updateAdminCategory(httpClient, category.id, {
        active: !category.active,
      });
      setCategories((prev) => mergeCategoryUpdate(prev, updated));
      setCategoryNotice(
        `${updated.name.en} marked ${updated.active ? 'Active' : 'Inactive'}.`,
      );
    } catch (err: unknown) {
      setInlineCategoryError(err);
    } finally {
      setTogglingId(null);
    }
  };

  const handleUpdatePreferences = async (patch: Partial<UpdatePreferencesRequest>) => {
    if (!preferences || prefsSaving) return;
    setPrefsError(null);
    setPrefsNotice(null);
    setPrefsSaving(true);

    const payload: UpdatePreferencesRequest = {
      preferredLanguage: patch.preferredLanguage ?? preferences.preferredLanguage,
      marketplaceNotificationsEnabled:
        patch.marketplaceNotificationsEnabled ?? preferences.marketplaceNotificationsEnabled,
      communicationNotificationsEnabled:
        patch.communicationNotificationsEnabled ?? preferences.communicationNotificationsEnabled,
      supportNotificationsEnabled:
        patch.supportNotificationsEnabled ?? preferences.supportNotificationsEnabled,
    };

    try {
      const updated = await updateAdminPreferences(httpClient, payload);
      setPreferences(updated);
      if (patch.preferredLanguage) {
        setLanguage(updated.preferredLanguage);
      }
      setPrefsNotice(isAm ? 'ምርጫዎች ተቀምጠዋል።' : 'Console preferences updated.');
    } catch (err: unknown) {
      setPrefsError(err);
    } finally {
      setPrefsSaving(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await authService.logout();
    } finally {
      setLoggingOut(false);
    }
  };

  const stats = useMemo(() => {
    let activeRoots = 0;
    let totalSubcategories = 0;
    let inactiveCount = 0;

    for (const root of categories) {
      if (root.active) activeRoots += 1;
      else inactiveCount += 1;
      for (const sub of root.subcategories) {
        totalSubcategories += 1;
        if (!sub.active) inactiveCount += 1;
      }
    }

    return { activeRoots, totalSubcategories, inactiveCount };
  }, [categories]);

  const visibleCategories = useMemo(() => {
    if (statusFilter === 'ALL') return categories;
    const wantActive = statusFilter === 'ACTIVE';
    return categories
      .map((root) => {
        const matchingSubs = root.subcategories.filter((sub) => sub.active === wantActive);
        if (root.active === wantActive || matchingSubs.length > 0) {
          return {
            ...root,
            subcategories: matchingSubs,
          };
        }
        return null;
      })
      .filter((item): item is CategoryResponse => item !== null);
  }, [categories, statusFilter]);

  return (
    <div className={styles.pageStack}>
      <Card padding="md" className={styles.contextCard}>
        <div className={styles.contextTopRow}>
          <div className={styles.headingBlock}>
            <div className={styles.statusMetaRow}>
              <h1 className={styles.pageTitle}>
                {isAm ? 'ምድቦች እና የኮንሶል ቅንብሮች' : 'Categories & Console Settings'}
              </h1>
              <Badge tone="success">{stats.activeRoots} Active Trades</Badge>
              <Badge tone="info">{stats.totalSubcategories} Subcategories</Badge>
              {stats.inactiveCount > 0 ? (
                <Badge tone="neutral">{stats.inactiveCount} Inactive</Badge>
              ) : null}
            </div>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'ባለ ሁለት ቋንቋ (EN / አማርኛ) የአገልግሎት ምድቦችን፣ ንዑስ ምድቦችን እና የአስተዳዳሪ ኮንሶል ምርጫዎችን ያስተዳድሩ።'
                : 'Manage bilingual English and Amharic marketplace service categories, one-level subcategories, and administrator console preferences.'}
            </p>
          </div>

          <div className={styles.filterActions}>
            <Button variant="primary" size="md" onClick={() => openCreateModal('')}>
              Add Category
            </Button>
          </div>
        </div>
      </Card>

      <div className={styles.split8_4}>
        {/* Left 8 Cols: Bilingual Service Categories & Subcategories Manager */}
        <Card padding="md">
          <div className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Bilingual Service Categories</h2>
              <p className={styles.sectionSubtitle}>
                Root trades and one-level nested subcategories (includes active and inactive records).
              </p>
            </div>

            <div className={styles.segmentedGroup} role="group" aria-label="Category status filter">
              {(
                [
                  { value: 'ALL', label: 'All' },
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={statusFilter === opt.value}
                  className={`${styles.segmentedBtn} ${
                    statusFilter === opt.value ? styles.segmentedBtnActive : ''
                  }`.trim()}
                  onClick={() => setStatusFilter(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: 'var(--space-3)' }}>
            <ProblemAlert
              error={categoriesError}
              fallbackTitle="Unable to load service categories"
            />
            <ProblemAlert
              error={inlineCategoryError}
              fallbackTitle="Unable to update category status"
            />
            {categoryNotice ? (
              <div className={styles.successNotice} role="status">
                {categoryNotice}
              </div>
            ) : null}
          </div>

          {categoriesLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <Skeleton height="120px" radius="lg" label="Loading service categories" />
              <Skeleton height="120px" radius="lg" />
              <Skeleton height="120px" radius="lg" />
            </div>
          ) : visibleCategories.length > 0 ? (
            <div className={styles.categoryTreeList}>
              {visibleCategories.map((root) => (
                <div key={root.id} className={styles.categoryRootBlock}>
                  <div className={styles.categoryRootHeader}>
                    <div className={styles.categoryTitleGroup}>
                      <div className={styles.categoryTitleRow}>
                        <h3 className={styles.categoryNameEn}>{root.name.en}</h3>
                        <span className={styles.categoryNameAm}>{root.name.am}</span>
                        <Badge tone={root.active ? 'success' : 'neutral'}>
                          {root.active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      {root.description ? (
                        <p className={styles.categoryDescription}>{root.description}</p>
                      ) : null}
                    </div>

                    <div className={styles.categoryActions}>
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Add subcategory under ${root.name.en}`}
                        onClick={() => openCreateModal(root.id)}
                      >
                        + Add Subcategory
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`Edit ${root.name.en}`}
                        onClick={() => openEditModal(root)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant={root.active ? 'ghost' : 'primary'}
                        isLoading={togglingId === root.id}
                        disabled={Boolean(togglingId)}
                        aria-label={`${root.active ? 'Deactivate' : 'Activate'} ${root.name.en}`}
                        onClick={() => void handleToggleActive(root)}
                      >
                        {root.active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  </div>

                  {root.subcategories.length > 0 ? (
                    <div className={styles.subcategoryGrid}>
                      {root.subcategories.map((sub) => (
                        <div key={sub.id} className={styles.subcategoryRow}>
                          <div className={styles.subcategoryMeta}>
                            <div className={styles.categoryTitleRow}>
                              <span className={styles.subcategoryNameEn}>{sub.name.en}</span>
                              <span className={styles.subcategoryNameAm}>{sub.name.am}</span>
                              <Badge tone={sub.active ? 'success' : 'neutral'}>
                                {sub.active ? 'Active' : 'Inactive'}
                              </Badge>
                            </div>
                            {sub.description ? (
                              <span className={styles.categoryDescription}>{sub.description}</span>
                            ) : null}
                          </div>

                          <div className={styles.categoryActions}>
                            <Button
                              size="sm"
                              variant="secondary"
                              aria-label={`Edit ${sub.name.en}`}
                              onClick={() => openEditModal(sub)}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant={sub.active ? 'ghost' : 'primary'}
                              isLoading={togglingId === sub.id}
                              disabled={Boolean(togglingId)}
                              aria-label={`${sub.active ? 'Deactivate' : 'Activate'} ${sub.name.en}`}
                              onClick={() => void handleToggleActive(sub)}
                            >
                              {sub.active ? 'Deactivate' : 'Activate'}
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : !categoriesError ? (
            <EmptyState
              title="No matching categories"
              description="Create a bilingual root service category or switch the Active/Inactive filter."
              action={
                <Button size="sm" variant="primary" onClick={() => openCreateModal('')}>
                  Add Category
                </Button>
              }
            />
          ) : null}
        </Card>

        {/* Right 4 Cols: Admin Identity & Console Preferences */}
        <aside className={styles.splitInspectorSticky} aria-label="Administrator settings">
          <Card padding="md">
            <section aria-label="Admin identity" className={styles.formStack}>
              <div className={styles.inspectorHeader}>
                <div>
                  <h2 className={styles.inspectorTitle}>Admin Identity</h2>
                  <p className={styles.sectionSubtitle}>Authenticated console account</p>
                </div>
                {account ? (
                  <Badge tone={getStatusBadgeTone(account.status)}>{account.status}</Badge>
                ) : null}
              </div>

              <ProblemAlert
                error={accountError}
                fallbackTitle="Unable to load administrator identity"
              />

              {accountLoading && !account ? (
                <Skeleton height="120px" />
              ) : account ? (
                <div className={styles.formStack}>
                  <div className={styles.adminIdentityRow}>
                    <span className={styles.adminAvatarCircle} aria-hidden="true">
                      {getEmailInitials(account.email)}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, color: 'var(--color-text-hero)' }}>
                        {getEmailDisplayName(account.email)}
                      </div>
                      <div
                        style={{
                          fontSize: 'var(--text-caption-size)',
                          color: 'var(--color-text-secondary)',
                          wordBreak: 'break-word',
                        }}
                      >
                        {account.email}
                      </div>
                    </div>
                  </div>

                  <div className={styles.metaGrid}>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Roles</span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
                        {account.roles.map((role) => (
                          <Badge key={role} tone="info">
                            {role}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Contact Status</span>
                      <span className={styles.metaVal}>
                        {account.contactVerification.emailVerified ? 'Email Verified' : 'Unverified'}
                      </span>
                    </div>
                    {account.phone ? (
                      <div className={styles.metaItem}>
                        <span className={styles.metaKey}>Phone</span>
                        <span className={styles.metaVal}>{account.phone}</span>
                      </div>
                    ) : null}
                    <div className={styles.metaItem}>
                      <span className={styles.metaKey}>Account ID</span>
                      <span className={`${styles.metaVal} ${styles.monoId}`}>{account.id}</span>
                    </div>
                  </div>

                  <Button
                    variant="danger"
                    size="sm"
                    fullWidth
                    isLoading={loggingOut}
                    onClick={() => void handleLogout()}
                  >
                    Log Out
                  </Button>
                </div>
              ) : null}
            </section>
          </Card>

          <Card padding="md">
            <section aria-label="Console preferences" className={styles.formStack}>
              <div className={styles.inspectorHeader}>
                <div>
                  <h2 className={styles.inspectorTitle}>Console Preferences</h2>
                  <p className={styles.sectionSubtitle}>
                    UI localization &amp; alert routing
                  </p>
                </div>
              </div>

              <ProblemAlert
                error={prefsError}
                fallbackTitle="Unable to save console preferences"
              />

              {prefsNotice ? (
                <div className={styles.successNotice} role="status">
                  {prefsNotice}
                </div>
              ) : null}

              <div className={styles.langGrid} role="group" aria-label="Console language">
                {(
                  [
                    ['EN', 'English (EN)'],
                    ['AM', 'Amharic (አማርኛ)'],
                  ] as [PreferredLanguage, string][]
                ).map(([code, label]) => {
                  const isActive = (preferences?.preferredLanguage ?? language) === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={isActive}
                      disabled={!preferences || prefsSaving}
                      className={`${styles.langChoice} ${
                        isActive ? styles.langChoiceActive : ''
                      }`.trim()}
                      onClick={() => void handleUpdatePreferences({ preferredLanguage: code })}
                    >
                      <span>{label}</span>
                      <Badge tone={isActive ? 'success' : 'neutral'}>
                        {isActive ? 'Active' : code}
                      </Badge>
                    </button>
                  );
                })}
              </div>

              {preferences ? (
                <div className={styles.formStack}>
                  <div className={styles.prefRow}>
                    <div>
                      <p className={styles.prefLabel}>Marketplace Notifications</p>
                      <p className={styles.prefSub}>Requests, proposals &amp; bookings</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="Marketplace Notifications"
                      aria-checked={preferences.marketplaceNotificationsEnabled}
                      disabled={prefsSaving}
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
                    <div>
                      <p className={styles.prefLabel}>Communication Notifications</p>
                      <p className={styles.prefSub}>Direct message escalations</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="Communication Notifications"
                      aria-checked={preferences.communicationNotificationsEnabled}
                      disabled={prefsSaving}
                      className={`${styles.switchBtn} ${
                        preferences.communicationNotificationsEnabled ? styles.switchBtnActive : ''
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
                    <div>
                      <p className={styles.prefLabel}>Support Notifications</p>
                      <p className={styles.prefSub}>Dispute cases &amp; moderation reports</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-label="Support Notifications"
                      aria-checked={preferences.supportNotificationsEnabled}
                      disabled={prefsSaving}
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
                </div>
              ) : accountLoading ? (
                <Skeleton height="120px" />
              ) : null}
            </section>
          </Card>
        </aside>
      </div>

      {modal ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !modalSubmitting) {
              setModal(null);
            }
          }}
        >
          <div
            className={styles.modalPanel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
          >
            <div className={styles.modalHeader}>
              <div>
                <h2 id={modalTitleId} className={styles.modalTitle}>
                  {modal.mode === 'create'
                    ? modal.parentId
                      ? 'Create Subcategory'
                      : 'Create Service Category'
                    : 'Edit Category'}
                </h2>
                <p className={styles.sectionSubtitle}>
                  One-level taxonomy only: subcategories belong directly under a root category.
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                disabled={modalSubmitting}
                aria-label="Close category dialog"
                onClick={() => setModal(null)}
              >
                Close
              </Button>
            </div>

            <form className={styles.formStack} onSubmit={(e) => void handleModalSubmit(e)}>
              {modal.mode === 'create' ? (
                <div className={styles.formStack}>
                  <label htmlFor={parentSelectId} className={styles.fieldLabel}>
                    Parent Category (Optional — Root Level Only)
                  </label>
                  <select
                    id={parentSelectId}
                    className={styles.select}
                    value={modal.parentId}
                    disabled={modalSubmitting}
                    onChange={(e) =>
                      setModal((prev) => (prev ? { ...prev, parentId: e.target.value } : prev))
                    }
                  >
                    <option value="">Root Category (Top Level)</option>
                    {categories.map((root) => (
                      <option key={root.id} value={root.id}>
                        {root.name.en} ({root.name.am})
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className={styles.formStack}>
                <label htmlFor={nameEnInputId} className={styles.fieldLabel}>
                  English Name (EN)
                </label>
                <input
                  id={nameEnInputId}
                  type="text"
                  autoFocus
                  className={styles.input}
                  maxLength={120}
                  disabled={modalSubmitting}
                  placeholder="e.g. Water Heater Repair"
                  value={modal.nameEn}
                  onChange={(e) => {
                    setModal((prev) => (prev ? { ...prev, nameEn: e.target.value } : prev));
                    if (modalValidationError) setModalValidationError(null);
                  }}
                />
              </div>

              <div className={styles.formStack}>
                <label htmlFor={nameAmInputId} className={styles.fieldLabel}>
                  Amharic Name (AM)
                </label>
                <input
                  id={nameAmInputId}
                  type="text"
                  className={styles.input}
                  maxLength={120}
                  disabled={modalSubmitting}
                  placeholder="ለምሳሌ፡ የውሃ ማሞቂያ ጥገና"
                  value={modal.nameAm}
                  onChange={(e) => {
                    setModal((prev) => (prev ? { ...prev, nameAm: e.target.value } : prev));
                    if (modalValidationError) setModalValidationError(null);
                  }}
                />
              </div>

              <div className={styles.formStack}>
                <label htmlFor={descInputId} className={styles.fieldLabel}>
                  Description (Optional)
                </label>
                <textarea
                  id={descInputId}
                  className={styles.textarea}
                  maxLength={1000}
                  disabled={modalSubmitting}
                  placeholder="Scope summary shown in marketplace browsing..."
                  value={modal.description}
                  onChange={(e) => {
                    setModal((prev) => (prev ? { ...prev, description: e.target.value } : prev));
                    if (modalValidationError) setModalValidationError(null);
                  }}
                />
              </div>

              <label htmlFor={activeCheckboxId} className={styles.checkboxRow}>
                <input
                  id={activeCheckboxId}
                  type="checkbox"
                  checked={modal.active}
                  disabled={modalSubmitting}
                  onChange={(e) =>
                    setModal((prev) => (prev ? { ...prev, active: e.target.checked } : prev))
                  }
                />
                <span>Active in public marketplace category browse and provider assignment</span>
              </label>

              {modalValidationError ? (
                <p className={styles.fieldError} role="alert">
                  {modalValidationError}
                </p>
              ) : null}

              <ProblemAlert
                error={modalSubmitError}
                fallbackTitle="Unable to save category"
              />

              <div className={styles.modalFooter}>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={modalSubmitting}
                  onClick={() => setModal(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={modalSubmitting}
                  disabled={modalSubmitting}
                >
                  {modal.mode === 'create' ? 'Create Category' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

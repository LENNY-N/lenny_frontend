import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useProtectedMediaUrl } from '@/api/mediaLoader';
import type {
  AccountResponse,
  BlockResponse,
  CustomerProfileResponse,
  DistrictResponse,
  ExternalIdentityResponse,
  PhoneOtpRequestedResponse,
  PreferencesResponse,
  PreferredLanguage,
  ProviderProfileResponse,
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
  Input,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { acquireGoogleIdToken } from '@/features/auth/googleIdToken';
import { createCommunicationService } from './communicationService';
import styles from './AccountSettingsPage.module.css';

const E164_PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;
const SIX_DIGIT_OTP_REGEX = /^[0-9]{6}$/;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MiB backend default

function getEmailPrefix(email: string | undefined): string {
  if (!email) return 'Participant';
  return email.split('@')[0] || email;
}

/**
 * Shared Account Settings, Security & Blocks (`/settings`) matching Figma `2130:6968`.
 * Reconciled strictly with `openapi.json`: omits unbacked Change Password / Delete Account
 * UI and enforces the backend's 10 MiB JPEG/PNG profile photo limit.
 */
export function AccountSettingsPage() {
  const { language, setLanguage } = useLanguage();
  const { authService, httpClient, session, sessionStore } = useAuthSession();
  const { setParticipantDisplayName } = useParticipantShell();
  const service = useMemo(() => createCommunicationService(httpClient), [httpClient]);
  const isAm = language === 'AM';
  const isProvider = Boolean(session.user?.roles.includes('SERVICE_PROVIDER'));

  const getAccessToken = useCallback(
    () => sessionStore.getSnapshot().accessToken,
    [sessionStore],
  );

  const [account, setAccount] = useState<AccountResponse | null>(session.user);
  const [districts, setDistricts] = useState<DistrictResponse[]>([]);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfileResponse | null>(null);
  const [providerProfile, setProviderProfile] = useState<ProviderProfileResponse | null>(null);
  const [preferences, setPreferences] = useState<PreferencesResponse | null>(null);
  const [blocks, setBlocks] = useState<BlockResponse[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  // Editable Profile fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(session.user?.email ?? '');
  const [phone, setPhone] = useState(session.user?.phone ?? '');
  const [serviceAreaId, setServiceAreaId] = useState('');
  const [providerArea, setProviderArea] = useState('Bole');
  const [experienceYears, setExperienceYears] = useState('0');
  const [pricingSummary, setPricingSummary] = useState('');
  const [professionalDescription, setProfessionalDescription] = useState('');

  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileError, setProfileError] = useState<unknown>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Photo upload/delete
  const [photoError, setPhotoError] = useState<unknown>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDeletingPhoto, setIsDeletingPhoto] = useState(false);

  // Phone OTP
  const [otpChallenge, setOtpChallenge] = useState<PhoneOtpRequestedResponse | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<unknown>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  // Preferences
  const [prefsError, setPrefsError] = useState<unknown>(null);
  const [prefsNotice, setPrefsNotice] = useState<string | null>(null);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  // Google Link
  const [linkedGoogle, setLinkedGoogle] = useState<ExternalIdentityResponse | null>(null);
  const [googleError, setGoogleError] = useState<unknown>(null);
  const [isLinkingGoogle, setIsLinkingGoogle] = useState(false);

  // Blocks
  const [blockError, setBlockError] = useState<unknown>(null);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const photoInputId = useId();
  const districtSelectId = useId();
  const otpCodeId = useId();

  const currentPhotoUrl = isProvider
    ? providerProfile?.profilePhotoUrl ?? null
    : customerProfile?.profilePhotoUrl ?? null;

  const protectedPhoto = useProtectedMediaUrl(currentPhotoUrl, getAccessToken);

  const loadSettings = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [accRes, districtsRes, prefsRes, blocksRes, profileRes] = await Promise.all([
          service.getAccount(signal),
          service.getDistricts(signal),
          service.getPreferences(signal),
          service.listBlocks(signal),
          isProvider
            ? service.getProviderProfileOrNull(signal)
            : service.getCustomerProfileOrNull(signal),
        ]);
        if (signal?.aborted) return;

        setAccount(accRes);
        setDistricts(districtsRes);
        setPreferences(prefsRes);
        setBlocks(blocksRes);

        if (isProvider) {
          const prov = profileRes as ProviderProfileResponse | null;
          setProviderProfile(prov);
          if (prov) {
            setFullName(prov.fullName ?? '');
            setEmail(prov.email);
            setPhone(prov.phone ?? '');
            setProviderArea(prov.serviceArea);
            setExperienceYears(String(prov.experienceYears));
            setPricingSummary(prov.pricingSummary);
            setProfessionalDescription(prov.professionalDescription);
            setParticipantDisplayName(prov.fullName ?? getEmailPrefix(prov.email));
          } else {
            setEmail(accRes.email);
            setPhone(accRes.phone ?? '');
          }
        } else {
          const cust = profileRes as CustomerProfileResponse | null;
          setCustomerProfile(cust);
          if (cust) {
            setFullName(cust.fullName);
            setEmail(cust.email);
            setPhone(cust.phone ?? '');
            setServiceAreaId(cust.serviceAreaId);
            setParticipantDisplayName(cust.fullName);
          } else {
            setEmail(accRes.email);
            setPhone(accRes.phone ?? '');
          }
        }

        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [isProvider, service, setParticipantDisplayName],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadSettings(controller.signal);
    return () => controller.abort();
  }, [loadSettings]);

  useEffect(() => {
    if (!otpChallenge?.resendAvailableAt) {
      setCooldownSeconds(0);
      return;
    }
    const compute = () => {
      const diff = Date.parse(otpChallenge.resendAvailableAt) - Date.now();
      return diff > 0 ? Math.ceil(diff / 1000) : 0;
    };
    const initial = compute();
    setCooldownSeconds(initial);
    if (initial <= 0) return;

    const timer = window.setInterval(() => {
      const next = compute();
      setCooldownSeconds(next);
      if (next <= 0) window.clearInterval(timer);
    }, 100);
    return () => window.clearInterval(timer);
  }, [otpChallenge?.resendAvailableAt]);

  const handlePhotoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setPhotoNotice(null);

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setPhotoError(
        new Error(
          isAm ? 'JPEG ወይም PNG ምስል ብቻ ይፈቀዳል።' : 'Only JPEG or PNG images are supported.',
        ),
      );
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError(
        new Error(
          isAm
            ? 'የመገለጫ ፎቶ ከ10 MiB መብለጥ የለበትም።'
            : 'Profile photo must be 10 MiB or smaller.',
        ),
      );
      return;
    }

    setIsUploadingPhoto(true);
    try {
      const res = await service.uploadProfilePhoto(file);
      if (isProvider) {
        setProviderProfile((prev) =>
          prev
            ? { ...prev, profilePhotoAvailable: true, profilePhotoUrl: res.profilePhotoUrl }
            : prev,
        );
      } else {
        setCustomerProfile((prev) =>
          prev ? { ...prev, profilePhotoUrl: res.profilePhotoUrl } : prev,
        );
      }
      setPhotoNotice(isAm ? 'የመገለጫ ፎቶ ተዘምኗል።' : 'Profile photo updated.');
    } catch (err) {
      setPhotoError(err);
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = async () => {
    setPhotoError(null);
    setPhotoNotice(null);
    setIsDeletingPhoto(true);
    try {
      await service.deleteProfilePhoto();
      if (isProvider) {
        setProviderProfile((prev) =>
          prev ? { ...prev, profilePhotoAvailable: false, profilePhotoUrl: null } : prev,
        );
      } else {
        setCustomerProfile((prev) => (prev ? { ...prev, profilePhotoUrl: null } : prev));
      }
      setPhotoNotice(isAm ? 'የመገለጫ ፎቶ ተወግዷል።' : 'Profile photo removed.');
    } catch (err) {
      setPhotoError(err);
    } finally {
      setIsDeletingPhoto(false);
    }
  };

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    setProfileNotice(null);
    const errors: Record<string, string> = {};

    if (fullName.trim().length < 2 || fullName.trim().length > 160) {
      errors.fullName = isAm
        ? 'ሙሉ ስም ከ2 እስከ 160 ቁምፊ መሆን አለበት።'
        : 'Full name must be between 2 and 160 characters.';
    }
    const trimmedPhone = phone.trim();
    if (trimmedPhone.length > 0 && !E164_PHONE_REGEX.test(trimmedPhone)) {
      errors.phone = isAm
        ? 'ስልክ ቁጥር በE.164 ቅርጸት መሆን አለበት (+251...)።'
        : 'Phone must use E.164 format (e.g. +251911234567).';
    }
    if (!isProvider && !serviceAreaId) {
      errors.serviceAreaId = isAm ? 'እባክዎ ክፍለ ከተማ ይምረጡ።' : 'Please select a district.';
    }
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSavingProfile(true);
    try {
      if (isProvider) {
        const expNum = Number.parseInt(experienceYears, 10);
        const updated = await service.saveProviderProfile({
          fullName: fullName.trim(),
          email: email.trim() || null,
          phone: trimmedPhone || null,
          serviceArea: providerArea.trim() || 'Bole',
          experienceYears: Number.isInteger(expNum) && expNum >= 0 ? expNum : 0,
          pricingSummary:
            pricingSummary.trim().length >= 2
              ? pricingSummary.trim()
              : 'Quoted per service request.',
          professionalDescription:
            professionalDescription.trim().length >= 20
              ? professionalDescription.trim()
              : 'Skilled Addis Ababa service professional serving residential clients.',
          skills: providerProfile?.skills ?? [],
          portfolioSummary: providerProfile?.portfolioSummary ?? null,
        });
        setProviderProfile(updated);
        setParticipantDisplayName(updated.fullName ?? getEmailPrefix(updated.email));
      } else {
        const updated = await service.saveCustomerProfile({
          email: account?.email ?? email,
          fullName: fullName.trim(),
          phone: trimmedPhone || null,
          preferredLanguage: preferences?.preferredLanguage ?? language,
          serviceAreaId,
        });
        setCustomerProfile(updated);
        setParticipantDisplayName(updated.fullName);
      }
      setProfileNotice(isAm ? 'መገለጫ ተቀምጧል።' : 'Profile settings saved.');
    } catch (err) {
      setProfileError(err);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleRequestOtp = async () => {
    setOtpError(null);
    setOtpNotice(null);
    const trimmed = phone.trim();
    if (!E164_PHONE_REGEX.test(trimmed)) {
      setProfileErrors((prev) => ({
        ...prev,
        phone: isAm
          ? 'ትክክለኛ E.164 ስልክ ቁጥር ያስገቡ (+251...)።'
          : 'Enter a valid E.164 phone number (+251...) first.',
      }));
      return;
    }

    setIsRequestingOtp(true);
    try {
      const challenge = await service.requestPhoneOtp(trimmed);
      setOtpChallenge(challenge);
      setOtpNotice(
        isAm
          ? 'የማረጋገጫ ኮድ ተልኳል። ባለ 6 አሃዝ ኮዱን ከታች ያስገቡ።'
          : 'OTP code queued. Enter the 6-digit verification code within 5 minutes.',
      );
    } catch (err) {
      setOtpError(err);
    } finally {
      setIsRequestingOtp(false);
    }
  };

  const handleVerifyOtp = async (event: FormEvent) => {
    event.preventDefault();
    if (!otpChallenge) return;
    setOtpError(null);
    setOtpNotice(null);
    if (!SIX_DIGIT_OTP_REGEX.test(otpCode.trim())) {
      setOtpError(
        new Error(isAm ? 'እባክዎ ባለ 6 አሃዝ ኮድ ያስገቡ።' : 'Enter the exact 6-digit numeric code.'),
      );
      return;
    }
    setIsVerifyingOtp(true);
    try {
      const res = await service.verifyPhoneOtp({
        challengeId: otpChallenge.challengeId,
        code: otpCode.trim(),
      });
      setAccount((prev) => (prev ? { ...prev, contactVerification: res } : prev));
      setCustomerProfile((prev) =>
        prev
          ? { ...prev, emailVerified: res.emailVerified, phoneVerified: res.phoneVerified }
          : prev,
      );
      setProviderProfile((prev) =>
        prev
          ? { ...prev, emailVerified: res.emailVerified, phoneVerified: res.phoneVerified }
          : prev,
      );
      setOtpChallenge(null);
      setOtpCode('');
      setOtpNotice(
        isAm ? 'ስልክ ቁጥርዎ በተሳካ ሁኔታ ተረጋግጧል።' : 'Your phone number has been verified.',
      );
    } catch (err) {
      setOtpError(err);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleUpdatePreferences = async (patch: Partial<UpdatePreferencesRequest>) => {
    if (!preferences || isSavingPrefs) return;
    setPrefsError(null);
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
      setPrefsNotice(isAm ? 'ምርጫዎች ተቀምጠዋል።' : 'Language & notification preferences saved.');
    } catch (err) {
      setPrefsError(err);
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleLinkGoogle = async () => {
    if (isLinkingGoogle) return;
    setGoogleError(null);
    setIsLinkingGoogle(true);
    try {
      const idToken = await acquireGoogleIdToken();
      const linked = await service.linkGoogleAccount(idToken);
      setLinkedGoogle(linked);
    } catch (err) {
      setGoogleError(err);
    } finally {
      setIsLinkingGoogle(false);
    }
  };

  const handleUnblock = async (blockedAccountId: string) => {
    if (unblockingId) return;
    setBlockError(null);
    setUnblockingId(blockedAccountId);
    try {
      await service.removeBlock(blockedAccountId);
      setBlocks((prev) => prev.filter((b) => b.blockedAccountId !== blockedAccountId));
    } catch (err) {
      setBlockError(err);
    } finally {
      setUnblockingId(null);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await authService.logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const activeProfile = isProvider ? providerProfile : customerProfile;
  const emailVerified =
    activeProfile?.emailVerified ?? account?.contactVerification.emailVerified ?? false;
  const phoneVerified =
    activeProfile?.phoneVerified ?? account?.contactVerification.phoneVerified ?? false;
  const verificationStatus =
    account?.marketplaceVerifications[0]?.status ?? 'PENDING';
  const displayName = fullName.trim() || getEmailPrefix(account?.email);
  const phoneChanged = Boolean(activeProfile && phone.trim() !== (activeProfile.phone ?? '').trim());
  const emailChanged = Boolean(
    isProvider && providerProfile && email.trim() !== providerProfile.email,
  );

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <header className={styles.pageHeader}>
          <div>
            <h1 className={styles.pageTitle}>
              {isAm ? 'የመለያ ቅንብሮች' : 'Account Settings'}
            </h1>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'መገለጫዎን፣ የስልክ ማረጋገጫዎን፣ ቋንቋን፣ የGoogle ማገናኛን እና የታገዱ መለያዎችን ያስተዳድሩ።'
                : 'Manage your personal profile, phone OTP verification, language, Google link, and blocked accounts.'}
            </p>
          </div>
        </header>

        {isLoading ? (
          <div className={styles.skeletonStack} role="status" aria-label="Loading account settings">
            <Skeleton width="100%" height="180px" radius="lg" />
            <Skeleton width="100%" height="260px" radius="lg" />
          </div>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={isAm ? 'የመለያ ቅንብሮችን መጫን አልተቻለም' : 'Unable to load account settings'}
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadSettings()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <div className={styles.grid3_9}>
            {/* Left Sidebar */}
            <aside className={styles.sidebarCol}>
              <Card padding="md">
                <div className={styles.identityCard}>
                  <div className={styles.identityTop}>
                    <div className={styles.avatarCircle}>
                      {protectedPhoto.objectUrl ? (
                        <img
                          src={protectedPhoto.objectUrl}
                          alt={isAm ? 'የመለያ መገለጫ ፎቶ' : 'Account profile photo'}
                          className={styles.avatarImg}
                        />
                      ) : (
                        <span aria-hidden="true">{displayName.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div>
                      <h2 className={styles.identityName}>{displayName}</h2>
                      <p className={styles.identityEmail}>{account?.email}</p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                    <Badge tone="brand">{isProvider ? 'SERVICE_PROVIDER' : 'CUSTOMER'}</Badge>
                    <Badge tone={verificationStatus === 'APPROVED' ? 'success' : 'warning'}>
                      {verificationStatus}
                    </Badge>
                  </div>
                </div>
              </Card>

              <nav className={styles.anchorNav} aria-label="Account settings sections">
                <a href="#account-profile" className={styles.anchorLink}>
                  {isAm ? 'መገለጫ እና ፎቶ' : 'Account & Profile'}
                </a>
                <a href="#phone-verification" className={styles.anchorLink}>
                  {isAm ? 'ስልክ OTP ማረጋገጫ' : 'Contact Verification'}
                </a>
                <a href="#language-notifications" className={styles.anchorLink}>
                  {isAm ? 'ቋንቋ እና ማሳወቂያ' : 'Language & Notifications'}
                </a>
                <a href="#linked-signin" className={styles.anchorLink}>
                  {isAm ? 'Google ማገናኘት' : 'Linked Sign-In'}
                </a>
                <a href="#blocked-accounts" className={styles.anchorLink}>
                  {isAm ? 'የታገዱ መለያዎች' : 'Blocked Accounts'}
                </a>
                <a href="#session-management" className={styles.anchorLink}>
                  {isAm ? 'መውጣት' : 'Session'}
                </a>
              </nav>
            </aside>

            {/* Right Content Canvas */}
            <div className={styles.contentCol}>
              {/* Section 1: Account & Profile Summary + Photo */}
              <Card padding="lg" id="account-profile">
                <div className={styles.stack}>
                  <div className={styles.sectionHeader} style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        {isAm ? 'የመለያ እና መገለጫ መረጃ' : 'Account & Profile Summary'}
                      </h2>
                      <p className={styles.sectionSub}>
                        {isAm
                          ? 'የተጠበቀ የመገለጫ ፎቶዎን እና የግል መገለጫ ዝርዝሮችዎን ያስተዳድሩ።'
                          : 'Manage your protected profile photo and personal account details.'}
                      </p>
                    </div>
                  </div>

                  <div className={styles.photoBanner}>
                    <div className={styles.photoLeft}>
                      <div className={styles.avatarCircle}>
                        {protectedPhoto.objectUrl ? (
                          <img
                            src={protectedPhoto.objectUrl}
                            alt={isAm ? 'የመገለጫ ፎቶ ቅድመ እይታ' : 'Profile photo preview'}
                            className={styles.avatarImg}
                          />
                        ) : (
                          <span aria-hidden="true">{displayName.slice(0, 2).toUpperCase()}</span>
                        )}
                      </div>
                      <div>
                        <p style={{ margin: 0, fontWeight: 600 }}>
                          {isAm ? 'የመገለጫ ፎቶ' : 'Profile Photo'}
                        </p>
                        <p className={styles.sectionSub}>
                          {isAm ? 'JPEG ወይም PNG · ከፍተኛው 10 MiB' : 'JPEG or PNG · Max 10 MiB'}
                        </p>
                      </div>
                    </div>

                    <div className={styles.photoActions}>
                      <input
                        id={photoInputId}
                        type="file"
                        accept="image/jpeg,image/png"
                        className="lenny-sr-only"
                        disabled={!activeProfile || isUploadingPhoto}
                        onChange={(e) => void handlePhotoUpload(e)}
                      />
                      <label
                        htmlFor={photoInputId}
                        className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                      >
                        {isUploadingPhoto
                          ? isAm
                            ? 'በመስቀል ላይ...'
                            : 'Uploading...'
                          : isAm
                            ? 'ፎቶ ስቀል'
                            : 'Upload Photo'}
                      </label>
                      {currentPhotoUrl ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          isLoading={isDeletingPhoto}
                          onClick={() => void handleDeletePhoto()}
                        >
                          {isAm ? 'ፎቶ አስወግድ' : 'Remove Photo'}
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {photoError ? <ProblemAlert error={photoError} /> : null}
                  {photoNotice ? (
                    <div className={styles.successBanner} role="status">
                      {photoNotice}
                    </div>
                  ) : null}
                  {profileError ? <ProblemAlert error={profileError} /> : null}
                  {profileNotice ? (
                    <div className={styles.successBanner} role="status">
                      {profileNotice}
                    </div>
                  ) : null}

                  <form
                    onSubmit={(e) => void handleSaveProfile(e)}
                    className={styles.stack}
                    noValidate
                  >
                    <div className={styles.formGrid2}>
                      <Input
                        label={isAm ? 'ሙሉ ስም' : 'Full Name'}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        error={profileErrors.fullName}
                      />

                      <div className={styles.fieldGroup}>
                        <Input
                          label={isAm ? 'ኢሜይል አድራሻ' : 'Email Address'}
                          type="email"
                          value={email}
                          readOnly={!isProvider}
                          onChange={(e) => setEmail(e.target.value)}
                          hint={
                            emailVerified
                              ? isAm
                                ? 'ኢሜይል ተረጋግጧል'
                                : 'Email Verified'
                              : isAm
                                ? 'ኢሜይል አልተረጋገጠም'
                                : 'Email Unverified'
                          }
                        />
                        {emailChanged ? (
                          <p className={styles.warningNote} role="note">
                            {isAm
                              ? 'ኢሜይል መቀየር የኢሜይል ማረጋገጫን ዳግም ያስጀምራል።'
                              : 'Changing your email resets email verification until re-verified.'}
                          </p>
                        ) : null}
                      </div>

                      <div className={styles.fieldGroup}>
                        <Input
                          label={isAm ? 'ስልክ ቁጥር' : 'Phone Number'}
                          type="tel"
                          placeholder="+251911234567"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          error={profileErrors.phone}
                          hint={
                            phoneVerified
                              ? isAm
                                ? 'በSMS ተረጋግጧል'
                                : 'Verified via SMS'
                              : isAm
                                ? 'ገና አልተረጋገጠም'
                                : 'Not yet verified'
                          }
                        />
                        {phoneChanged ? (
                          <p className={styles.warningNote} role="note">
                            {isAm
                              ? 'ስልክ ቁጥር መቀየር የስልክ ማረጋገጫን ብቻ ዳግም ያስጀምራል።'
                              : 'Updating your phone number resets only phone verification.'}
                          </p>
                        ) : null}
                      </div>

                      {!isProvider ? (
                        <div className={styles.fieldGroup}>
                          <label htmlFor={districtSelectId} className={styles.fieldLabel}>
                            {isAm ? 'የአዲስ አበባ ክፍለ ከተማ' : 'Addis Ababa District'}
                          </label>
                          <select
                            id={districtSelectId}
                            className={styles.select}
                            value={serviceAreaId}
                            onChange={(e) => setServiceAreaId(e.target.value)}
                          >
                            <option value="">
                              {isAm ? 'ክፍለ ከተማ ይምረጡ' : 'Select district'}
                            </option>
                            {districts.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.city})
                              </option>
                            ))}
                          </select>
                          {profileErrors.serviceAreaId ? (
                            <span className={styles.fieldError} role="alert">
                              {profileErrors.serviceAreaId}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <Input
                          label={isAm ? 'ዋና የስራ አካባቢ' : 'Primary Service Area'}
                          value={providerArea}
                          onChange={(e) => setProviderArea(e.target.value)}
                        />
                      )}
                    </div>

                    <div>
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        isLoading={isSavingProfile}
                      >
                        {isAm ? 'መገለጫ አስቀምጥ' : 'Save Profile Changes'}
                      </Button>
                    </div>
                  </form>
                </div>
              </Card>

              {/* Section 2: Phone OTP Verification */}
              <Card padding="lg" id="phone-verification">
                <div className={styles.stack}>
                  <div className={styles.sectionHeader} style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        {isAm ? 'የስልክ OTP ማረጋገጫ' : 'Contact Verification (Phone OTP)'}
                      </h2>
                      <p className={styles.sectionSub}>
                        {isAm
                          ? 'ኢትዮ ቴሌኮም እና ሳፋሪኮም ኢትዮጵያ E.164 ቁጥሮችን (+251...) ያረጋግጡ።'
                          : 'Verify your E.164 Ethio Telecom or Safaricom ET phone number via 6-digit SMS code.'}
                      </p>
                    </div>
                    <Badge tone={phoneVerified ? 'success' : 'neutral'}>
                      {phoneVerified
                        ? isAm
                          ? 'ስልክ ተረጋግጧል'
                          : 'Phone Verified'
                        : isAm
                          ? 'አልተረጋገጠም'
                          : 'Unverified'}
                    </Badge>
                  </div>

                  {otpError ? <ProblemAlert error={otpError} /> : null}
                  {otpNotice ? (
                    <div className={styles.successBanner} role="status">
                      {otpNotice}
                    </div>
                  ) : null}

                  <div className={styles.otpRow}>
                    <Button
                      size="md"
                      variant="secondary"
                      disabled={cooldownSeconds > 0 || isRequestingOtp}
                      isLoading={isRequestingOtp}
                      onClick={() => void handleRequestOtp()}
                    >
                      {cooldownSeconds > 0
                        ? isAm
                          ? `እንደገና ላክ በ${cooldownSeconds}ሰ`
                          : `Resend in ${cooldownSeconds}s`
                        : otpChallenge
                          ? isAm
                            ? 'ኮድ እንደገና ላክ'
                            : 'Resend OTP Code'
                          : isAm
                            ? 'OTP ኮድ ላክ'
                            : 'Send OTP Code'}
                    </Button>
                  </div>

                  {otpChallenge ? (
                    <form
                      onSubmit={(e) => void handleVerifyOtp(e)}
                      className={styles.otpRow}
                      noValidate
                    >
                      <div style={{ minWidth: '220px' }}>
                        <Input
                          id={otpCodeId}
                          label={isAm ? 'ባለ 6 አሃዝ ማረጋገጫ ኮድ' : '6-digit verification code'}
                          inputMode="numeric"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="123456"
                        />
                      </div>
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        isLoading={isVerifyingOtp}
                      >
                        {isAm ? 'ስልክ አረጋግጥ' : 'Verify Phone'}
                      </Button>
                    </form>
                  ) : null}
                </div>
              </Card>

              {/* Section 3: Language & Notification Preferences */}
              <Card padding="lg" id="language-notifications">
                <div className={styles.stack}>
                  <div className={styles.sectionHeader} style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        {isAm ? 'ቋንቋ እና የማሳወቂያ ምርጫዎች' : 'Language & Notification Preferences'}
                      </h2>
                      <p className={styles.sectionSub}>
                        {isAm
                          ? 'የበይነገጽ ቋንቋ እና የማሳወቂያ ምድቦችን ወዲያውኑ ያስተካክሉ።'
                          : 'Switch interface language (EN / AM) and control in-app notification categories.'}
                      </p>
                    </div>
                  </div>

                  {prefsError ? <ProblemAlert error={prefsError} /> : null}
                  {prefsNotice ? (
                    <div className={styles.successBanner} role="status">
                      {prefsNotice}
                    </div>
                  ) : null}

                  <div className={styles.langGrid}>
                    {(
                      [
                        ['EN', 'English (EN)'],
                        ['AM', 'Amharic (አማርኛ)'],
                      ] as [PreferredLanguage, string][]
                    ).map(([langCode, label]) => {
                      const active = (preferences?.preferredLanguage ?? language) === langCode;
                      return (
                        <button
                          key={langCode}
                          type="button"
                          aria-pressed={active}
                          disabled={isSavingPrefs}
                          className={`${styles.langChoice} ${
                            active ? styles.langChoiceActive : ''
                          }`.trim()}
                          onClick={() =>
                            void handleUpdatePreferences({ preferredLanguage: langCode })
                          }
                        >
                          <span>{label}</span>
                          <Badge tone={active ? 'success' : 'neutral'}>
                            {active ? (isAm ? 'ንቁ' : 'Active') : langCode}
                          </Badge>
                        </button>
                      );
                    })}
                  </div>

                  {preferences ? (
                    <div className={styles.stack} style={{ gap: 'var(--space-2)' }}>
                      <div className={styles.prefRow}>
                        <div>
                          <p style={{ margin: 0, fontWeight: 600 }}>
                            {isAm ? 'የገበያ ማሳወቂያዎች' : 'Marketplace Notifications'}
                          </p>
                          <p className={styles.sectionSub}>
                            {isAm ? 'ስራዎች፣ ግብዣዎች እና ቀጠሮዎች' : 'Requests, invitations & bookings'}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-label="Marketplace Notifications"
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
                        <div>
                          <p style={{ margin: 0, fontWeight: 600 }}>
                            {isAm ? 'የውይይት መልዕክቶች' : 'Communication Notifications'}
                          </p>
                          <p className={styles.sectionSub}>
                            {isAm ? 'አዲስ የውይይት መልዕክቶች' : 'Direct participant messages'}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-label="Communication Notifications"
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
                        <div>
                          <p style={{ margin: 0, fontWeight: 600 }}>
                            {isAm ? 'የድጋፍ ዝመናዎች' : 'Support Notifications'}
                          </p>
                          <p className={styles.sectionSub}>
                            {isAm ? 'የድጋፍ ጉዳይ እና ማረጋገጫ ዝመና' : 'Support cases & review updates'}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-label="Support Notifications"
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
                    </div>
                  ) : null}
                </div>
              </Card>

              {/* Section 4: Linked Sign-In (Google Identity) */}
              <Card padding="lg" id="linked-signin">
                <div className={styles.stack}>
                  <div className={styles.sectionHeader} style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        {isAm ? 'የGoogle መለያ ማገናኛ' : 'Linked Sign-In'}
                      </h2>
                      <p className={styles.sectionSub}>
                        {isAm
                          ? 'ተመሳሳይ ኢሜይል ያለው Google መለያ በግልጽ ያገናኙ።'
                          : 'Explicitly link your verified matching-email Google account to this LENNY profile.'}
                      </p>
                    </div>
                    <Button
                      size="md"
                      variant="secondary"
                      isLoading={isLinkingGoogle}
                      onClick={() => void handleLinkGoogle()}
                    >
                      {isAm ? 'Google መለያ አገናኝ' : 'Link Google Account'}
                    </Button>
                  </div>

                  {googleError ? <ProblemAlert error={googleError} /> : null}
                  {linkedGoogle ? (
                    <div className={styles.successBanner} role="status">
                      Google Linked: {linkedGoogle.verifiedEmail}
                    </div>
                  ) : null}
                </div>
              </Card>

              {/* Section 5: Blocked Accounts Management */}
              <Card padding="lg" id="blocked-accounts">
                <div className={styles.stack}>
                  <div className={styles.sectionHeader} style={{ marginBottom: 0 }}>
                    <div>
                      <h2 className={styles.sectionTitle}>
                        {isAm ? 'የታገዱ መለያዎች' : 'Blocked Accounts'}
                      </h2>
                      <p className={styles.sectionSub}>
                        {isAm
                          ? 'ያገዷቸውን ተጠቃሚዎች ያስተዳድሩ።'
                          : 'Manage participants blocked from sending you new messages, invitations, or proposals.'}
                      </p>
                    </div>
                    <Badge tone="neutral">{blocks.length}</Badge>
                  </div>

                  <div className={styles.infoBanner}>
                    {isAm
                      ? 'እገዳ ማንሳት የመልዕክት ታሪክን ይጠብቃል እና ነባር ቀጠሮዎችን አይለውጥም።'
                      : 'Unblocking preserves message history and does not alter existing Bookings.'}
                  </div>

                  {blockError ? <ProblemAlert error={blockError} /> : null}

                  {blocks.length === 0 ? (
                    <EmptyState
                      title={isAm ? 'ምንም የታገደ መለያ የለም' : 'No blocked accounts'}
                      description={
                        isAm
                          ? 'ማንኛውንም ተጠቃሚ ሲያግዱ እዚህ ይታያል።'
                          : 'Accounts you block from conversations appear here.'
                      }
                    />
                  ) : (
                    <div className={styles.stack} style={{ gap: 'var(--space-2)' }}>
                      {blocks.map((block) => (
                        <div key={block.blockedAccountId} className={styles.blockItem}>
                          <div>
                            <p className="lenny-tabular-nums" style={{ margin: 0, fontWeight: 600 }}>
                              {block.blockedAccountId}
                            </p>
                            <p className={styles.sectionSub}>
                              {block.reasonCategory ?? 'OTHER'}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            isLoading={unblockingId === block.blockedAccountId}
                            onClick={() => void handleUnblock(block.blockedAccountId)}
                          >
                            {isAm ? 'እገዳ አንሳ' : 'Unblock'}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>

              {/* Section 6: Session Sign Out */}
              <Card padding="lg" id="session-management">
                <div className={styles.sectionHeader} style={{ marginBottom: 0 }}>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      {isAm ? 'የመግቢያ ክፍለ ጊዜ' : 'Session Management'}
                    </h2>
                    <p className={styles.sectionSub}>
                      {isAm
                        ? 'የአሁኑን የመግቢያ ቶከን ሰርዘው ከዚህ አሳሽ ይውጡ።'
                        : 'Revoke your active refresh session and clear local credentials on this device.'}
                    </p>
                  </div>
                  <Button
                    size="md"
                    variant="danger"
                    isLoading={isLoggingOut}
                    onClick={() => void handleLogout()}
                  >
                    {isAm ? 'ውጣ' : 'Log Out'}
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

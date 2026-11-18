import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { useProtectedMediaUrl } from '@/api/mediaLoader';
import type {
  CategoryResponse,
  DistrictResponse,
  PhoneOtpRequestedResponse,
  ProviderProfileResponse,
  VerificationResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import { useParticipantShell } from '@/app/shells/ParticipantShell';
import {
  Badge,
  Button,
  Card,
  Input,
  ProblemAlert,
  Skeleton,
  getButtonClassName,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { getLocalizedCategoryName } from '@/features/marketplace/utils';
import { composeServiceArea, parseServiceArea } from '@/features/onboarding/providerOnboardingUtils';
import { getEmailPrefix, getProviderStatusTone } from './providerFormatters';
import { createProviderWorkspaceService } from './providerWorkspaceService';
import styles from './ProviderWorkspace.module.css';

type SettingsTab = 'personal' | 'professional' | 'categories' | 'photo';

const E164_PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIX_DIGIT_OTP_REGEX = /^[0-9]{6}$/;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/**
 * Provider Profile & Categories Management (`/provider/profile`)
 * matching Figma Page 13 (`2130:4756`) and `docs/screens/provider/provider-profile-settings.md`.
 * Strictly replaces Figma's Telebirr/CBE Payout card with an Availability & Verification Quick Card.
 */
export function ProviderProfileSettingsPage() {
  const { language } = useLanguage();
  const { httpClient, session, sessionStore } = useAuthSession();
  const { setParticipantDisplayName } = useParticipantShell();
  const service = useMemo(() => createProviderWorkspaceService(httpClient), [httpClient]);
  const isAm = language === 'AM';

  const getAccessToken = useCallback(
    () => sessionStore.getSnapshot().accessToken,
    [sessionStore],
  );

  const [profile, setProfile] = useState<ProviderProfileResponse | null>(null);
  const [verification, setVerification] = useState<VerificationResponse | null>(null);
  const [districts, setDistricts] = useState<DistrictResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [savedCategoryIds, setSavedCategoryIds] = useState<string[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);

  const [activeTab, setActiveTab] = useState<SettingsTab>('personal');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  // Personal fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [primaryArea, setPrimaryArea] = useState('');
  const [extraAreas, setExtraAreas] = useState<string[]>([]);
  const [retainedLegacyArea, setRetainedLegacyArea] = useState<string | null>(null);

  // Professional fields
  const [experienceYearsRaw, setExperienceYearsRaw] = useState('0');
  const [pricingSummary, setPricingSummary] = useState('');
  const [professionalDescription, setProfessionalDescription] = useState('');
  const [portfolioSummary, setPortfolioSummary] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillDraft, setSkillDraft] = useState('');

  // Phone OTP
  const [otpChallenge, setOtpChallenge] = useState<PhoneOtpRequestedResponse | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<unknown>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  // Save/upload states
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<unknown>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [photoError, setPhotoError] = useState<unknown>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDeletingPhoto, setIsDeletingPhoto] = useState(false);

  const areaSelectId = useId();
  const descId = useId();
  const pricingId = useId();
  const portfolioId = useId();
  const photoInputId = useId();

  const protectedPhoto = useProtectedMediaUrl(profile?.profilePhotoUrl, getAccessToken);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [profileRes, selectedCatsRes, categoriesRes, districtsRes, verificationRes] =
          await Promise.all([
            service.getProfile(signal),
            service.getCategoriesSelection(signal),
            service.getCategories(signal),
            service.getDistricts(signal),
            service.getVerification(signal),
          ]);
        if (signal?.aborted) return;

        setProfile(profileRes);
        const catIds = selectedCatsRes.map((c) => c.id);
        setSavedCategoryIds(catIds);
        setSelectedCategoryIds(catIds);
        setCategories(categoriesRes.filter((c) => c.active));
        setDistricts(districtsRes);
        setVerification(verificationRes);

        if (profileRes) {
          setFullName(profileRes.fullName ?? '');
          setEmail(profileRes.email ?? session.user?.email ?? '');
          setPhone(profileRes.phone ?? '');
          const parsedArea = parseServiceArea(profileRes.serviceArea, districtsRes);
          setPrimaryArea(parsedArea.primaryArea);
          setExtraAreas(parsedArea.extraAreas);
          setRetainedLegacyArea(parsedArea.isLegacyCustom ? parsedArea.primaryArea : null);
          setExperienceYearsRaw(String(profileRes.experienceYears));
          setPricingSummary(profileRes.pricingSummary ?? '');
          setProfessionalDescription(profileRes.professionalDescription ?? '');
          setPortfolioSummary(profileRes.portfolioSummary ?? '');
          setSkills(profileRes.skills ?? []);
          setParticipantDisplayName(
            profileRes.fullName?.trim() || getEmailPrefix(profileRes.email),
          );
        } else {
          setEmail(session.user?.email ?? '');
          setPhone(session.user?.phone ?? '');
          setParticipantDisplayName(getEmailPrefix(session.user?.email));
        }

        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [service, session.user?.email, session.user?.phone, setParticipantDisplayName],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  useEffect(() => {
    if (!otpChallenge?.resendAvailableAt) {
      setCooldownSeconds(0);
      return;
    }
    const compute = () => {
      const ms = Date.parse(otpChallenge.resendAvailableAt) - Date.now();
      return ms > 0 ? Math.ceil(ms / 1000) : 0;
    };
    const initial = compute();
    setCooldownSeconds(initial);
    if (initial <= 0) return;

    const timer = window.setInterval(() => {
      const next = compute();
      setCooldownSeconds(next);
      if (next <= 0) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [otpChallenge?.resendAvailableAt]);

  const emailChanged =
    profile !== null && email.trim().toLowerCase() !== (profile.email ?? '').trim().toLowerCase();
  const phoneChanged =
    profile !== null && phone.trim() !== (profile.phone ?? '').trim();

  const marketplaceEligible = Boolean(
    verification?.status === 'APPROVED' &&
      profile?.setupComplete &&
      savedCategoryIds.length > 0 &&
      session.user?.status === 'ACTIVE',
  );

  const handleAddSkill = () => {
    const trimmed = skillDraft.trim();
    if (!trimmed || skills.length >= 30) return;
    if (!skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills((prev) => [...prev, trimmed]);
    }
    setSkillDraft('');
  };

  const handleSkillKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddSkill();
    }
  };

  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryIds((prev) => {
      if (prev.includes(categoryId)) {
        return prev.filter((id) => id !== categoryId);
      }
      if (prev.length >= 20) return prev;
      return [...prev, categoryId];
    });
    setValidationErrors((prev) => ({ ...prev, categories: '' }));
  };

  const handleSavePersonal = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError(null);
    setSaveNotice(null);

    const errors: Record<string, string> = {};
    if (fullName.trim().length < 2 || fullName.trim().length > 160) {
      errors.fullName = isAm
        ? 'ሙሉ ስም ከ2 እስከ 160 ቁምፊዎች መሆን አለበት።'
        : 'Full name must be between 2 and 160 characters.';
    }
    if (email.trim().length > 0 && !EMAIL_REGEX.test(email.trim())) {
      errors.email = isAm ? 'ትክክለኛ ኢሜይል ያስገቡ።' : 'Enter a valid email address.';
    }
    if (phone.trim().length > 0 && !E164_PHONE_REGEX.test(phone.trim())) {
      errors.phone = isAm
        ? 'ስልክ ቁጥር በE.164 ቅርጸት መሆን አለበት (+251...)።'
        : 'Phone must use E.164 format (e.g. +251911234567).';
    }
    if (primaryArea.trim().length < 2) {
      errors.serviceArea = isAm
        ? 'ዋና የስራ ክፍለ ከተማ ይምረጡ።'
        : 'Please select a primary Addis Ababa operating sub-city.';
    }

    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) return;

    const expNum = Number.parseInt(experienceYearsRaw, 10);
    const safeExp = Number.isInteger(expNum) && expNum >= 0 && expNum <= 80 ? expNum : 0;
    const safeDesc =
      professionalDescription.trim().length >= 20
        ? professionalDescription.trim()
        : 'Experienced Addis Ababa skilled service professional serving residential clients.';
    const safePricing =
      pricingSummary.trim().length >= 2
        ? pricingSummary.trim()
        : 'Service inspection and repair quoted per request.';

    setIsSaving(true);
    try {
      const updated = await service.saveProfile({
        fullName: fullName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        serviceArea: composeServiceArea(primaryArea, extraAreas),
        experienceYears: safeExp,
        pricingSummary: safePricing,
        professionalDescription: safeDesc,
        portfolioSummary: portfolioSummary.trim() || null,
        skills,
      });
      setProfile(updated);
      setParticipantDisplayName(updated.fullName?.trim() || getEmailPrefix(updated.email));
      if (!updated.phoneVerified) {
        setOtpChallenge(null);
        setOtpCode('');
      }
      setSaveNotice(isAm ? 'የግል መረጃ ተቀምጧል።' : 'Personal info saved.');
    } catch (err) {
      setSaveError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveProfessional = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError(null);
    setSaveNotice(null);

    const errors: Record<string, string> = {};
    const parsedExp = Number(experienceYearsRaw.trim());
    if (
      experienceYearsRaw.trim().length === 0 ||
      !Number.isInteger(parsedExp) ||
      parsedExp < 0 ||
      parsedExp > 80
    ) {
      errors.experienceYears = isAm
        ? 'የስራ ልምድ ከ0 እስከ 80 መሆን አለበት።'
        : 'Experience years must be between 0 and 80.';
    }
    if (professionalDescription.trim().length < 20 || professionalDescription.trim().length > 4000) {
      errors.professionalDescription = isAm
        ? 'የባለሙያ መግለጫ ቢያንስ 20 ቁምፊዎች መሆን አለበት።'
        : 'Professional description must be at least 20 characters (max 4,000).';
    }
    if (pricingSummary.trim().length < 2 || pricingSummary.trim().length > 1000) {
      errors.pricingSummary = isAm
        ? 'የዋጋ ማጠቃለያ ከ2 እስከ 1,000 ቁምፊዎች መሆን አለበት።'
        : 'Pricing summary must be between 2 and 1,000 characters.';
    }
    if (portfolioSummary.trim().length > 4000) {
      errors.portfolioSummary = isAm
        ? 'የስራ ማሳያ ከ4,000 ቁምፊዎች መብለጥ የለበትም።'
        : 'Portfolio summary must not exceed 4,000 characters.';
    }

    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    try {
      const updated = await service.saveProfile({
        fullName: fullName.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        serviceArea: composeServiceArea(primaryArea || 'Bole', extraAreas),
        experienceYears: parsedExp,
        pricingSummary: pricingSummary.trim(),
        professionalDescription: professionalDescription.trim(),
        portfolioSummary: portfolioSummary.trim() || null,
        skills,
      });
      setProfile(updated);
      setSaveNotice(isAm ? 'የባለሙያ መገለጫ ተቀምጧል።' : 'Professional profile saved.');
    } catch (err) {
      setSaveError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveCategories = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError(null);
    setSaveNotice(null);

    if (selectedCategoryIds.length < 1 || selectedCategoryIds.length > 20) {
      setValidationErrors({
        categories: isAm
          ? 'ቢያንስ 1 የአገልግሎት ዘርፍ ይምረጡ (ከፍተኛው 20)።'
          : 'Select between 1 and 20 active service categories.',
      });
      return;
    }

    setIsSaving(true);
    try {
      const saved = await service.saveCategoriesSelection(selectedCategoryIds);
      const ids = saved.map((c) => c.id);
      setSavedCategoryIds(ids);
      setSelectedCategoryIds(ids);
      setSaveNotice(isAm ? 'የአገልግሎት ዘርፎች ተቀምጠዋል።' : 'Service categories saved.');
    } catch (err) {
      setSaveError(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestOtp = async () => {
    setOtpError(null);
    setOtpNotice(null);
    const trimmed = phone.trim();
    if (!E164_PHONE_REGEX.test(trimmed)) {
      setValidationErrors((prev) => ({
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
          ? 'የማረጋገጫ ኮድ ተልኳል። ባለ 6 አሃዝ ኮዱን ያስገቡ።'
          : 'Verification code queued. Enter the 6-digit code within 5 minutes.',
      );
    } catch (err) {
      setOtpError(err);
    } finally {
      setIsRequestingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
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
      setProfile((prev) =>
        prev
          ? { ...prev, emailVerified: res.emailVerified, phoneVerified: res.phoneVerified }
          : prev,
      );
      setOtpChallenge(null);
      setOtpCode('');
      setOtpNotice(isAm ? 'ስልክ ቁጥርዎ ተረጋግጧል።' : 'Phone number verified.');
    } catch (err) {
      setOtpError(err);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setPhotoNotice(null);

    if (file.size > MAX_UPLOAD_BYTES) {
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
      setProfile((prev) =>
        prev
          ? { ...prev, profilePhotoAvailable: true, profilePhotoUrl: res.profilePhotoUrl }
          : prev,
      );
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
      setProfile((prev) =>
        prev ? { ...prev, profilePhotoAvailable: false, profilePhotoUrl: null } : prev,
      );
      setPhotoNotice(isAm ? 'የመገለጫ ፎቶ ተወግዷል።' : 'Profile photo removed.');
    } catch (err) {
      setPhotoError(err);
    } finally {
      setIsDeletingPhoto(false);
    }
  };

  const verificationStatus = verification?.status ?? 'PENDING';
  const displayName = fullName.trim() || getEmailPrefix(email || session.user?.email);

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper}`}>
        <header className={styles.headerRow}>
          <div className={styles.headerMain}>
            <div className={styles.titleRow}>
              <h1 className={styles.pageTitle}>
                {isAm ? 'የእኔ የባለሙያ መገለጫ' : 'My Professional Profile'}
              </h1>
              {marketplaceEligible ? (
                <Badge tone="success">{isAm ? 'በገበያ ላይ ክፍት' : 'Live on LENNY'}</Badge>
              ) : null}
            </div>
            <p className={styles.pageSubtitle}>
              {isAm
                ? 'የሙያ መረጃዎን፣ የአገልግሎት ዘርፎችዎን እና የመገናኛ ዝርዝሮችዎን ያስተዳድሩ።'
                : 'Keep your professional credentials, service categories, and contact preferences up to date.'}
            </p>
          </div>

          {marketplaceEligible && profile?.accountId ? (
            <Link
              to={`/providers/${encodeURIComponent(profile.accountId)}`}
              className={getButtonClassName({ variant: 'secondary', size: 'md' })}
            >
              {isAm ? 'የህዝብ መገለጫ ይመልከቱ' : 'View Public Profile'}
            </Link>
          ) : null}
        </header>

        {isLoading ? (
          <div className={styles.skeletonStack} role="status" aria-label="Loading provider profile">
            <Skeleton width="100%" height="120px" radius="lg" />
            <div className={styles.settingsGrid3_9}>
              <Skeleton width="100%" height="320px" radius="lg" />
              <Skeleton width="100%" height="420px" radius="lg" />
            </div>
          </div>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={isAm ? 'መገለጫን መጫን አልተቻለም' : 'Unable to load provider profile'}
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadData()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <>
            {/* Top Profile Summary Card */}
            <section className={styles.profileSummaryCard} aria-label="Provider profile summary">
              <div className={styles.profileIdentityRow}>
                <div className={styles.avatarCircle}>
                  {protectedPhoto.objectUrl ? (
                    <img
                      src={protectedPhoto.objectUrl}
                      alt={isAm ? 'የባለሙያ ማጠቃለያ ምስል' : 'Provider summary avatar'}
                      className={styles.avatarImg}
                    />
                  ) : (
                    <span className={styles.avatarFallback} aria-hidden="true">
                      {displayName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className={styles.formStack} style={{ gap: '6px' }}>
                  <div className={styles.titleRow}>
                    <h2 className={styles.cardTitle}>{displayName}</h2>
                    <Badge tone={getProviderStatusTone(verificationStatus)}>
                      {verificationStatus}
                    </Badge>
                    <Badge tone="neutral">{isAm ? 'ደረጃ ያልተሰጠው / አዲስ' : 'Unrated / New'}</Badge>
                  </div>
                  <p className={styles.metaRow}>
                    <span>{primaryArea || (isAm ? 'አዲስ አበባ' : 'Addis Ababa')}</span>
                    <span>·</span>
                    <span>
                      {experienceYearsRaw || '0'}{' '}
                      {isAm ? 'ዓመታት ልምድ' : 'Years of Experience'}
                    </span>
                  </p>
                </div>
              </div>

              <div className={styles.verificationStatusWell}>
                <p className={styles.wellLabel}>
                  {isAm ? 'የመድረክ ማረጋገጫ' : `Verification: ${verificationStatus}`}
                </p>
                <p className={styles.fieldHint}>
                  {isAm
                    ? 'ማረጋገጫ የቀረቡ ሰነዶችን እና መረጃዎችን የመድረክ ግምገማ ብቻ ያመለክታል።'
                    : 'Verification reflects platform review of submitted documents and information only.'}
                </p>
              </div>
            </section>

            {/* 3/9 Workspace Grid */}
            <div className={styles.settingsGrid3_9}>
              <aside className={styles.settingsSidebar}>
                <nav
                  className={styles.settingsTabNav}
                  role="tablist"
                  aria-label={isAm ? 'የመገለጫ ቅንብር ትሮች' : 'Profile settings tabs'}
                >
                  {(
                    [
                      ['personal', isAm ? 'የግል እና መገናኛ መረጃ' : 'Personal & Contact Info'],
                      ['professional', isAm ? 'የሙያ መገለጫ' : 'Professional Profile'],
                      ['categories', isAm ? 'የአገልግሎት ዘርፎች' : 'Service Categories'],
                      ['photo', isAm ? 'የመገለጫ ፎቶ' : 'Profile Photo'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === key}
                      className={`${styles.settingsTabBtn} ${
                        activeTab === key ? styles.settingsTabBtnActive : ''
                      }`.trim()}
                      onClick={() => {
                        setActiveTab(key);
                        setSaveNotice(null);
                        setSaveError(null);
                      }}
                    >
                      <span>{label}</span>
                      <span aria-hidden="true">›</span>
                    </button>
                  ))}
                </nav>

                {/* Reconciled Availability & Verification Quick Card (Zero Telebirr / Payout UI) */}
                <Card padding="md">
                  <div className={styles.formStack}>
                    <div className={styles.cardTopRow}>
                      <h3 className={styles.cardTitle}>
                        {isAm ? 'የስራ ሰዓት እና ማረጋገጫ' : 'Availability & Verification'}
                      </h3>
                      <Badge tone={getProviderStatusTone(verificationStatus)}>
                        {verificationStatus}
                      </Badge>
                    </div>
                    <p className={styles.fieldHint}>
                      {isAm
                        ? 'ሳምንታዊ የስራ ሰዓትዎን ያስተካክሉ ወይም የመድረክ ማረጋገጫ ሰነዶችዎን ይመልከቱ።'
                        : 'Configure your weekly operating hours or review your platform verification documents.'}
                    </p>
                    <Link
                      to="/provider/availability"
                      className={getButtonClassName({ variant: 'primary', size: 'sm' })}
                    >
                      {isAm ? 'የስራ ሰዓትን ያስተዳድሩ' : 'Manage Availability'}
                    </Link>
                    <Link
                      to="/provider/onboarding/verification"
                      className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
                    >
                      {isAm ? 'ማረጋገጫን ያስተዳድሩ' : 'Manage Verification'}
                    </Link>
                  </div>
                </Card>
              </aside>

              <div>
                <Card padding="lg">
                  <div className={styles.formStack}>
                    {saveError ? <ProblemAlert error={saveError} /> : null}
                    {saveNotice ? (
                      <div className={styles.successBanner} role="status">
                        <span>{saveNotice}</span>
                      </div>
                    ) : null}

                    {/* Tab 1: Personal & Contact Info */}
                    {activeTab === 'personal' ? (
                      <form
                        onSubmit={(e) => void handleSavePersonal(e)}
                        className={styles.formStack}
                        noValidate
                      >
                        <div>
                          <h2 className={styles.sectionHeading}>
                            {isAm ? 'የግል እና የመገናኛ መረጃ' : 'Personal & Contact Info'}
                          </h2>
                          <p className={styles.sectionSubtext}>
                            {isAm
                              ? 'ኢሜይል እና ስልክ ቁጥር በይፋ ለደንበኞች አይታዩም።'
                              : 'Manage your private account contact channels and Addis Ababa operating district.'}
                          </p>
                        </div>

                        <div className={styles.formGrid2}>
                          <Input
                            label={isAm ? 'ሙሉ ስም' : 'Full Name'}
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            error={validationErrors.fullName}
                            required
                          />

                          <div className={styles.fieldGroup}>
                            <div className={styles.fieldLabelRow}>
                              <span className={styles.fieldLabel}>
                                {isAm ? 'ኢሜይል አድራሻ' : 'Email Address'}
                              </span>
                              <Badge tone={profile?.emailVerified ? 'success' : 'neutral'}>
                                {profile?.emailVerified
                                  ? isAm
                                    ? 'ተረጋግጧል'
                                    : 'Verified'
                                  : isAm
                                    ? 'አልተረጋገጠም'
                                    : 'Unverified'}
                              </Badge>
                            </div>
                            <div className={styles.srHiddenLabel}>
                              <Input
                                label={isAm ? 'ኢሜይል አድራሻ' : 'Email Address'}
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                error={validationErrors.email}
                              />
                            </div>
                            {emailChanged ? (
                              <p className={styles.fieldWarning} role="note">
                                {isAm
                                  ? 'ኢሜይል መቀየር የኢሜይል ማረጋገጫን ዳግም ያስጀምራል።'
                                  : 'Changing your email clears email verification until you re-verify.'}
                              </p>
                            ) : null}
                          </div>

                          <div className={styles.fieldGroup}>
                            <div className={styles.fieldLabelRow}>
                              <span className={styles.fieldLabel}>
                                {isAm ? 'ስልክ ቁጥር' : 'Phone Number'}
                              </span>
                              <Badge tone={profile?.phoneVerified ? 'success' : 'neutral'}>
                                {profile?.phoneVerified
                                  ? isAm
                                    ? 'ስልክ ተረጋግጧል'
                                    : 'Phone Verified'
                                  : isAm
                                    ? 'አልተረጋገጠም'
                                    : 'Unverified'}
                              </Badge>
                            </div>
                            <div className={styles.srHiddenLabel}>
                              <Input
                                label={isAm ? 'ስልክ ቁጥር' : 'Phone Number'}
                                type="tel"
                                placeholder="+251911234567"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                error={validationErrors.phone}
                              />
                            </div>
                            {phoneChanged ? (
                              <p className={styles.fieldWarning} role="note">
                                {isAm
                                  ? 'ስልክ ቁጥር መቀየር የስልክ ማረጋገጫን ዳግም ያስጀምራል እና አዲስ OTP ያስፈልጋል።'
                                  : 'Changing your phone clears phone verification and requires a new OTP verification.'}
                              </p>
                            ) : null}
                          </div>

                          <div className={styles.fieldGroup}>
                            <label htmlFor={areaSelectId} className={styles.fieldLabel}>
                              {isAm ? 'ዋና የስራ ክፍለ ከተማ' : 'Primary Operating Sub-City'}
                            </label>
                            <select
                              id={areaSelectId}
                              className={styles.selectControl}
                              value={primaryArea}
                              onChange={(e) => setPrimaryArea(e.target.value)}
                            >
                              <option value="">
                                {isAm ? 'ክፍለ ከተማ ይምረጡ' : 'Select Addis Ababa district'}
                              </option>
                              {retainedLegacyArea &&
                              !districts.some((d) => d.name === retainedLegacyArea) ? (
                                <option value={retainedLegacyArea}>
                                  {retainedLegacyArea} (Legacy)
                                </option>
                              ) : null}
                              {districts.map((d) => (
                                <option key={d.id} value={d.name}>
                                  {d.name} ({d.city})
                                </option>
                              ))}
                            </select>
                            {validationErrors.serviceArea ? (
                              <span className={styles.fieldError} role="alert">
                                {validationErrors.serviceArea}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* Inline Phone OTP Verification */}
                        <div className={styles.termsPanel}>
                          <div className={styles.cardTopRow}>
                            <div>
                              <h3 className={styles.cardTitle}>
                                {isAm ? 'የስልክ OTP ማረጋገጫ' : 'Phone OTP Verification'}
                              </h3>
                              <p className={styles.fieldHint}>
                                {isAm
                                  ? 'ስልክ ቁጥርዎን ካስቀመጡ በኋላ ባለ 6 አሃዝ የማረጋገጫ ኮድ ይላኩ።'
                                  : 'Save your E.164 phone number above, then request a 6-digit SMS code.'}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="secondary"
                              isLoading={isRequestingOtp}
                              disabled={cooldownSeconds > 0}
                              onClick={() => void handleRequestOtp()}
                            >
                              {cooldownSeconds > 0
                                ? `${isAm ? 'እንደገና ላክ' : 'Resend in'} (${cooldownSeconds}s)`
                                : isAm
                                  ? 'የማረጋገጫ ኮድ ላክ'
                                  : 'Send Verification Code'}
                            </Button>
                          </div>

                          {otpError ? <ProblemAlert error={otpError} /> : null}
                          {otpNotice ? (
                            <p className={styles.fieldHint} role="status">
                              {otpNotice}
                            </p>
                          ) : null}

                          {otpChallenge ? (
                            <div className={styles.skillsRow}>
                              <Input
                                label={isAm ? 'ባለ 6 አሃዝ ኮድ' : '6-Digit Code'}
                                placeholder="123456"
                                value={otpCode}
                                onChange={(e) => setOtpCode(e.target.value)}
                                maxLength={6}
                              />
                              <Button
                                size="md"
                                variant="primary"
                                isLoading={isVerifyingOtp}
                                onClick={() => void handleVerifyOtp()}
                              >
                                {isAm ? 'ስልክ አረጋግጥ' : 'Verify Phone'}
                              </Button>
                            </div>
                          ) : null}
                        </div>

                        <div className={styles.cardActions}>
                          <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
                            {isAm ? 'የግል መረጃን አስቀምጥ' : 'Save Personal Info'}
                          </Button>
                        </div>
                      </form>
                    ) : null}

                    {/* Tab 2: Professional Profile */}
                    {activeTab === 'professional' ? (
                      <form
                        onSubmit={(e) => void handleSaveProfessional(e)}
                        className={styles.formStack}
                        noValidate
                      >
                        <div>
                          <h2 className={styles.sectionHeading}>
                            {isAm ? 'የሙያ መገለጫ' : 'Professional Profile'}
                          </h2>
                          <p className={styles.sectionSubtext}>
                            {isAm
                              ? 'የስራ ልምድዎን፣ ክህሎቶችዎን እና የዋጋ ማጠቃለያዎን ለደንበኞች ያጋሩ።'
                              : 'Share your trade background, skills, and non-binding starting rate estimates.'}
                          </p>
                        </div>

                        <Input
                          label={isAm ? 'የስራ ልምድ (ዓመታት)' : 'Years of Experience'}
                          type="number"
                          min={0}
                          max={80}
                          value={experienceYearsRaw}
                          onChange={(e) => setExperienceYearsRaw(e.target.value)}
                          error={validationErrors.experienceYears}
                        />

                        <div className={styles.fieldGroup}>
                          <div className={styles.fieldLabelRow}>
                            <label htmlFor={descId} className={styles.fieldLabel}>
                              {isAm ? 'የባለሙያ መግለጫ' : 'Professional Description'}
                            </label>
                            <span className={`${styles.fieldHint} lenny-tabular-nums`}>
                              {professionalDescription.trim().length}/4000
                            </span>
                          </div>
                          <textarea
                            id={descId}
                            className={styles.textareaControl}
                            value={professionalDescription}
                            onChange={(e) => setProfessionalDescription(e.target.value)}
                            maxLength={4000}
                            required
                          />
                          {validationErrors.professionalDescription ? (
                            <span className={styles.fieldError} role="alert">
                              {validationErrors.professionalDescription}
                            </span>
                          ) : null}
                        </div>

                        <div className={styles.fieldGroup}>
                          <label htmlFor={pricingId} className={styles.fieldLabel}>
                            {isAm ? 'የዋጋ ማጠቃለያ' : 'Pricing Summary'}
                          </label>
                          <textarea
                            id={pricingId}
                            className={styles.textareaControl}
                            value={pricingSummary}
                            onChange={(e) => setPricingSummary(e.target.value)}
                            maxLength={1000}
                            required
                          />
                          <span className={styles.fieldHint}>
                            {isAm
                              ? 'ግምታዊ ዋጋ ብቻ ነው፤ የመጨረሻ ዋጋ የሚወሰነው በቀረበ ሀሳብ ነው።'
                              : 'Non-binding starting estimate; final pricing is set per formal proposal.'}
                          </span>
                          {validationErrors.pricingSummary ? (
                            <span className={styles.fieldError} role="alert">
                              {validationErrors.pricingSummary}
                            </span>
                          ) : null}
                        </div>

                        <div className={styles.fieldGroup}>
                          <label htmlFor={portfolioId} className={styles.fieldLabel}>
                            {isAm ? 'የስራ ማሳያ ማጠቃለያ' : 'Portfolio Summary'}
                          </label>
                          <textarea
                            id={portfolioId}
                            className={styles.textareaControl}
                            value={portfolioSummary}
                            onChange={(e) => setPortfolioSummary(e.target.value)}
                            maxLength={4000}
                          />
                          {validationErrors.portfolioSummary ? (
                            <span className={styles.fieldError} role="alert">
                              {validationErrors.portfolioSummary}
                            </span>
                          ) : null}
                        </div>

                        <div className={styles.fieldGroup}>
                          <div className={styles.skillsRow}>
                            <Input
                              label={isAm ? 'ክህሎት ጨምር' : 'Add Skill'}
                              placeholder={isAm ? 'ምሳሌ: PPR ቧንቧ' : 'e.g. PPR Welding'}
                              value={skillDraft}
                              onChange={(e) => setSkillDraft(e.target.value)}
                              onKeyDown={handleSkillKeyDown}
                            />
                            <Button
                              size="md"
                              variant="secondary"
                              onClick={handleAddSkill}
                              disabled={skills.length >= 30}
                            >
                              {isAm ? 'ክህሎት ጨምር' : 'Add Skill'}
                            </Button>
                          </div>

                          <div className={styles.skillChips}>
                            {skills.map((skill) => (
                              <span key={skill} className={styles.skillChip}>
                                <span>{skill}</span>
                                <button
                                  type="button"
                                  className={styles.skillRemoveBtn}
                                  aria-label={`Remove ${skill}`}
                                  onClick={() =>
                                    setSkills((prev) => prev.filter((item) => item !== skill))
                                  }
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className={styles.cardActions}>
                          <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
                            {isAm ? 'የሙያ መገለጫን አስቀምጥ' : 'Save Professional Profile'}
                          </Button>
                        </div>
                      </form>
                    ) : null}

                    {/* Tab 3: Service Categories */}
                    {activeTab === 'categories' ? (
                      <form
                        onSubmit={(e) => void handleSaveCategories(e)}
                        className={styles.formStack}
                        noValidate
                      >
                        <div>
                          <h2 className={styles.sectionHeading}>
                            {isAm ? 'የአገልግሎት ዘርፎች' : 'Service Categories'}
                          </h2>
                          <p className={styles.sectionSubtext}>
                            {isAm
                              ? 'ከ1 እስከ 20 ንቁ የአገልግሎት ዘርፎችን እና ንዑስ ዘርፎችን ይምረጡ።'
                              : 'Choose 1 to 20 active categories and subcategories matching your skills.'}
                          </p>
                        </div>

                        {validationErrors.categories ? (
                          <p className={styles.fieldError} role="alert">
                            {validationErrors.categories}
                          </p>
                        ) : null}

                        <div className={styles.formStack}>
                          {categories.map((root) => (
                            <div key={root.id} className={styles.categoryGroup}>
                              <label className={styles.categoryCheckboxLabel}>
                                <input
                                  type="checkbox"
                                  checked={selectedCategoryIds.includes(root.id)}
                                  onChange={() => toggleCategory(root.id)}
                                />
                                <span>{getLocalizedCategoryName(root, language)}</span>
                              </label>

                              {root.subcategories.length > 0 ? (
                                <div className={styles.subcategoryGrid}>
                                  {root.subcategories
                                    .filter((sub) => sub.active)
                                    .map((sub) => (
                                      <label key={sub.id} className={styles.categoryCheckboxLabel}>
                                        <input
                                          type="checkbox"
                                          checked={selectedCategoryIds.includes(sub.id)}
                                          onChange={() => toggleCategory(sub.id)}
                                        />
                                        <span>{getLocalizedCategoryName(sub, language)}</span>
                                      </label>
                                    ))}
                                </div>
                              ) : null}
                            </div>
                          ))}
                        </div>

                        <div className={styles.cardActions}>
                          <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
                            {isAm ? 'የአገልግሎት ዘርፎችን አስቀምጥ' : 'Save Service Categories'}
                          </Button>
                        </div>
                      </form>
                    ) : null}

                    {/* Tab 4: Profile Photo */}
                    {activeTab === 'photo' ? (
                      <div className={styles.formStack}>
                        <div>
                          <h2 className={styles.sectionHeading}>
                            {isAm ? 'የመገለጫ ፎቶ' : 'Profile Photo'}
                          </h2>
                          <p className={styles.sectionSubtext}>
                            {isAm
                              ? 'JPEG ወይም PNG እስከ 10 MiB ይፈቀዳል።'
                              : 'JPEG or PNG up to 10 MiB, streamed securely through authenticated storage.'}
                          </p>
                        </div>

                        {photoError ? <ProblemAlert error={photoError} /> : null}
                        {photoNotice ? (
                          <div className={styles.successBanner} role="status">
                            <span>{photoNotice}</span>
                          </div>
                        ) : null}

                        <div className={styles.profileIdentityRow}>
                          <div className={styles.avatarCircle}>
                            {protectedPhoto.objectUrl ? (
                              <img
                                src={protectedPhoto.objectUrl}
                                alt={isAm ? 'የባለሙያ መገለጫ ፎቶ' : 'Provider profile photo'}
                                className={styles.avatarImg}
                              />
                            ) : (
                              <span className={styles.avatarFallback} aria-hidden="true">
                                {displayName.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>

                          <div className={styles.cardActions}>
                            <div className={styles.fileInputWrap}>
                              <input
                                id={photoInputId}
                                type="file"
                                accept="image/jpeg,image/png"
                                className="lenny-sr-only"
                                disabled={isUploadingPhoto}
                                onChange={(e) => void handlePhotoChange(e)}
                              />
                              <label
                                htmlFor={photoInputId}
                                className={getButtonClassName({ variant: 'primary', size: 'md' })}
                              >
                                {isUploadingPhoto
                                  ? isAm
                                    ? 'በመስቀል ላይ...'
                                    : 'Uploading...'
                                  : isAm
                                    ? 'የመገለጫ ፎቶ ስቀል'
                                    : 'Upload Profile Photo'}
                              </label>
                            </div>

                            {profile?.profilePhotoUrl ? (
                              <Button
                                size="md"
                                variant="secondary"
                                isLoading={isDeletingPhoto}
                                onClick={() => void handleDeletePhoto()}
                              >
                                {isAm ? 'ፎቶ አስወግድ' : 'Remove Photo'}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

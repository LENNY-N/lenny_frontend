import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProtectedMediaUrl } from '@/api/mediaLoader';
import type {
  CustomerOnboardingStatusResponse,
  CustomerProfileResponse,
  DistrictResponse,
  PhoneOtpRequestedResponse,
  PreferredLanguage,
  VerificationResponse,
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
import {
  createCustomerOnboardingService,
  type VerificationEvidenceUploadItem,
} from './customerOnboardingService';
import styles from './CustomerOnboardingPage.module.css';

export type CustomerOnboardingStep = 'profile' | 'verification';

export interface CustomerOnboardingPageProps {
  step: CustomerOnboardingStep;
}

const E164_PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;
const SIX_DIGIT_OTP_REGEX = /^[0-9]{6}$/;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

interface ProfileFieldErrors {
  fullName?: string;
  phone?: string;
  serviceAreaId?: string;
}

function getEmailPrefix(email: string | undefined): string {
  if (!email) return 'Customer';
  return email.split('@')[0] || email;
}

function deriveDefaultIdentifier(filename: string, index: number): string {
  const stem = filename
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return stem || `document-${index + 1}`;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimestamp(iso: string | null | undefined, isAm: boolean): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isAm ? 'am-ET' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Customer Profile & Verification Setup (`/customer/onboarding/profile` & `/customer/onboarding/verification`)
 * matching Figma `2130:7586` (`Page 19: Customer Profile Setup — LENNY Web`) and strict OpenAPI contracts.
 */
export function CustomerOnboardingPage({ step }: CustomerOnboardingPageProps) {
  const { language, setLanguage } = useLanguage();
  const { session, sessionStore, httpClient } = useAuthSession();
  const { setParticipantDisplayName } = useParticipantShell();
  const navigate = useNavigate();

  const service = useMemo(() => createCustomerOnboardingService(httpClient), [httpClient]);
  const getAccessToken = useCallback(
    () => sessionStore.getSnapshot().accessToken,
    [sessionStore],
  );
  const isAm = language === 'AM';

  // Shared onboarding & load state
  const [onboarding, setOnboarding] = useState<CustomerOnboardingStatusResponse | null>(null);
  const [profile, setProfile] = useState<CustomerProfileResponse | null>(null);
  const [districts, setDistricts] = useState<DistrictResponse[]>([]);
  const [verification, setVerification] = useState<VerificationResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>(language);
  const [serviceAreaId, setServiceAreaId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
  const [profileActionError, setProfileActionError] = useState<unknown>(null);
  const [profileSavedNotice, setProfileSavedNotice] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Photo state
  const [photoError, setPhotoError] = useState<unknown>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDeletingPhoto, setIsDeletingPhoto] = useState(false);

  // Phone OTP state
  const [otpChallenge, setOtpChallenge] = useState<PhoneOtpRequestedResponse | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<unknown>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  // Verification submission state
  const [selectedDocs, setSelectedDocs] = useState<VerificationEvidenceUploadItem[]>([]);
  const [verificationError, setVerificationError] = useState<unknown>(null);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);
  const [isSubmittingVerification, setIsSubmittingVerification] = useState(false);

  const photoInputId = useId();
  const docsInputId = useId();
  const districtSelectId = useId();
  const languageSelectId = useId();

  const protectedPhoto = useProtectedMediaUrl(profile?.profilePhotoUrl, getAccessToken);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        if (step === 'profile') {
          const [onboardingRes, districtsRes, profileRes] = await Promise.all([
            service.getOnboardingStatus(signal),
            service.getDistricts(signal),
            service.getProfile(signal),
          ]);
          if (signal?.aborted) return;

          setOnboarding(onboardingRes);
          setDistricts(districtsRes);
          setProfile(profileRes);

          if (profileRes) {
            setFullName(profileRes.fullName);
            setPhone(profileRes.phone ?? '');
            const normalizedLang: PreferredLanguage =
              profileRes.preferredLanguage.toUpperCase() === 'AM' ? 'AM' : 'EN';
            setPreferredLanguage(normalizedLang);
            setServiceAreaId(profileRes.serviceAreaId);
            setParticipantDisplayName(profileRes.fullName);
          } else {
            setFullName('');
            setPhone(session.user?.phone ?? '');
            setPreferredLanguage(language);
            setServiceAreaId('');
            setParticipantDisplayName(getEmailPrefix(session.user?.email));
          }
        } else {
          const [onboardingRes, verificationRes] = await Promise.all([
            service.getOnboardingStatus(signal),
            service.getVerification(signal),
          ]);
          if (signal?.aborted) return;

          setOnboarding(onboardingRes);
          setVerification(verificationRes);
        }
        setIsLoading(false);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err);
        setIsLoading(false);
      }
    },
    [language, service, session.user?.email, session.user?.phone, setParticipantDisplayName, step],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  // Countdown tick for OTP resendAvailableAt
  useEffect(() => {
    if (!otpChallenge?.resendAvailableAt) {
      setCooldownSeconds(0);
      return;
    }

    const computeRemaining = () => {
      const targetMs = Date.parse(otpChallenge.resendAvailableAt);
      if (Number.isNaN(targetMs)) return 0;
      const diffMs = targetMs - Date.now();
      return diffMs > 0 ? Math.ceil(diffMs / 1000) : 0;
    };

    const initial = computeRemaining();
    setCooldownSeconds(initial);
    if (initial <= 0) return;

    const timer = window.setInterval(() => {
      const next = computeRemaining();
      setCooldownSeconds(next);
      if (next <= 0) {
        window.clearInterval(timer);
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [otpChallenge?.resendAvailableAt]);

  const accountEmail = profile?.email ?? session.user?.email ?? '';
  const emailVerified =
    onboarding?.contactVerification.emailVerified ??
    profile?.emailVerified ??
    session.user?.contactVerification.emailVerified ??
    false;
  const phoneVerified =
    onboarding?.contactVerification.phoneVerified ??
    profile?.phoneVerified ??
    session.user?.contactVerification.phoneVerified ??
    false;

  const isLegacyDistrictRetained =
    Boolean(profile?.serviceAreaId) &&
    !districts.some((district) => district.id === profile?.serviceAreaId);

  const validateProfileForm = (): boolean => {
    const errors: ProfileFieldErrors = {};
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 160) {
      errors.fullName = isAm
        ? 'ሙሉ ስም ከ2 እስከ 160 ቁምፊዎች መሆን አለበት።'
        : 'Full name must be between 2 and 160 characters.';
    }

    const trimmedPhone = phone.trim();
    if (trimmedPhone.length > 0 && !E164_PHONE_REGEX.test(trimmedPhone)) {
      errors.phone = isAm
        ? 'ስልክ ቁጥር በE.164 ቅርጸት መሆን አለበት (ለምሳሌ +251911234567)።'
        : 'Phone number must use E.164 format (e.g. +251911234567).';
    }

    if (!serviceAreaId) {
      errors.serviceAreaId = isAm
        ? 'እባክዎ የአዲስ አበባ ክፍለ ከተማ ይምረጡ።'
        : 'Please select your Addis Ababa district.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveProfile = async (
    event: FormEvent,
    continueToVerification = false,
  ) => {
    event.preventDefault();
    setProfileActionError(null);
    setProfileSavedNotice(null);
    if (!validateProfileForm()) return;

    setIsSavingProfile(true);
    try {
      const updated = await service.saveProfile({
        email: accountEmail,
        fullName: fullName.trim(),
        phone: phone.trim() ? phone.trim() : null,
        preferredLanguage,
        serviceAreaId,
      });
      const updatedOnboarding = await service.getOnboardingStatus();
      setProfile(updated);
      setOnboarding(updatedOnboarding);
      setParticipantDisplayName(updated.fullName);
      setLanguage(preferredLanguage);

      if (!updated.phoneVerified) {
        setOtpChallenge(null);
        setOtpCode('');
      }

      if (continueToVerification) {
        navigate('/customer/onboarding/verification');
        return;
      }

      setProfileSavedNotice(
        isAm
          ? 'መገለጫዎ በተሳካ ሁኔታ ተቀምጧል።'
          : 'Profile saved successfully.',
      );
    } catch (err) {
      setProfileActionError(err);
    } finally {
      setIsSavingProfile(false);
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
      setProfile((prev) => (prev ? { ...prev, profilePhotoUrl: res.profilePhotoUrl } : prev));
      setPhotoNotice(isAm ? 'የመገለጫ ፎቶ ተሰቅሏል።' : 'Profile photo updated.');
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
      setProfile((prev) => (prev ? { ...prev, profilePhotoUrl: null } : prev));
      setPhotoNotice(isAm ? 'የመገለጫ ፎቶ ተወግዷል።' : 'Profile photo removed.');
    } catch (err) {
      setPhotoError(err);
    } finally {
      setIsDeletingPhoto(false);
    }
  };

  const handleRequestOtp = async () => {
    const trimmedPhone = phone.trim();
    setOtpError(null);
    setOtpNotice(null);

    if (!E164_PHONE_REGEX.test(trimmedPhone)) {
      setFieldErrors((prev) => ({
        ...prev,
        phone: isAm
          ? 'ኮድ ከመላክዎ በፊት ትክክለኛ E.164 ስልክ ቁጥር ያስገቡ።'
          : 'Enter a valid E.164 phone number (e.g. +251911234567) before requesting a code.',
      }));
      return;
    }

    setIsRequestingOtp(true);
    try {
      const challenge = await service.requestPhoneOtp(trimmedPhone);
      setOtpChallenge(challenge);
      setOtpNotice(
        isAm
          ? 'የማረጋገጫ ኮድ ለመላክ ተመዝግቧል። የደረሰዎትን ባለ 6 አሃዝ ኮድ ያስገቡ (በ5 ደቂቃ ውስጥ ይጠቀሙ)።'
          : 'Verification code queued for delivery. Enter the 6-digit code within 5 minutes.',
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
        new Error(
          isAm ? 'እባክዎ ባለ 6 አሃዝ ቁጥር ያስገቡ።' : 'Please enter the exact 6-digit numeric code.',
        ),
      );
      return;
    }

    setIsVerifyingOtp(true);
    try {
      const result = await service.verifyPhoneOtp({
        challengeId: otpChallenge.challengeId,
        code: otpCode.trim(),
      });
      const updatedOnboarding = await service.getOnboardingStatus();
      setOnboarding(updatedOnboarding);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              phoneVerified: result.phoneVerified,
              emailVerified: result.emailVerified,
            }
          : prev,
      );
      setOtpChallenge(null);
      setOtpCode('');
      setOtpNotice(
        isAm ? 'ስልክ ቁጥርዎ በተሳካ ሁኔታ ተረጋግጧል።' : 'Phone number verified successfully.',
      );
    } catch (err) {
      setOtpError(err);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSelectVerificationDocs = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    setVerificationError(null);
    setVerificationNotice(null);

    setSelectedDocs((prev) => {
      const next = [...prev];
      files.forEach((file, idx) => {
        if (next.length >= 10) return;
        next.push({
          file,
          identifier: deriveDefaultIdentifier(file.name, next.length + idx),
          type: 'Identity evidence',
        });
      });
      return next;
    });
  };

  const handleUpdateDocField = (
    index: number,
    field: 'identifier' | 'type',
    value: string,
  ) => {
    setSelectedDocs((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    );
  };

  const handleRemoveDoc = (index: number) => {
    setSelectedDocs((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmitVerification = async (event: FormEvent) => {
    event.preventDefault();
    if (selectedDocs.length === 0) return;

    setVerificationError(null);
    setVerificationNotice(null);

    for (const item of selectedDocs) {
      if (item.identifier.trim().length === 0 || item.type.trim().length < 2) {
        setVerificationError(
          new Error(
            isAm
              ? 'ለእያንዳንዱ ሰነድ መለያ እና የሰነድ አይነት (ቢያንስ 2 ቁምፊ) ያስገቡ።'
              : 'Each document must include an identifier and a type (at least 2 characters).',
          ),
        );
        return;
      }
      if (item.file.size > MAX_UPLOAD_BYTES) {
        setVerificationError(
          new Error(
            isAm
              ? 'እያንዳንዱ ሰነድ ከ10 MiB መብለጥ የለበትም።'
              : `File "${item.file.name}" exceeds the 10 MiB limit.`,
          ),
        );
        return;
      }
    }

    setIsSubmittingVerification(true);
    try {
      const updated = await service.submitVerification(selectedDocs);
      const updatedOnboarding = await service.getOnboardingStatus();
      setVerification(updated);
      setOnboarding(updatedOnboarding);
      setSelectedDocs([]);
      setVerificationNotice(
        isAm
          ? 'የማረጋገጫ ሰነዶችዎ ለመድረክ ግምገማ ቀርበዋል።'
          : 'Verification documents submitted for platform review.',
      );
    } catch (err) {
      setVerificationError(err);
    } finally {
      setIsSubmittingVerification(false);
    }
  };

  const verificationStatus = verification?.status ?? onboarding?.verificationStatus ?? 'PENDING';
  const verificationSubmittedAt =
    verification?.submittedAt ?? onboarding?.verificationSubmittedAt ?? null;
  const isPendingLocked =
    verificationStatus === 'PENDING' && verificationSubmittedAt !== null;

  const setupComplete = onboarding?.setupComplete ?? false;
  const marketplaceEligible = onboarding?.marketplaceEligible ?? false;

  return (
    <div className={styles.page}>
      <div className={styles.ambientGlowLeft} aria-hidden="true" />
      <div className={styles.ambientGlowRight} aria-hidden="true" />

      <div className={`lenny-container ${styles.wrapper}`}>
        {/* Progression Card matching Figma Page 19 (2130:7586) */}
        <Card padding="lg" className={styles.progressionCard}>
          <div className={styles.headerTopRow}>
            <div>
              <h1 className={styles.pageTitle}>
                {step === 'profile'
                  ? isAm
                    ? 'እንኳን ወደ LENNY በደህና መጡ'
                    : 'Welcome to LENNY'
                  : isAm
                    ? 'የማንነት ማረጋገጫ'
                    : 'Identity Verification'}
              </h1>
              <p className={styles.pageSubtitle}>
                {step === 'profile'
                  ? isAm
                    ? 'በአዲስ አበባ ውስጥ ያሉ ባለሙያዎችን ለማግኘት መገለጫዎን እና የመገናኛ ዝርዝሮችዎን ያጠናቅቁ።'
                    : "Let's set up your profile so you can start finding skilled service professionals across Addis Ababa."
                  : isAm
                    ? 'ለገበያ ተሳትፎ የማረጋገጫ ሰነዶችን ያቅርቡ።'
                    : 'Submit supporting evidence for platform marketplace eligibility review.'}
              </p>
            </div>

            <div className={styles.headerStatusRow}>
              <Badge tone={setupComplete ? 'success' : 'warning'}>
                {setupComplete
                  ? isAm
                    ? 'መገለጫ ተጠናቋል'
                    : 'Profile Setup: Complete'
                  : isAm
                    ? 'መገለጫ በሂደት ላይ'
                    : 'Profile Setup: In Progress'}
              </Badge>
              <Badge
                tone={
                  marketplaceEligible
                    ? 'success'
                    : verificationStatus === 'REJECTED'
                      ? 'danger'
                      : 'info'
                }
              >
                {marketplaceEligible
                  ? isAm
                    ? 'የገበያ ብቁነት: ጸድቋል'
                    : 'Marketplace: Eligible'
                  : verificationStatus === 'REJECTED'
                    ? isAm
                      ? 'ማረጋገጫ: ተመልሷል'
                      : 'Marketplace: Rejected'
                    : isAm
                      ? 'ማረጋገጫ: በመጠባበቅ ላይ'
                      : 'Marketplace: Pending Review'}
              </Badge>
            </div>
          </div>

          <nav className={styles.progressStepper} aria-label="Customer onboarding steps">
            <Link
              to="/customer/onboarding/profile"
              className={`${styles.progressStepLink} ${
                step === 'profile' ? styles.progressStepCurrent : ''
              }`.trim()}
              aria-current={step === 'profile' ? 'step' : undefined}
            >
              <span
                className={`${styles.progressBar} ${
                  step === 'profile' || setupComplete
                    ? styles.progressBarFilled
                    : styles.progressBarActive
                }`.trim()}
              />
              <span className={styles.progressLabelRow}>
                <span className={styles.progressStepTitle}>
                  {isAm ? '1. መገለጫ እና መገናኛ' : '1. Profile & Contact'}
                </span>
                <span
                  className={
                    step === 'profile' || setupComplete
                      ? styles.progressStatusActive
                      : styles.progressStatusPending
                  }
                >
                  {setupComplete
                    ? isAm
                      ? 'ተጠናቋል'
                      : 'Complete'
                    : isAm
                      ? 'ንቁ'
                      : 'Active'}
                </span>
              </span>
            </Link>

            <Link
              to="/customer/onboarding/verification"
              className={`${styles.progressStepLink} ${
                step === 'verification' ? styles.progressStepCurrent : ''
              }`.trim()}
              aria-current={step === 'verification' ? 'step' : undefined}
            >
              <span
                className={`${styles.progressBar} ${
                  step === 'verification' || marketplaceEligible
                    ? styles.progressBarFilled
                    : ''
                }`.trim()}
              />
              <span className={styles.progressLabelRow}>
                <span className={styles.progressStepTitle}>
                  {isAm ? '2. የማንነት ግምገማ' : '2. Identity Review'}
                </span>
                <span
                  className={
                    step === 'verification' || marketplaceEligible
                      ? styles.progressStatusActive
                      : styles.progressStatusPending
                  }
                >
                  {marketplaceEligible
                    ? isAm
                      ? 'ጸድቋል'
                      : 'Approved'
                    : step === 'verification'
                      ? isAm
                        ? 'ንቁ'
                        : 'Active'
                      : isAm
                        ? 'በመጠባበቅ ላይ'
                        : 'Pending'}
                </span>
              </span>
            </Link>
          </nav>
        </Card>

        {isLoading ? (
          <Card padding="lg">
            <div
              className={styles.skeletonStack}
              role="status"
              aria-label="Loading onboarding details"
            >
              <Skeleton width="45%" height="28px" radius="sm" />
              <Skeleton width="100%" height="96px" radius="lg" />
              <div className={styles.skeletonGrid}>
                <Skeleton width="100%" height="52px" radius="md" />
                <Skeleton width="100%" height="52px" radius="md" />
                <Skeleton width="100%" height="52px" radius="md" />
                <Skeleton width="100%" height="52px" radius="md" />
              </div>
            </div>
          </Card>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={
              isAm ? 'የዝግጅት መረጃን መጫን አልተቻለም' : 'Unable to load onboarding details'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadData()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : step === 'profile' ? (
          <Card padding="lg" className={styles.setupCard}>
            {/* Profile Photo Soft Banner Box (Figma Page 19) */}
            <div className={styles.photoBanner}>
              <div className={styles.photoBannerLeft}>
                <div className={styles.avatarWrap}>
                  <div className={styles.avatarCircle}>
                    {protectedPhoto.objectUrl ? (
                      <img
                        src={protectedPhoto.objectUrl}
                        alt={isAm ? 'የደንበኛ መገለጫ ፎቶ' : 'Customer profile photo'}
                        className={styles.avatarPreviewImg}
                      />
                    ) : (
                      <span className={styles.avatarFallback} aria-hidden="true">
                        {(
                          fullName.trim().slice(0, 2) || getEmailPrefix(accountEmail).slice(0, 2)
                        ).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <span className={styles.cameraBadge} aria-hidden="true">
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                      <path
                        d="M2.5 5.2C2.5 4.54 3.04 4 3.7 4H5.1L6 2.8H10L10.9 4H12.3C12.96 4 13.5 4.54 13.5 5.2V11.8C13.5 12.46 12.96 13 12.3 13H3.7C3.04 13 2.5 12.46 2.5 11.8V5.2Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                      />
                      <circle cx="8" cy="8.4" r="2.2" stroke="currentColor" strokeWidth="1.4" />
                    </svg>
                  </span>
                </div>

                <div className={styles.photoInfo}>
                  <div className={styles.photoTitleRow}>
                    <h2 className={styles.photoTitle}>
                      {isAm ? 'የመገለጫ ፎቶ' : 'Profile Photo'}
                    </h2>
                    <span className={styles.optionalTag}>{isAm ? 'አማራጭ' : 'Optional'}</span>
                  </div>
                  <p className={styles.sectionHint}>
                    {profile
                      ? isAm
                        ? 'JPEG ወይም PNG (ከፍተኛው 10 MiB)። ፎቶዎች በጥበቃ ይተላለፋሉ።'
                        : 'JPEG or PNG up to 10 MiB. Protected media streams securely with your session token.'
                      : isAm
                        ? 'ፎቶ ከመስቀልዎ በፊት መገለጫዎን ከታች ያስቀምጡ።'
                        : 'Save your profile details below first to enable protected profile photo upload.'}
                  </p>

                  <div className={styles.photoActions}>
                    <div className={styles.fileInputWrap}>
                      <input
                        id={photoInputId}
                        type="file"
                        accept="image/jpeg,image/png"
                        className="lenny-sr-only"
                        disabled={!profile || isUploadingPhoto}
                        onChange={(e) => void handlePhotoChange(e)}
                      />
                      <label
                        htmlFor={photoInputId}
                        className={getButtonClassName({
                          variant: 'secondary',
                          size: 'sm',
                          className:
                            !profile || isUploadingPhoto ? styles.disabledLabel : undefined,
                        })}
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
              </div>

              <div className={styles.photoStatusPillBox}>
                <div className={styles.statusItemLine}>
                  <span
                    className={`${styles.statusDot} ${
                      emailVerified || phoneVerified ? styles.statusDotReady : styles.statusDotMuted
                    }`.trim()}
                    aria-hidden="true"
                  />
                  <span>
                    {emailVerified || phoneVerified
                      ? isAm
                        ? 'መገናኛ ተረጋግጧል'
                        : 'Contact Verified'
                      : isAm
                        ? 'መገናኛ አልተረጋገጠም'
                        : 'Contact Unverified'}
                  </span>
                </div>
                <div className={styles.statusItemLine}>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M8 1.5L13 3.6V7.5C13 10.9 10.8 13.7 8 14.5C5.2 13.7 3 10.9 3 7.5V3.6L8 1.5Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                  </svg>
                  <span>
                    {marketplaceEligible
                      ? isAm
                        ? 'ለገበያ ብቁ'
                        : 'Marketplace Eligible'
                      : isAm
                        ? 'ግምገማ በመጠባበቅ ላይ'
                        : 'Review Status: ' + verificationStatus}
                  </span>
                </div>
              </div>
            </div>

            {photoError ? <ProblemAlert error={photoError} /> : null}
            {photoNotice ? (
              <p className={styles.successNote} role="status">
                {photoNotice}
              </p>
            ) : null}

            {/* Profile Details Form */}
            <form
              onSubmit={(e) => void handleSaveProfile(e, false)}
              className={styles.form}
              noValidate
            >
              <div className={styles.formHeaderRow}>
                <h2 className={styles.sectionTitle}>
                  {isAm ? 'የግል እና የአድራሻ መረጃ' : 'Personal & Location Details'}
                </h2>
                <span className={styles.requiredNote}>
                  {isAm ? '* አስፈላጊ መረጃ' : '* Required fields'}
                </span>
              </div>

              {profileActionError ? <ProblemAlert error={profileActionError} /> : null}
              {profileSavedNotice ? (
                <div className={styles.successBanner} role="status">
                  <span>{profileSavedNotice}</span>
                  <Link
                    to="/customer/onboarding/verification"
                    className={styles.inlineStepLink}
                  >
                    {isAm ? 'ወደ ማረጋገጫ ቀጥል →' : 'Continue to Identity Review →'}
                  </Link>
                </div>
              ) : null}

              <div className={styles.formGrid}>
                <Input
                  label={isAm ? 'ሙሉ ስም *' : 'Full Name *'}
                  placeholder={isAm ? 'ምሳሌ፡ ሳራ ታደሰ' : 'e.g. Sara Tadesse'}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.fullName) {
                      setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                    }
                  }}
                  minLength={2}
                  maxLength={160}
                  required
                  error={fieldErrors.fullName}
                />

                <div className={styles.phoneColumn}>
                  <div className={styles.labelBadgeRow}>
                    <span className={styles.staticFieldLabel}>
                      {isAm ? 'የስልክ ቁጥር (አማራጭ)' : 'Phone Number (Optional)'}
                    </span>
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
                  <Input
                    label={isAm ? 'ስልክ ቁጥር' : 'Phone Number'}
                    type="tel"
                    placeholder="+251911234567"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (fieldErrors.phone) {
                        setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                      }
                    }}
                    error={fieldErrors.phone}
                    hint={
                      isAm
                        ? 'E.164 (+251...)። አዲስ ወይም የተቀየረ ቁጥር ማስቀመጥ የስልክ ማረጋገጫን ዳግም ያስጀምራል።'
                        : 'E.164 format (+251...). Saving a new or changed number resets phone verification.'
                    }
                  />
                </div>

                <div className={styles.readOnlyFieldWrap}>
                  <div className={styles.labelBadgeRow}>
                    <span className={styles.staticFieldLabel}>
                      {isAm ? 'የኢሜይል አድራሻ' : 'Email Address'}
                    </span>
                    <Badge tone={emailVerified ? 'success' : 'warning'}>
                      {emailVerified
                        ? isAm
                          ? 'ኢሜይል ተረጋግጧል'
                          : 'Email Verified'
                        : isAm
                          ? 'ኢሜይል አልተረጋገጠም'
                          : 'Email Unverified'}
                    </Badge>
                  </div>
                  <Input
                    label={isAm ? 'የኢሜይል አድራሻ' : 'Email Address'}
                    aria-label={isAm ? 'የኢሜይል አድራሻ' : 'Email Address'}
                    value={accountEmail}
                    readOnly
                    className={styles.readOnlyInput}
                    hint={
                      isAm
                        ? 'ኢሜይል ከመለያዎ ጋር የተሳሰረ ስለሆነ እዚህ አይቀየርም።'
                        : 'Verified against your account identity and cannot be changed here.'
                    }
                  />
                </div>

                <div className={styles.selectField}>
                  <label htmlFor={languageSelectId} className={styles.selectLabel}>
                    {isAm ? 'ተመራጭ ቋንቋ *' : 'Preferred Language *'}
                  </label>
                  <select
                    id={languageSelectId}
                    className={styles.select}
                    value={preferredLanguage}
                    onChange={(e) =>
                      setPreferredLanguage(e.target.value === 'AM' ? 'AM' : 'EN')
                    }
                    required
                  >
                    <option value="EN">English (EN)</option>
                    <option value="AM">አማርኛ (AM)</option>
                  </select>
                </div>

                <div className={`${styles.selectField} ${styles.fullSpanField}`}>
                  <label htmlFor={districtSelectId} className={styles.selectLabel}>
                    {isAm ? 'የአዲስ አበባ ክፍለ ከተማ *' : 'Addis Ababa District *'}
                  </label>
                  <select
                    id={districtSelectId}
                    className={`${styles.select} ${
                      fieldErrors.serviceAreaId ? styles.selectInvalid : ''
                    }`.trim()}
                    value={serviceAreaId}
                    onChange={(e) => {
                      setServiceAreaId(e.target.value);
                      if (fieldErrors.serviceAreaId) {
                        setFieldErrors((prev) => ({ ...prev, serviceAreaId: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.serviceAreaId) || undefined}
                    required
                  >
                    <option value="">
                      {isAm ? '-- ክፍለ ከተማ ይምረጡ --' : '-- Select Addis Ababa district --'}
                    </option>
                    {isLegacyDistrictRetained && profile ? (
                      <option value={profile.serviceAreaId}>
                        {profile.serviceAreaName || profile.serviceAreaId} (Saved legacy area)
                      </option>
                    ) : null}
                    {districts.map((district) => (
                      <option key={district.id} value={district.id}>
                        {district.name} ({district.city})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.serviceAreaId ? (
                    <p className={styles.fieldError} role="alert">
                      {fieldErrors.serviceAreaId}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Privacy First Callout Strip matching Figma Page 19 */}
              <div className={styles.privacyNoticeBox}>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  className={styles.privacyLockIcon}
                >
                  <rect
                    x="3"
                    y="7"
                    width="10"
                    height="7"
                    rx="1.5"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                  <path
                    d="M5.5 7V5C5.5 3.62 6.62 2.5 8 2.5C9.38 2.5 10.5 3.62 10.5 5V7"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                </svg>
                <p className={styles.privacyNoticeText}>
                  {isAm
                    ? 'ግላዊነት ቅድሚያ ይሰጠዋል፡ ትክክለኛ የመኖሪያ አድራሻዎ በይፋ አይታይም፤ ለተመረጠው ባለሙያ የሚጋራው ቀጠሮ ከተረጋገጠ በኋላ ብቻ ነው።'
                    : 'Privacy First: Your exact residential address is never shown publicly and is shared with your selected provider only after a booking is confirmed.'}
                </p>
              </div>

              {/* Inline Phone OTP Verification Drawer */}
              <div className={styles.otpDrawer}>
                <div className={styles.otpDrawerHeader}>
                  <div>
                    <h3 className={styles.otpTitle}>
                      {isAm ? 'የስልክ OTP ማረጋገጫ' : 'Phone OTP Verification'}
                    </h3>
                    <p className={styles.otpSubtitle}>
                      {isAm
                        ? 'በEthio Telecom ወይም Safaricom ET ቁጥርዎ ባለ 6 አሃዝ SMS ኮድ ይቀበሉ።'
                        : 'Verify ownership of your saved Ethiopian mobile number via a 6-digit SMS code.'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={
                      isRequestingOtp ||
                      cooldownSeconds > 0 ||
                      !E164_PHONE_REGEX.test(phone.trim())
                    }
                    isLoading={isRequestingOtp}
                    onClick={() => void handleRequestOtp()}
                  >
                    {cooldownSeconds > 0
                      ? isAm
                        ? `በ ${cooldownSeconds} ሰከንድ እንደገና ይላኩ`
                        : `Resend code in ${cooldownSeconds}s`
                      : otpChallenge
                        ? isAm
                          ? 'ኮድ እንደገና ላክ'
                          : 'Resend Code'
                        : isAm
                          ? 'ኮድ ላክ'
                          : 'Send Code'}
                  </Button>
                </div>

                {otpError ? (
                  <div className={styles.inlineAlertSpacing}>
                    <ProblemAlert error={otpError} />
                  </div>
                ) : null}

                {otpNotice ? (
                  <p className={styles.otpInfoNote} role="status">
                    {otpNotice}
                  </p>
                ) : null}

                {otpChallenge ? (
                  <div className={styles.otpVerifyRow}>
                    <Input
                      label={isAm ? 'ባለ 6 አሃዝ የማረጋገጫ ኮድ' : '6-Digit Verification Code'}
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="123456"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                      className={styles.otpInput}
                    />
                    <Button
                      size="md"
                      variant="primary"
                      isLoading={isVerifyingOtp}
                      disabled={otpCode.trim().length !== 6}
                      onClick={(e) => void handleVerifyOtp(e)}
                    >
                      {isAm ? 'ኮድ አረጋግጥ' : 'Verify Code'}
                    </Button>
                  </div>
                ) : null}
              </div>

              <div className={styles.formActions}>
                <Link
                  to="/customer"
                  className={getButtonClassName({ variant: 'ghost', size: 'md' })}
                >
                  {isAm ? '← ወደ ዳሽቦርድ ተመለስ' : '← Back to Dashboard'}
                </Link>
                <div className={styles.primaryActionsGroup}>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="md"
                    isLoading={isSavingProfile}
                  >
                    {isAm ? 'መገለጫ አስቀምጥ' : 'Save Profile'}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    isLoading={isSavingProfile}
                    onClick={(e) => void handleSaveProfile(e, true)}
                  >
                    {isAm ? 'አስቀምጥ እና ቀጥል →' : 'Continue →'}
                  </Button>
                </div>
              </div>
            </form>
          </Card>
        ) : (
          /* Step 2: Verification Submission Card (/customer/onboarding/verification) */
          <div className={styles.stepStack}>
            <Card padding="lg">
              <div className={styles.verificationHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>
                    {isAm ? 'የገበያ ማረጋገጫ ሁኔታ' : 'Verification Status'}
                  </h2>
                  <p className={styles.sectionHint}>
                    {verificationSubmittedAt
                      ? isAm
                        ? `የቀረበበት ቀን: ${formatTimestamp(verificationSubmittedAt, isAm)}`
                        : `Last submitted: ${formatTimestamp(verificationSubmittedAt, isAm)}`
                      : isAm
                        ? 'እስካሁን የማረጋገጫ ሰነድ አልቀረበም።'
                        : 'No verification documents submitted yet.'}
                  </p>
                </div>

                <Badge
                  tone={
                    verificationStatus === 'APPROVED'
                      ? 'success'
                      : verificationStatus === 'REJECTED'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  {verificationStatus}
                </Badge>
              </div>

              {isPendingLocked ? (
                <div className={styles.pendingLockNotice} role="status">
                  <p className={styles.noticeTitle}>
                    {isAm
                      ? 'በመድረክ ግምገማ ላይ (Pending Platform Review)'
                      : 'Pending Platform Review'}
                  </p>
                  <p className={styles.noticeBody}>
                    {isAm
                      ? 'የማረጋገጫ ሰነዶችዎ ቀርበዋል። አስተዳዳሪ ግምገማ እስኪያጠናቅቅ ድረስ ዳግም መላክ አይቻልም።'
                      : 'Your verification documents are in the review queue. Resubmission is locked while an administrator reviews your current submission.'}
                  </p>
                </div>
              ) : null}

              {verificationStatus === 'REJECTED' && verification?.decisionReason ? (
                <div className={styles.rejectedNotice} role="alert">
                  <p className={styles.noticeTitle}>
                    {isAm ? 'የማረጋገጫ ጥያቄ ተመልሷል' : 'Verification Submission Rejected'}
                  </p>
                  <p className={styles.noticeBody}>{verification.decisionReason}</p>
                </div>
              ) : null}

              {verificationStatus === 'APPROVED' ? (
                <div className={styles.approvedNotice} role="status">
                  <p className={styles.noticeTitle}>
                    {isAm ? 'የገበያ ማረጋገጫ ጸድቋል' : 'Verification Approved'}
                  </p>
                  <p className={styles.noticeBody}>
                    {isAm
                      ? 'መለያዎ ለገበያ ተሳትፎ ብቁ ሆኗል።'
                      : 'Your account is marketplace-eligible to publish job postings and send direct invitations.'}
                  </p>
                </div>
              ) : null}

              <div className={styles.complianceBox}>
                <p className={styles.complianceText}>
                  {isAm
                    ? 'ማሳሰቢያ፡ ማረጋገጫ በመድረኩ የቀረቡ ሰነዶችን እና መረጃዎችን መገምገም ብቻ ያመለክታል፤ ውጫዊ ማጣሪያ ወይም የአገልግሎት ዋስትና አይደለም።'
                    : 'Disclosure: Verification reflects platform review of submitted documents and information only; it provides no external background screening or service guarantee.'}
                </p>
              </div>
            </Card>

            <Card padding="lg">
              <form
                onSubmit={(e) => void handleSubmitVerification(e)}
                className={styles.form}
              >
                <div className={styles.formHeaderRow}>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      {isAm ? 'የማረጋገጫ ሰነዶችን ይላኩ' : 'Upload Verification Documents'}
                    </h2>
                    <p className={styles.sectionHint}>
                      {isAm
                        ? 'PDF፣ JPEG ወይም PNG (ለእያንዳንዱ ፋይል ከፍተኛው 10 MiB)።'
                        : 'Accepted formats: PDF, JPEG, PNG (max 10 MiB per file, up to 10 files).'}
                    </p>
                  </div>
                </div>

                {verificationError ? <ProblemAlert error={verificationError} /> : null}
                {verificationNotice ? (
                  <p className={styles.successBanner} role="status">
                    {verificationNotice}
                  </p>
                ) : null}

                <div className={styles.uploadDropzone}>
                  <input
                    id={docsInputId}
                    type="file"
                    multiple
                    accept=".pdf,application/pdf,image/jpeg,image/png"
                    className="lenny-sr-only"
                    disabled={isPendingLocked || isSubmittingVerification}
                    onChange={handleSelectVerificationDocs}
                  />
                  <label
                    htmlFor={docsInputId}
                    className={getButtonClassName({
                      variant: 'secondary',
                      size: 'md',
                      className: isPendingLocked ? styles.disabledLabel : undefined,
                    })}
                  >
                    {isAm ? 'የማረጋገጫ ሰነዶችን ይምረጡ' : 'Select Verification Documents'}
                  </label>
                  <span className={styles.uploadDropzoneNote}>
                    {isAm
                      ? 'ብሔራዊ መታወቂያ፣ የቀበሌ መታወቂያ ወይም የአድራሻ ማረጋገጫ'
                      : 'Kebele ID, passport, or residential utility document'}
                  </span>
                </div>

                {selectedDocs.length > 0 ? (
                  <ul className={styles.docList}>
                    {selectedDocs.map((item, idx) => (
                      <li key={`${item.file.name}-${idx}`} className={styles.docItem}>
                        <div className={styles.docMetaHeader}>
                          <span className={styles.docFileName}>{item.file.name}</span>
                          <span className={styles.docFileSize}>
                            {formatFileSize(item.file.size)}
                          </span>
                        </div>
                        <div className={styles.docInputsGrid}>
                          <Input
                            label={isAm ? 'የሰነድ መለያ' : 'Document Identifier'}
                            value={item.identifier}
                            onChange={(e) =>
                              handleUpdateDocField(idx, 'identifier', e.target.value)
                            }
                            required
                          />
                          <Input
                            label={isAm ? 'የሰነድ አይነት' : 'Document Type'}
                            value={item.type}
                            onChange={(e) => handleUpdateDocField(idx, 'type', e.target.value)}
                            required
                          />
                        </div>
                        <div className={styles.docRemoveWrap}>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleRemoveDoc(idx)}
                          >
                            {isAm ? 'አስወግድ' : 'Remove'}
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title={isAm ? 'ምንም ሰነድ አልተመረጠም' : 'No new documents queued'}
                    description={
                      isAm
                        ? 'ሰነዶችን ከመረጡ በኋላ መለያ እና አይነት በማረጋገጥ ያቅርቡ።'
                        : 'Select PDF, JPEG, or PNG files above to pair metadata descriptors and submit.'
                    }
                  />
                )}

                {verification && verification.submissions.length > 0 ? (
                  <div className={styles.submittedHistory}>
                    <h3 className={styles.historyHeading}>
                      {isAm ? 'ቀደም ሲል የቀረቡ ሰነዶች' : 'Submitted Evidence History'}
                    </h3>
                    <ul className={styles.historyList}>
                      {verification.submissions.flatMap((sub) =>
                        sub.evidence.map((ev) => (
                          <li key={ev.id} className={styles.historyRow}>
                            <div>
                              <span className={styles.historyTitle}>{ev.identifier}</span>
                              <span className={styles.historySub}>
                                {ev.type} · {ev.originalFilename} ({formatFileSize(ev.sizeBytes)})
                              </span>
                            </div>
                            <Badge tone="neutral">{ev.contentType}</Badge>
                          </li>
                        )),
                      )}
                    </ul>
                  </div>
                ) : null}

                <div className={styles.formActions}>
                  <Link
                    to="/customer/onboarding/profile"
                    className={getButtonClassName({ variant: 'ghost', size: 'md' })}
                  >
                    {isAm ? '← ወደ መገለጫ ተመለስ' : '← Back to Profile'}
                  </Link>
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isSubmittingVerification}
                    disabled={isPendingLocked || selectedDocs.length === 0}
                  >
                    {isAm ? 'የማረጋገጫ ሰነዶችን ላክ' : 'Submit Verification Documents'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

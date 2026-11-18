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
import { Link, useNavigate } from 'react-router-dom';
import { useProtectedMediaUrl } from '@/api/mediaLoader';
import type {
  CategoryResponse,
  DistrictResponse,
  PhoneOtpRequestedResponse,
  ProviderOnboardingStatusResponse,
  ProviderProfileResponse,
} from '@/api/types';
import { useLanguage } from '@/app/Providers';
import { useParticipantShell } from '@/app/shells/ParticipantShell';
import {
  Badge,
  Button,
  Card,
  getButtonClassName,
  Input,
  ProblemAlert,
  Skeleton,
} from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { getLocalizedCategoryName } from '@/features/marketplace/utils';
import { ProviderOnboardingStepper } from './components/ProviderOnboardingStepper';
import { createProviderOnboardingService } from './providerOnboardingService';
import { composeServiceArea, parseServiceArea } from './providerOnboardingUtils';
import styles from './ProviderOnboarding.module.css';

const E164_PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SIX_DIGIT_OTP_REGEX = /^[0-9]{6}$/;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

interface ProfileFieldErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  serviceArea?: string;
  categories?: string;
  experienceYears?: string;
  professionalDescription?: string;
  pricingSummary?: string;
  portfolioSummary?: string;
}

function getEmailPrefix(email: string | undefined): string {
  if (!email) return 'Provider';
  return email.split('@')[0] || email;
}

function flattenActiveCategories(categories: CategoryResponse[]): {
  roots: CategoryResponse[];
} {
  const activeRoots = categories
    .filter((cat) => cat.active)
    .map((root) => ({
      ...root,
      subcategories: root.subcategories.filter((sub) => sub.active),
    }));
  return { roots: activeRoots };
}

/**
 * Step 1 of 4 — Provider Profile Setup (`/provider/onboarding/profile`)
 * matching Figma `2130:7782` (`Page 20: Provider Profile Setup — LENNY Web`) and OpenAPI contracts.
 */
export function ProviderProfileSetupPage() {
  const { language } = useLanguage();
  const { session, sessionStore, httpClient } = useAuthSession();
  const { setParticipantDisplayName } = useParticipantShell();
  const navigate = useNavigate();

  const service = useMemo(() => createProviderOnboardingService(httpClient), [httpClient]);
  const getAccessToken = useCallback(
    () => sessionStore.getSnapshot().accessToken,
    [sessionStore],
  );
  const isAm = language === 'AM';

  // Loaded server data
  const [onboarding, setOnboarding] = useState<ProviderOnboardingStatusResponse | null>(null);
  const [profile, setProfile] = useState<ProviderProfileResponse | null>(null);
  const [districts, setDistricts] = useState<DistrictResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [primaryArea, setPrimaryArea] = useState('');
  const [extraAreas, setExtraAreas] = useState<string[]>([]);
  const [retainedLegacyArea, setRetainedLegacyArea] = useState<string | null>(null);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [experienceYearsRaw, setExperienceYearsRaw] = useState('0');
  const [skillDraft, setSkillDraft] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [professionalDescription, setProfessionalDescription] = useState('');
  const [pricingSummary, setPricingSummary] = useState('');
  const [portfolioSummary, setPortfolioSummary] = useState('');

  // Validation & action state
  const [fieldErrors, setFieldErrors] = useState<ProfileFieldErrors>({});
  const [saveError, setSaveError] = useState<unknown>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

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

  const photoInputId = useId();
  const areaSelectId = useId();
  const descriptionId = useId();
  const pricingId = useId();
  const portfolioId = useId();

  const protectedPhoto = useProtectedMediaUrl(profile?.profilePhotoUrl, getAccessToken);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const [onboardingRes, districtsRes, categoriesRes, profileRes, selectedCatsRes] =
          await Promise.all([
            service.getProviderOnboardingStatus(signal),
            service.getDistricts(signal),
            service.getCategories(signal),
            service.getProfile(signal),
            service.getCategoriesSelection(signal),
          ]);
        if (signal?.aborted) return;

        setOnboarding(onboardingRes);
        setDistricts(districtsRes);
        setCategories(categoriesRes);
        setProfile(profileRes);
        setSelectedCategoryIds(selectedCatsRes.map((c) => c.id));

        if (profileRes) {
          setFullName(profileRes.fullName ?? '');
          setPhone(profileRes.phone ?? '');
          setEmail(profileRes.email ?? session.user?.email ?? '');
          const parsedArea = parseServiceArea(profileRes.serviceArea, districtsRes);
          setPrimaryArea(parsedArea.primaryArea);
          setExtraAreas(parsedArea.extraAreas);
          setRetainedLegacyArea(parsedArea.isLegacyCustom ? parsedArea.primaryArea : null);
          setExperienceYearsRaw(String(profileRes.experienceYears));
          setSkills(profileRes.skills ?? []);
          setProfessionalDescription(profileRes.professionalDescription ?? '');
          setPricingSummary(profileRes.pricingSummary ?? '');
          setPortfolioSummary(profileRes.portfolioSummary ?? '');
          setParticipantDisplayName(
            profileRes.fullName?.trim() || getEmailPrefix(profileRes.email),
          );
        } else {
          setFullName('');
          setPhone(session.user?.phone ?? '');
          setEmail(session.user?.email ?? '');
          setPrimaryArea('');
          setExtraAreas([]);
          setRetainedLegacyArea(null);
          setExperienceYearsRaw('0');
          setSkills([]);
          setProfessionalDescription('');
          setPricingSummary('');
          setPortfolioSummary('');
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

  const { roots: activeCategoryRoots } = useMemo(
    () => flattenActiveCategories(categories),
    [categories],
  );

  const toggleCategory = (categoryId: string) => {
    setSelectedCategoryIds((prev) => {
      if (prev.includes(categoryId)) {
        return prev.filter((id) => id !== categoryId);
      }
      if (prev.length >= 20) {
        return prev;
      }
      return [...prev, categoryId];
    });
    if (fieldErrors.categories) {
      setFieldErrors((prev) => ({ ...prev, categories: undefined }));
    }
  };

  const toggleExtraArea = (districtName: string) => {
    if (districtName === primaryArea) return;
    setExtraAreas((prev) =>
      prev.includes(districtName)
        ? prev.filter((item) => item !== districtName)
        : [...prev, districtName],
    );
  };

  const handleAddSkill = () => {
    const trimmed = skillDraft.trim();
    if (!trimmed) return;
    if (skills.length >= 30) return;
    const exists = skills.some((s) => s.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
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

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const validateForm = (): number | null => {
    const errors: ProfileFieldErrors = {};

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 160) {
      errors.fullName = isAm
        ? 'ሙሉ ስም ከ2 እስከ 160 ቁምፊዎች መሆን አለበት።'
        : 'Full name must be between 2 and 160 characters.';
    }

    const trimmedEmail = email.trim();
    if (trimmedEmail.length > 0 && !EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = isAm
        ? 'እባክዎ ትክክለኛ የኢሜይል አድራሻ ያስገቡ።'
        : 'Enter a valid email address.';
    }

    const trimmedPhone = phone.trim();
    if (trimmedPhone.length > 0 && !E164_PHONE_REGEX.test(trimmedPhone)) {
      errors.phone = isAm
        ? 'ስልክ ቁጥር በE.164 ቅርጸት መሆን አለበት (ለምሳሌ +251911234567)።'
        : 'Phone number must use E.164 format (e.g. +251911234567).';
    }

    if (primaryArea.trim().length < 2) {
      errors.serviceArea = isAm
        ? 'እባክዎ ዋና የአገልግሎት ክፍለ ከተማ ይምረጡ።'
        : 'Please select your primary Addis Ababa service area.';
    }

    if (selectedCategoryIds.length < 1 || selectedCategoryIds.length > 20) {
      errors.categories = isAm
        ? 'ቢያንስ አንድ የአገልግሎት ዘርፍ ይምረጡ (ከፍተኛው 20)።'
        : 'Select at least one service category (up to 20).';
    }

    const parsedExp = Number(experienceYearsRaw.trim());
    if (
      experienceYearsRaw.trim().length === 0 ||
      !Number.isInteger(parsedExp) ||
      parsedExp < 0 ||
      parsedExp > 80
    ) {
      errors.experienceYears = isAm
        ? 'የስራ ልምድ ዓመታት ከ0 እስከ 80 መካከል መሆን አለበት።'
        : 'Years of experience must be an integer between 0 and 80.';
    }

    const trimmedDesc = professionalDescription.trim();
    if (trimmedDesc.length < 20 || trimmedDesc.length > 4000) {
      errors.professionalDescription = isAm
        ? 'የባለሙያ መግለጫ ቢያንስ 20 ቁምፊዎች (ከፍተኛው 4,000) መሆን አለበት።'
        : 'Professional description must be at least 20 characters (max 4,000).';
    }

    const trimmedPricing = pricingSummary.trim();
    if (trimmedPricing.length < 2 || trimmedPricing.length > 1000) {
      errors.pricingSummary = isAm
        ? 'የዋጋ ማጠቃለያ ከ2 እስከ 1,000 ቁምፊዎች መሆን አለበት።'
        : 'Pricing summary must be between 2 and 1,000 characters.';
    }

    if (portfolioSummary.trim().length > 4000) {
      errors.portfolioSummary = isAm
        ? 'የስራ ማሳያ ማጠቃለያ ከ4,000 ቁምፊዎች መብለጥ የለበትም።'
        : 'Portfolio summary must not exceed 4,000 characters.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return null;
    }
    return parsedExp;
  };

  const handleSave = async (event: FormEvent, continueToVerification: boolean) => {
    event.preventDefault();
    setSaveError(null);
    setSaveNotice(null);

    const parsedExp = validateForm();
    if (parsedExp === null) return;

    const composedServiceArea = composeServiceArea(primaryArea, extraAreas);
    setIsSaving(true);
    try {
      const updatedProfile = await service.saveProfile({
        email: email.trim() || null,
        phone: phone.trim() || null,
        fullName: fullName.trim(),
        experienceYears: parsedExp,
        pricingSummary: pricingSummary.trim(),
        professionalDescription: professionalDescription.trim(),
        portfolioSummary: portfolioSummary.trim() || null,
        serviceArea: composedServiceArea,
        skills,
      });
      setProfile(updatedProfile);
      setParticipantDisplayName(
        updatedProfile.fullName?.trim() || getEmailPrefix(updatedProfile.email),
      );

      if (!updatedProfile.phoneVerified) {
        setOtpChallenge(null);
        setOtpCode('');
      }

      const updatedCategories = await service.saveCategoriesSelection(selectedCategoryIds);
      setSelectedCategoryIds(updatedCategories.map((c) => c.id));

      const updatedOnboarding = await service.getProviderOnboardingStatus();
      setOnboarding(updatedOnboarding);

      if (continueToVerification) {
        navigate('/provider/onboarding/verification');
        return;
      }

      setSaveNotice(
        isAm ? 'የባለሙያ መገለጫዎ በተሳካ ሁኔታ ተቀምጧል።' : 'Profile and service categories saved.',
      );
    } catch (err) {
      setSaveError(err);
    } finally {
      setIsSaving(false);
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
          ? {
              ...prev,
              profilePhotoAvailable: true,
              profilePhotoUrl: res.profilePhotoUrl,
            }
          : prev,
      );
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
          ? 'የማረጋገጫ ኮድ ለመላክ ተመዝግቧል። የደረሰዎትን ባለ 6 አሃዝ ኮድ ያስገቡ።'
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
      const updatedOnboarding = await service.getProviderOnboardingStatus();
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

  return (
    <div className={styles.page}>
      <div className={`lenny-container ${styles.wrapper960}`}>
        <ProviderOnboardingStepper
          activeStep={1}
          setupComplete={onboarding?.setupComplete ?? false}
          verificationStatus={onboarding?.verificationStatus ?? 'PENDING'}
          marketplaceEligible={onboarding?.marketplaceEligible ?? false}
          isAm={isAm}
          title={isAm ? 'የባለሙያ መገለጫዎን ያዘጋጁ' : 'Set Up Your Professional Profile'}
          subtitle={
            isAm
              ? 'በአዲስ አበባ ውስጥ ለሚገኙ ደንበኞች ክህሎትዎን፣ ልምድዎን እና የሚሰጡትን አገልግሎቶች ያካፍሉ።'
              : 'Tell customers about your skills, experience, and the services you provide across Addis Ababa.'
          }
        />

        {isLoading ? (
          <Card padding="lg">
            <div
              className={styles.skeletonStack}
              role="status"
              aria-label="Loading provider profile setup"
            >
              <Skeleton width="42%" height="28px" radius="sm" />
              <div className={styles.skeletonGrid}>
                <Skeleton width="100%" height="56px" radius="md" />
                <Skeleton width="100%" height="56px" radius="md" />
                <Skeleton width="100%" height="56px" radius="md" />
                <Skeleton width="100%" height="56px" radius="md" />
              </div>
              <Skeleton width="100%" height="120px" radius="lg" />
            </div>
          </Card>
        ) : loadError ? (
          <ProblemAlert
            error={loadError}
            fallbackTitle={
              isAm ? 'የባለሙያ መገለጫን መጫን አልተቻለም' : 'Unable to load provider profile setup'
            }
            action={
              <Button size="sm" variant="secondary" onClick={() => void loadData()}>
                {isAm ? 'እንደገና ሞክር' : 'Retry'}
              </Button>
            }
          />
        ) : (
          <form
            onSubmit={(e) => void handleSave(e, false)}
            className={styles.sectionStack}
            noValidate
          >
            {saveError ? <ProblemAlert error={saveError} /> : null}
            {saveNotice ? (
              <div className={styles.successInlineBanner} role="status">
                <span>{saveNotice}</span>
                <Link to="/provider/onboarding/verification" className={styles.inlineStepLink}>
                  {isAm ? 'ወደ ማረጋገጫ ቀጥል →' : 'Continue to Verification →'}
                </Link>
              </div>
            ) : null}

            {/* 1. Personal & Contact Information */}
            <Card padding="lg">
              <div className={styles.sectionHeader}>
                <div className={styles.sectionTitleRow}>
                  <span className={styles.sectionIcon} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <circle cx="10" cy="6.5" r="3.2" stroke="currentColor" strokeWidth="1.6" />
                      <path
                        d="M4 16.5C4.5 13.7 7 12 10 12C13 12 15.5 13.7 16 16.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      {isAm ? '1. የግል እና የመገናኛ መረጃ' : '1. Personal & Contact Information'}
                    </h2>
                    <p className={styles.sectionSubtitle}>
                      {isAm
                        ? 'የግል አድራሻ እና የመገናኛ መረጃ ለደንበኞች በይፋ አይታይም።'
                        : 'Email and phone are private to your account and never shown on public discovery cards.'}
                    </p>
                  </div>
                </div>
                <span className={styles.requiredNote}>
                  {isAm ? '* አስፈላጊ መረጃ' : '* Required fields'}
                </span>
              </div>

              <div className={styles.personalGrid}>
                <div className={styles.avatarCard}>
                  <div className={styles.avatarWrap}>
                    <div className={styles.avatarCircle}>
                      {protectedPhoto.objectUrl ? (
                        <img
                          src={protectedPhoto.objectUrl}
                          alt={isAm ? 'የባለሙያ መገለጫ ፎቶ' : 'Provider profile photo'}
                          className={styles.avatarImg}
                        />
                      ) : (
                        <span className={styles.avatarFallback} aria-hidden="true">
                          {(fullName.trim().slice(0, 2) || getEmailPrefix(email).slice(0, 2)).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <span className={styles.avatarBadgeDot} aria-hidden="true">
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

                  <div>
                    <p className={styles.avatarName}>
                      {fullName.trim() || getEmailPrefix(email)}
                    </p>
                    <p className={styles.avatarHint}>
                      {profile
                        ? isAm
                          ? 'JPEG ወይም PNG (ከፍተኛው 10 MiB)'
                          : 'JPEG or PNG up to 10 MiB.'
                        : isAm
                          ? 'ፎቶ ከመስቀልዎ በፊት መገለጫዎን ያስቀምጡ።'
                          : 'Save your profile once below to enable protected photo upload.'}
                    </p>
                  </div>

                  <div className={styles.avatarActions}>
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

                  {photoError ? <ProblemAlert error={photoError} /> : null}
                  {photoNotice ? (
                    <p className={styles.fieldHint} role="status">
                      {photoNotice}
                    </p>
                  ) : null}
                </div>

                <div className={styles.formGrid}>
                  <Input
                    label={isAm ? 'ሙሉ ስም *' : 'Full Name *'}
                    placeholder={isAm ? 'ምሳሌ፡ አበበ አለማየሁ' : 'e.g. Abebe Alemayehu'}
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

                  <div className={styles.fieldWithBadge}>
                    <div className={styles.labelBadgeRow}>
                      <span className={styles.fieldLabel}>
                        {isAm ? 'ስልክ ቁጥር (አማራጭ)' : 'Phone Number'}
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
                    <div className={styles.srHiddenLabel}>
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
                            ? 'E.164 (+251...)። ቁጥር መቀየር የስልክ ማረጋገጫን ዳግም ያስጀምራል።'
                            : 'E.164 format (+251...). Changing your phone clears phone verification.'
                        }
                      />
                    </div>
                  </div>

                  <div className={styles.fieldWithBadge}>
                    <div className={styles.labelBadgeRow}>
                      <span className={styles.fieldLabel}>
                        {isAm ? 'የኢሜይል አድራሻ' : 'Email Address'}
                      </span>
                      <Badge tone={emailVerified ? 'success' : 'warning'}>
                        {emailVerified
                          ? isAm
                            ? 'ኢሜይል ተረጋግጧል'
                            : 'Email Verified'
                          : isAm
                            ? 'አልተረጋገጠም'
                            : 'Unverified'}
                      </Badge>
                    </div>
                    <div className={styles.srHiddenLabel}>
                      <Input
                        label={isAm ? 'የኢሜይል አድራሻ' : 'Email Address'}
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (fieldErrors.email) {
                            setFieldErrors((prev) => ({ ...prev, email: undefined }));
                          }
                        }}
                        error={fieldErrors.email}
                        hint={
                          isAm
                            ? 'ኢሜይል መቀየር የኢሜይል ማረጋገጫን ዳግም ያስጀምራል።'
                            : 'Changing email clears email verification until verified again.'
                        }
                      />
                    </div>
                  </div>

                  <div className={styles.selectField}>
                    <label htmlFor={areaSelectId} className={styles.fieldLabel}>
                      {isAm ? 'ዋና የአገልግሎት ክፍለ ከተማ *' : 'Primary Service Area *'}
                    </label>
                    <select
                      id={areaSelectId}
                      className={`${styles.select} ${
                        fieldErrors.serviceArea ? styles.invalidControl : ''
                      }`.trim()}
                      value={primaryArea}
                      onChange={(e) => {
                        const nextPrimary = e.target.value;
                        setPrimaryArea(nextPrimary);
                        setExtraAreas((prev) => prev.filter((item) => item !== nextPrimary));
                        if (fieldErrors.serviceArea) {
                          setFieldErrors((prev) => ({ ...prev, serviceArea: undefined }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.serviceArea) || undefined}
                      required
                    >
                      <option value="">
                        {isAm ? '-- ክፍለ ከተማ ይምረጡ --' : '-- Select Addis Ababa district --'}
                      </option>
                      {retainedLegacyArea ? (
                        <option value={retainedLegacyArea}>
                          {retainedLegacyArea} (Saved area)
                        </option>
                      ) : null}
                      {districts.map((district) => (
                        <option key={district.id} value={district.name}>
                          {district.name} ({district.city})
                        </option>
                      ))}
                    </select>
                    {fieldErrors.serviceArea ? (
                      <p className={styles.fieldError} role="alert">
                        {fieldErrors.serviceArea}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Inline Phone OTP Verification Drawer */}
              <div className={styles.otpDrawer}>
                <div className={styles.otpHeader}>
                  <div>
                    <h3 className={styles.otpTitle}>
                      {isAm ? 'የስልክ OTP ማረጋገጫ' : 'Phone OTP Verification'}
                    </h3>
                    <p className={styles.otpSubtitle}>
                      {isAm
                        ? 'የስልክ ቁጥርዎን በEthio Telecom ወይም Safaricom ET በSMS ኮድ ያረጋግጡ።'
                        : 'Verify your Ethiopian mobile number via a 6-digit SMS code.'}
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

                {otpError ? <ProblemAlert error={otpError} /> : null}
                {otpNotice ? (
                  <p className={styles.fieldHint} role="status">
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
                      className={styles.otpCodeInput}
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
            </Card>

            {/* 2. Professional Information & Service Categories */}
            <Card padding="lg">
              <div className={styles.sectionHeader}>
                <div className={styles.sectionTitleRow}>
                  <span className={styles.sectionIcon} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <path
                        d="M12.7 3.8a3.8 3.8 0 0 0-4.9 4.9L3.5 13a1.5 1.5 0 0 0 2.1 2.1l4.3-4.3a3.8 3.8 0 0 0 4.9-4.9l-2.1 2.1-1.6-.4-.4-1.6 2-2.2Z"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      {isAm ? '2. የሙያ መረጃ እና የአገልግሎት ዘርፎች' : '2. Professional Information & Categories'}
                    </h2>
                    <p className={styles.sectionSubtitle}>
                      {isAm
                        ? 'የሚሰጡትን ንቁ የአገልግሎት ዘርፎች (1–20)፣ ልምድ እና የክህሎት መለያዎችን ይምረጡ።'
                        : 'Choose 1–20 active service categories, years of experience, skills, and bio.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className={styles.sectionStack}>
                {/* Service Categories */}
                <div className={styles.selectField}>
                  <div className={styles.labelBadgeRow}>
                    <span className={styles.fieldLabel}>
                      {isAm ? 'የአገልግሎት ዘርፎች (1–20) *' : 'Service Categories & Subcategories *'}
                    </span>
                    <span className={styles.charCounter}>
                      {selectedCategoryIds.length} / 20 {isAm ? 'ተመርጠዋል' : 'selected'}
                    </span>
                  </div>
                  <div className={styles.categoryGroups}>
                    {activeCategoryRoots.map((root) => {
                      const rootChecked = selectedCategoryIds.includes(root.id);
                      return (
                        <div key={root.id} className={styles.categoryGroup}>
                          <div className={styles.chipGrid}>
                            <label
                              className={`${styles.categoryCheckboxLabel} ${
                                rootChecked ? styles.categoryCheckboxLabelSelected : ''
                              }`.trim()}
                            >
                              <input
                                type="checkbox"
                                className={styles.categoryCheckboxInput}
                                checked={rootChecked}
                                onChange={() => toggleCategory(root.id)}
                              />
                              <span>{getLocalizedCategoryName(root, language)}</span>
                            </label>

                            {root.subcategories.map((sub) => {
                              const subChecked = selectedCategoryIds.includes(sub.id);
                              return (
                                <label
                                  key={sub.id}
                                  className={`${styles.categoryCheckboxLabel} ${
                                    subChecked ? styles.categoryCheckboxLabelSelected : ''
                                  }`.trim()}
                                >
                                  <input
                                    type="checkbox"
                                    className={styles.categoryCheckboxInput}
                                    checked={subChecked}
                                    onChange={() => toggleCategory(sub.id)}
                                  />
                                  <span>{getLocalizedCategoryName(sub, language)}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {fieldErrors.categories ? (
                    <p className={styles.fieldError} role="alert">
                      {fieldErrors.categories}
                    </p>
                  ) : null}
                </div>

                {/* Experience & Skills */}
                <div className={styles.formGrid}>
                  <Input
                    label={isAm ? 'የስራ ልምድ ዓመታት (0–80) *' : 'Years of Experience (0–80) *'}
                    type="number"
                    min={0}
                    max={80}
                    step={1}
                    value={experienceYearsRaw}
                    onChange={(e) => {
                      setExperienceYearsRaw(e.target.value);
                      if (fieldErrors.experienceYears) {
                        setFieldErrors((prev) => ({ ...prev, experienceYears: undefined }));
                      }
                    }}
                    error={fieldErrors.experienceYears}
                    required
                  />

                  <div className={styles.skillsInputRow}>
                    <div className={styles.skillsInputGrow}>
                      <Input
                        label={isAm ? 'ክህሎት ያክሉ (እስከ 30)' : 'Add Skill (up to 30)'}
                        placeholder={isAm ? 'ምሳሌ፡ PPR Piping' : 'e.g. Leak Detection'}
                        value={skillDraft}
                        onChange={(e) => setSkillDraft(e.target.value)}
                        onKeyDown={handleSkillKeyDown}
                      />
                    </div>
                    <Button
                      size="md"
                      variant="secondary"
                      disabled={!skillDraft.trim() || skills.length >= 30}
                      onClick={handleAddSkill}
                    >
                      {isAm ? 'ክህሎት ጨምር' : 'Add Skill'}
                    </Button>
                  </div>
                </div>

                {skills.length > 0 ? (
                  <div className={styles.chipGrid} aria-label="Selected skills">
                    {skills.map((skill) => (
                      <span key={skill} className={styles.skillChip}>
                        <span>{skill}</span>
                        <button
                          type="button"
                          className={styles.chipRemoveBtn}
                          aria-label={`Remove skill ${skill}`}
                          onClick={() => handleRemoveSkill(skill)}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}

                {/* Professional Description */}
                <div className={styles.selectField}>
                  <label htmlFor={descriptionId} className={styles.fieldLabel}>
                    {isAm ? 'የባለሙያ መግለጫ *' : 'Professional Description *'}
                  </label>
                  <textarea
                    id={descriptionId}
                    rows={4}
                    minLength={20}
                    maxLength={4000}
                    placeholder={
                      isAm
                        ? 'ስለ ልምድዎ፣ መሳሪያዎችዎ እና ስለሚሰጡት አገልግሎት ቢያንስ 20 ቁምፊዎችን ይጻፉ...'
                        : 'Describe your hands-on experience, diagnostic approach, and specialized tools across Addis Ababa...'
                    }
                    className={`${styles.textarea} ${
                      fieldErrors.professionalDescription ? styles.invalidControl : ''
                    }`.trim()}
                    value={professionalDescription}
                    onChange={(e) => {
                      setProfessionalDescription(e.target.value);
                      if (fieldErrors.professionalDescription) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          professionalDescription: undefined,
                        }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.professionalDescription) || undefined}
                    required
                  />
                  <div className={styles.fieldMetaRow}>
                    <span className={styles.fieldHint}>
                      {isAm
                        ? 'ቢያንስ 20 ቁምፊዎች ያስፈልጋሉ።'
                        : 'Minimum 20 characters; visible to customers once verified.'}
                    </span>
                    <span className={styles.charCounter}>
                      {professionalDescription.trim().length} / 4000
                    </span>
                  </div>
                  {fieldErrors.professionalDescription ? (
                    <p className={styles.fieldError} role="alert">
                      {fieldErrors.professionalDescription}
                    </p>
                  ) : null}
                </div>

                {/* Additional Service Coverage Sub-cities */}
                {districts.length > 0 ? (
                  <div className={styles.selectField}>
                    <span className={styles.fieldLabel}>
                      {isAm
                        ? 'ተጨማሪ የአገልግሎት ክፍለ ከተሞች (አማራጭ)'
                        : 'Additional Coverage Sub-Cities (Optional)'}
                    </span>
                    <div className={styles.chipGrid}>
                      {districts
                        .filter((d) => d.name !== primaryArea)
                        .map((district) => {
                          const selected = extraAreas.includes(district.name);
                          return (
                            <button
                              key={district.id}
                              type="button"
                              aria-pressed={selected}
                              className={`${styles.districtChip} ${
                                selected ? styles.districtChipSelected : ''
                              }`.trim()}
                              onClick={() => toggleExtraArea(district.name)}
                            >
                              {district.name}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                ) : null}
              </div>
            </Card>

            {/* 3. Pricing Summary */}
            <Card padding="lg">
              <div className={styles.sectionHeader}>
                <div className={styles.sectionTitleRow}>
                  <span className={styles.sectionIcon} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <rect
                        x="2.5"
                        y="5"
                        width="15"
                        height="10"
                        rx="2"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <circle cx="10" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                  </span>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      {isAm ? '3. አመላካች የዋጋ ማጠቃለያ (ETB)' : '3. Indicative Pricing Summary (ETB)'}
                    </h2>
                    <p className={styles.sectionSubtitle}>
                      {isAm
                        ? 'በኢትዮጵያ ብር (ETB) አመላካች መነሻ ዋጋ ያጋሩ።'
                        : 'Provide transparent baseline pricing in ETB for customers browsing your profile.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className={styles.infoCallout}>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                  className={styles.infoIcon}
                >
                  <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4" />
                  <path
                    d="M8 7V11M8 5.2V5.3"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
                <p className={styles.infoText}>
                  {isAm
                    ? 'ማሳሰቢያ፡ አመላካች ዋጋዎች ለደንበኞች መነሻ ግምት ብቻ ናቸው (አስገዳጅ አይደሉም)። የመጨረሻ ዋጋ ለእያንዳንዱ ጥያቄ በሚያቀርቡት የሀሳብ ማቅረቢያ (Proposal) ይወሰናል።'
                    : 'Note: Indicative ETB rates are non-binding baseline estimates only. Final pricing is established separately through binding proposals you submit for each service request.'}
                </p>
              </div>

              <div className={styles.selectField}>
                <label htmlFor={pricingId} className={styles.fieldLabel}>
                  {isAm ? 'የዋጋ ማጠቃለያ *' : 'Pricing Summary *'}
                </label>
                <textarea
                  id={pricingId}
                  rows={3}
                  minLength={2}
                  maxLength={1000}
                  placeholder={
                    isAm
                      ? 'ምሳሌ፡ የቧንቧ መፍሰስ ጥገና ከ ETB 500 ጀምሮ፤ የእቃ መገጣጠም ከ ETB 800 ጀምሮ'
                      : 'e.g. Pipe leak repair from ETB 500; Sanitary fixture installation from ETB 800'
                  }
                  className={`${styles.textarea} ${
                    fieldErrors.pricingSummary ? styles.invalidControl : ''
                  }`.trim()}
                  value={pricingSummary}
                  onChange={(e) => {
                    setPricingSummary(e.target.value);
                    if (fieldErrors.pricingSummary) {
                      setFieldErrors((prev) => ({ ...prev, pricingSummary: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(fieldErrors.pricingSummary) || undefined}
                  required
                />
                <div className={styles.fieldMetaRow}>
                  <span className={styles.fieldHint}>
                    {isAm ? '2–1,000 ቁምፊዎች' : '2–1,000 characters'}
                  </span>
                  <span className={styles.charCounter}>{pricingSummary.trim().length} / 1000</span>
                </div>
                {fieldErrors.pricingSummary ? (
                  <p className={styles.fieldError} role="alert">
                    {fieldErrors.pricingSummary}
                  </p>
                ) : null}
              </div>
            </Card>

            {/* 4. Portfolio Summary (Optional) */}
            <Card padding="lg">
              <div className={styles.sectionHeader}>
                <div className={styles.sectionTitleRow}>
                  <span className={styles.sectionIcon} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <rect
                        x="3"
                        y="4.5"
                        width="14"
                        height="11"
                        rx="2"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M6.5 12L9 9.5L11.5 11.5L13.5 9.5L16.5 12.5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      {isAm ? '4. የተሰሩ ስራዎች ማጠቃለያ (አማራጭ)' : '4. Portfolio Summary (Optional)'}
                    </h2>
                    <p className={styles.sectionSubtitle}>
                      {isAm
                        ? 'በአዲስ አበባ ውስጥ ያጠናቀቋቸውን ዋና ስራዎች በጽሁፍ ይግለጹ።'
                        : 'Summarize notable residential or commercial jobs you have completed across Addis Ababa.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className={styles.selectField}>
                <label htmlFor={portfolioId} className={styles.fieldLabel}>
                  {isAm ? 'የስራ ማሳያ ማጠቃለያ' : 'Portfolio Summary'}
                </label>
                <textarea
                  id={portfolioId}
                  rows={3}
                  maxLength={4000}
                  placeholder={
                    isAm
                      ? 'ምሳሌ፡ በቦሌ እና ሲኤምሲ ከ40 በላይ የመኖሪያ ቤት የቧንቧ እና የውሃ ታንከር ተከላ አጠናቅቄያለሁ።'
                      : 'e.g. Completed 40+ kitchen sink, PPR piping, and overhead tank installations across Bole and CMC.'
                  }
                  className={styles.textarea}
                  value={portfolioSummary}
                  onChange={(e) => setPortfolioSummary(e.target.value)}
                />
                <div className={styles.fieldMetaRow}>
                  <span className={styles.fieldHint}>
                    {isAm ? 'አማራጭ መረጃ (እስከ 4,000 ቁምፊ)' : 'Optional (up to 4,000 characters)'}
                  </span>
                  <span className={styles.charCounter}>{portfolioSummary.trim().length} / 4000</span>
                </div>
                {fieldErrors.portfolioSummary ? (
                  <p className={styles.fieldError} role="alert">
                    {fieldErrors.portfolioSummary}
                  </p>
                ) : null}
              </div>

              <div className={styles.footerActions}>
                <Link
                  to="/provider"
                  className={getButtonClassName({ variant: 'ghost', size: 'md' })}
                >
                  {isAm ? '← ወደ ዳሽቦርድ ተመለስ' : '← Back to Dashboard'}
                </Link>
                <div className={styles.footerRightGroup}>
                  <Button type="submit" variant="secondary" size="md" isLoading={isSaving}>
                    {isAm ? 'መገለጫ አስቀምጥ' : 'Save Profile'}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    isLoading={isSaving}
                    onClick={(e) => void handleSave(e, true)}
                  >
                    {isAm
                      ? 'አስቀምጥ እና ወደ ማረጋገጫ ቀጥል →'
                      : 'Save & Continue to Verification →'}
                  </Button>
                </div>
              </div>
            </Card>
          </form>
        )}
      </div>
    </div>
  );
}

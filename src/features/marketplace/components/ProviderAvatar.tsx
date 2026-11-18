import { useEffect, useState } from 'react';
import { resolvePublicProviderPhotoUrl } from '@/api/mediaLoader';
import type { PreferredLanguage, PublicProviderResponse } from '@/api/types';
import { getProviderMonogram } from '../utils';
import styles from './ProviderAvatar.module.css';

export interface ProviderAvatarProps {
  provider: Pick<
    PublicProviderResponse,
    'providerId' | 'profilePhotoAvailable' | 'profilePhotoUrl' | 'categories' | 'serviceArea'
  >;
  language: PreferredLanguage;
  size?: 'sm' | 'md' | 'lg';
  alt?: string;
}

/**
 * Renders a public provider profile photo via `/api/v1/providers/{providerId}/profile-photo?v=...`
 * without any `Authorization` header, falling back cleanly to a crisp monogram when unavailable
 * or when external bucket URLs are rejected.
 */
export function ProviderAvatar({ provider, language, size = 'md', alt }: ProviderAvatarProps) {
  const resolvedUrl = provider.profilePhotoAvailable
    ? resolvePublicProviderPhotoUrl(provider.profilePhotoUrl)
    : null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    setFailedUrl(null);
  }, [resolvedUrl]);

  const showImage = Boolean(resolvedUrl) && failedUrl !== resolvedUrl;
  const monogram = getProviderMonogram(provider, language);

  return (
    <div className={`${styles.avatar} ${styles[size]}`.trim()}>
      {showImage && resolvedUrl ? (
        <img
          src={resolvedUrl}
          alt={alt ?? `${monogram} provider profile`}
          className={styles.image}
          loading="lazy"
          onError={() => setFailedUrl(resolvedUrl)}
        />
      ) : (
        <span className={styles.monogram} aria-hidden="true">
          {monogram}
        </span>
      )}
    </div>
  );
}

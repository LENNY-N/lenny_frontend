import { useCallback } from 'react';
import { useProtectedMediaUrl } from '@/api/mediaLoader';
import type { RequestAttachmentResponse } from '@/api/types';
import { Badge, ProblemAlert, Skeleton, getButtonClassName } from '@/design-system/components';
import { useAuthSession } from '@/features/auth/AuthContext';
import { formatBytesDisplay } from '@/features/requests/components/RequestAttachmentUploader';
import styles from '../ProviderWorkspace.module.css';

function ProviderAttachmentCard({
  attachment,
  isAm,
}: {
  attachment: RequestAttachmentResponse;
  isAm: boolean;
}) {
  const { sessionStore } = useAuthSession();
  const getAccessToken = useCallback(
    () => sessionStore.getSnapshot().accessToken,
    [sessionStore],
  );
  const media = useProtectedMediaUrl(attachment.downloadPath, getAccessToken);
  const isImage = attachment.contentType.startsWith('image/');

  return (
    <div className={styles.formStack}>
      <div className={styles.attachmentCard}>
        <div className={styles.attachmentInfo}>
          {media.isLoading ? (
            <Skeleton width="48px" height="48px" radius="sm" />
          ) : isImage && media.objectUrl ? (
            <img
              src={media.objectUrl}
              alt={attachment.originalFilename}
              className={styles.attachmentThumb}
            />
          ) : (
            <span className={styles.attachmentDocIcon} aria-hidden="true">
              {isImage ? 'IMG' : 'PDF'}
            </span>
          )}
          <div style={{ minWidth: 0 }}>
            <p className={styles.attachmentFilename}>{attachment.originalFilename}</p>
            <p className={styles.attachmentSize}>{formatBytesDisplay(attachment.sizeBytes)}</p>
          </div>
        </div>

        {media.objectUrl ? (
          <a
            href={media.objectUrl}
            target="_blank"
            rel="noopener noreferrer"
            download={attachment.originalFilename}
            className={getButtonClassName({ variant: 'secondary', size: 'sm' })}
          >
            {isAm ? 'ክፈት' : 'Inspect'}
          </a>
        ) : (
          <Badge tone={media.error ? 'danger' : 'neutral'}>
            {media.error
              ? isAm
                ? 'አልተገኘም'
                : 'Unavailable'
              : isAm
                ? 'በመጫን ላይ'
                : 'Loading'}
          </Badge>
        )}
      </div>

      {media.error ? <ProblemAlert error={media.error} /> : null}
    </div>
  );
}

/**
 * Renders diagnostic attachments belonging to a service request via
 * Bearer-authenticated `useProtectedMediaUrl` (`Cache-Control: no-store`).
 */
export function ProviderAttachmentList({
  attachments,
  isAm,
}: {
  attachments: RequestAttachmentResponse[];
  isAm: boolean;
}) {
  if (attachments.length === 0) {
    return (
      <p className={styles.fieldHint}>
        {isAm ? 'ምንም ተያያዥ ፎቶዎች ወይም ሰነዶች የሉም።' : 'No diagnostic attachments were included with this request.'}
      </p>
    );
  }

  return (
    <div className={styles.attachmentsGrid}>
      {attachments.map((att) => (
        <ProviderAttachmentCard key={att.id} attachment={att} isAm={isAm} />
      ))}
    </div>
  );
}

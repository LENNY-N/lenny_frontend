import { useCallback, useId, useState, type ChangeEvent } from 'react';
import { useProtectedMediaUrl } from '@/api/mediaLoader';
import type { PreferredLanguage, RequestAttachmentResponse } from '@/api/types';
import { useAuthSession } from '@/features/auth/AuthContext';
import { Badge, getButtonClassName, Skeleton } from '@/design-system/components';
import styles from './RequestAttachmentUploader.module.css';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const MAX_BYTES = 10 * 1024 * 1024;

export function formatBytesDisplay(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface QueuedAttachment {
  localId: string;
  file: File;
}

export interface RequestAttachmentUploaderProps {
  queuedFiles: QueuedAttachment[];
  onAddFiles: (files: QueuedAttachment[]) => void;
  onRemoveQueuedFile: (localId: string) => void;
  uploadedAttachments?: RequestAttachmentResponse[];
  language: PreferredLanguage;
  disabled?: boolean;
}

/**
 * Renders a single uploaded attachment loaded strictly via `Authorization: Bearer <token>`
 * and `Cache-Control: no-store` into a revocable Blob Object URL.
 */
export function ProtectedAttachmentRow({
  attachment,
  language,
}: {
  attachment: RequestAttachmentResponse;
  language: PreferredLanguage;
}) {
  const { sessionStore } = useAuthSession();
  const getAccessToken = useCallback(
    () => sessionStore.getSnapshot().accessToken,
    [sessionStore],
  );
  const media = useProtectedMediaUrl(attachment.downloadPath, getAccessToken);
  const isAm = language === 'AM';
  const isImage = attachment.contentType.startsWith('image/');

  return (
    <div className={styles.fileChip}>
      <div className={styles.fileMeta}>
        {media.isLoading ? (
          <Skeleton width="44px" height="44px" radius="sm" />
        ) : isImage && media.objectUrl ? (
          <img
            src={media.objectUrl}
            alt={attachment.originalFilename}
            className={styles.thumb}
          />
        ) : (
          <span className={styles.docBadge} aria-hidden="true">
            {isImage ? 'IMG' : 'PDF'}
          </span>
        )}
        <div className={styles.fileText}>
          <span className={styles.fileName}>{attachment.originalFilename}</span>
          <span className={`${styles.fileSize} lenny-tabular-nums`}>
            {formatBytesDisplay(attachment.sizeBytes)}
          </span>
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
          {isAm ? 'ክፈት' : 'View File'}
        </a>
      ) : (
        <Badge tone={media.error ? 'danger' : 'neutral'}>
          {media.error ? (isAm ? 'መጫን አልተቻለም' : 'Unavailable') : isAm ? 'በመጫን ላይ' : 'Loading'}
        </Badge>
      )}
    </div>
  );
}

/**
 * Diagnostic file uploader for service requests (`JPEG`, `PNG`, `PDF` up to 10 MiB per file).
 */
export function RequestAttachmentUploader({
  queuedFiles,
  onAddFiles,
  onRemoveQueuedFile,
  uploadedAttachments = [],
  language,
  disabled = false,
}: RequestAttachmentUploaderProps) {
  const inputId = useId();
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const isAm = language === 'AM';

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const accepted: QueuedAttachment[] = [];
    const rejected: string[] = [];

    for (let i = 0; i < fileList.length; i += 1) {
      const file = fileList.item(i);
      if (!file) continue;
      if (!ALLOWED_TYPES.has(file.type)) {
        rejected.push(
          isAm
            ? `${file.name}: JPEG, PNG ወይም PDF ብቻ ይፈቀዳል።`
            : `${file.name}: Only JPEG, PNG, or PDF files are supported.`,
        );
        continue;
      }
      if (file.size > MAX_BYTES) {
        rejected.push(
          isAm
            ? `${file.name}: የፋይል መጠን ከ10 MiB መብለጥ የለበትም።`
            : `${file.name}: File exceeds the 10 MiB limit.`,
        );
        continue;
      }
      accepted.push({
        localId: `${file.name}-${file.size}-${Date.now()}-${i}`,
        file,
      });
    }

    setSelectionError(rejected.length > 0 ? rejected.join(' ') : null);
    if (accepted.length > 0) {
      onAddFiles(accepted);
    }
    event.target.value = '';
  };

  return (
    <div className={styles.root}>
      <div className={styles.headerRow}>
        <label htmlFor={inputId} className={styles.label}>
          {isAm ? 'ፎቶዎችን ወይም ሰነዶችን ያያይዙ (Attach Photos or Documents)' : 'Attach Photos or Documents'}
        </label>
        <span className={styles.hint}>
          {isAm ? 'JPEG, PNG ወይም PDF እስከ 10 MiB' : 'JPEG, PNG or PDF up to 10 MiB'}
        </span>
      </div>

      <div className={styles.dropzone}>
        <input
          id={inputId}
          type="file"
          multiple
          accept="image/jpeg,image/png,application/pdf"
          className={styles.fileInput}
          onChange={handleFileChange}
          disabled={disabled}
        />
        <span className={styles.uploadIcon} aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path
              d="M10 13V4M10 4L6.5 7.5M10 4L13.5 7.5M4 13.5V15.5C4 16.05 4.45 16.5 5 16.5H15C15.55 16.5 16 16.05 16 15.5V13.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className={styles.dropTitle}>
          {isAm ? 'የችግሩን ፎቶ ወይም ሰነድ ይምረጡ' : 'Upload diagnostic photos or documents'}
        </span>
        <span className={styles.dropSub}>
          {isAm
            ? 'ከደህንነቱ የተጠበቀ የመድረክ ማስተላለፊያ ጋር ይጫናሉ።'
            : 'Files upload securely with Bearer authorization after saving.'}
        </span>
      </div>

      {selectionError ? (
        <p className={styles.validationError} role="alert">
          {selectionError}
        </p>
      ) : null}

      {uploadedAttachments.length > 0 ? (
        <div className={styles.fileList} aria-label="Uploaded attachments">
          {uploadedAttachments.map((att) => (
            <ProtectedAttachmentRow key={att.id} attachment={att} language={language} />
          ))}
        </div>
      ) : null}

      {queuedFiles.length > 0 ? (
        <div className={styles.fileList} aria-label="Queued attachments">
          {queuedFiles.map((item) => (
            <div key={item.localId} className={styles.fileChip}>
              <div className={styles.fileMeta}>
                <span className={styles.docBadge} aria-hidden="true">
                  {item.file.type === 'application/pdf' ? 'PDF' : 'IMG'}
                </span>
                <div className={styles.fileText}>
                  <span className={styles.fileName}>{item.file.name}</span>
                  <span className={`${styles.fileSize} lenny-tabular-nums`}>
                    {formatBytesDisplay(item.file.size)} · {isAm ? 'ለመጫን ዝግጁ' : 'Ready to upload'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className={styles.removeBtn}
                disabled={disabled}
                onClick={() => onRemoveQueuedFile(item.localId)}
                aria-label={`${isAm ? 'አስወግድ' : 'Remove'} ${item.file.name}`}
              >
                {isAm ? 'አስወግድ' : 'Remove'}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

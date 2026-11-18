import type { ReactNode } from 'react';
import { isApiError } from '@/api/problemDetail';
import styles from './ProblemAlert.module.css';

export interface ProblemAlertProps {
  error: unknown;
  fallbackTitle?: string;
  action?: ReactNode;
}

/**
 * Renders RFC 9457 ProblemDetail responses surfacing title, detail, stable code,
 * and correlation requestId for support troubleshooting.
 */
export function ProblemAlert({
  error,
  fallbackTitle = 'Something went wrong',
  action,
}: ProblemAlertProps) {
  if (!error) {
    return null;
  }

  const isProblem = isApiError(error);
  const title = isProblem ? error.title : fallbackTitle;
  const detail = isProblem
    ? error.detail ?? error.message
    : error instanceof Error
      ? error.message
      : 'An unexpected error occurred.';
  const code = isProblem ? error.code : undefined;
  const requestId = isProblem ? error.requestId : undefined;

  return (
    <div className={styles.alert} role="alert" aria-live="polite">
      <div className={styles.body}>
        <p className={styles.title}>{title}</p>
        <p className={styles.detail}>{detail}</p>
        {(code || requestId) && (
          <p className={styles.meta}>
            {code ? <span>Code: {code}</span> : null}
            {code && requestId ? <span aria-hidden="true"> · </span> : null}
            {requestId ? <span>Ref: {requestId}</span> : null}
          </p>
        )}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}

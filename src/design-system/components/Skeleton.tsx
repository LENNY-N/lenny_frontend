import type { CSSProperties } from 'react';
import styles from './Skeleton.module.css';

export interface SkeletonProps {
  width?: string;
  height?: string;
  radius?: 'sm' | 'md' | 'lg' | 'full';
  label?: string;
}

/**
 * Accessible loading placeholder respecting prefers-reduced-motion.
 */
export function Skeleton({ width = '100%', height = '1rem', radius = 'md', label }: SkeletonProps) {
  const style: CSSProperties = { width, height };
  return (
    <div
      className={`${styles.skeleton} ${styles[radius]}`}
      style={style}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

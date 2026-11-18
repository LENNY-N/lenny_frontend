import type { HTMLAttributes, ReactNode } from 'react';
import styles from './Card.module.css';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'sm' | 'md' | 'lg';
  elevated?: boolean;
  children: ReactNode;
}

/**
 * White surface card matching Figma Web 12px radius and subtle shadow elevation.
 */
export function Card({ padding = 'md', elevated = true, className, children, ...props }: CardProps) {
  return (
    <div
      className={[
        styles.card,
        styles[padding],
        elevated ? styles.elevated : styles.bordered,
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}

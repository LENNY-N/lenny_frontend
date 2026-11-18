import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonStyleOptions {
  /** Visual hierarchy mapped to Figma LENNY button styles. */
  variant?: ButtonVariant;
  /** Spacing density (`md` meets 44px touch target). */
  size?: ButtonSize;
  /** Stretch control to 100% of container width. */
  fullWidth?: boolean;
  /** Optional extra class names. */
  className?: string;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual hierarchy mapped to Figma LENNY button styles. */
  variant?: ButtonVariant;
  /** Spacing density (`md` meets 44px touch target). */
  size?: ButtonSize;
  /** Stretch button to 100% of container width. */
  fullWidth?: boolean;
  /** Show inline loading indicator and disable duplicate submissions. */
  isLoading?: boolean;
  children: ReactNode;
}

/**
 * Returns composed button styling classes for both `<Button>` and semantic link-buttons (`<Link>`).
 */
export function getButtonClassName({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className,
}: ButtonStyleOptions = {}): string {
  return [
    styles.button,
    styles[variant],
    styles[size],
    fullWidth ? styles.fullWidth : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Accessible primary/secondary action button with Emil Kowalski press scale (`0.97`)
 * and natural ease-out transitions.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  isLoading = false,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  const classes = getButtonClassName({ variant, size, fullWidth, className });

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? <span className={styles.spinner} aria-hidden="true" /> : null}
      <span>{children}</span>
    </button>
  );
}

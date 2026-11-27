import type { ButtonHTMLAttributes } from 'react';
import {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from './button-styles';

export type { ButtonSize, ButtonStyleOptions, ButtonVariant } from './button-styles';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'default',
  loading = false,
  fullWidth = false,
  disabled,
  type,
  children,
  className,
  ...props
}: ButtonProps) {
  const classes = buttonClasses({ variant, size, fullWidth, className });

  return (
    <button type={type ?? 'submit'} disabled={disabled || loading} className={classes} {...props}>
      {loading ? (
        <span
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : null}
      <span className="inline-flex items-center gap-2">{children}</span>
    </button>
  );
}

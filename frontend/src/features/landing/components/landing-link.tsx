import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import {
  buttonClasses,
  type ButtonSize,
  type ButtonVariant,
} from '../../../components/ui/button-styles';

interface StyleProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

interface LinkButtonProps extends StyleProps {
  to: string;
  children: ReactNode;
}

/** A router link that looks like a `Button` without nesting a button in an anchor. */
export function LinkButton({ to, variant, size, className, children }: LinkButtonProps) {
  return (
    <Link to={to} className={buttonClasses({ variant, size, className })}>
      {children}
    </Link>
  );
}

interface AnchorButtonProps
  extends StyleProps,
    Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'href'> {
  href: string;
  children: ReactNode;
}

/** An in-page anchor styled like a button, used by the landing navigation. */
export function AnchorButton({ href, variant, size, className, children, ...props }: AnchorButtonProps) {
  return (
    <a href={href} className={buttonClasses({ variant, size, className })} {...props}>
      {children}
    </a>
  );
}

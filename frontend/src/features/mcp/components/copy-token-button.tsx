import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon } from '../../../assets/icons';
import { useAuthStore } from '../../auth/store/auth.store';
import { useTranslation } from '../../../i18n';

/**
 * Copies the full Authorization value for Claude Web. The token comes from
 * the signed-in session, so users never need to open browser developer tools.
 */
export function CopyTokenButton() {
  const { t } = useTranslation();
  const token = useAuthStore((state) => state.token);
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  async function copy() {
    if (!token) return;

    try {
      await navigator.clipboard.writeText(`Bearer ${token}`);
      setCopied(true);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // The Clipboard API is unavailable in insecure contexts or without permission.
    }
  }

  const label = !token ? t('mcp.tokenMissing') : copied ? t('mcp.copied') : t('mcp.copyToken');

  return (
    <button
      type="button"
      onClick={() => void copy()}
      disabled={!token}
      aria-label={label}
      className="inline-flex w-fit items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[12px] font-medium text-foreground outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
    >
      {copied ? <CheckIcon width={14} height={14} /> : <CopyIcon width={14} height={14} />}
      {label}
    </button>
  );
}

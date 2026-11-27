import { useEffect, useRef, useState } from 'react';
import { CheckIcon, CopyIcon } from '../../../assets/icons';
import { useTranslation } from '../../../i18n';

interface CodeBlockProps {
  code: string;
  /** Short label announced to assistive technology. */
  label?: string;
}

/**
 * A read-only terminal snippet with one-click copy. Used by the MCP setup page
 * so users can paste the exact config and commands without retyping them.
 */
export function CodeBlock({ code, label }: CodeBlockProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // The Clipboard API is unavailable in insecure contexts or without permission.
    }
  }

  const buttonLabel = copied ? t('mcp.copied') : t('mcp.copy');

  return (
    <div className="relative overflow-hidden rounded-lg border border-sidebar-border bg-sidebar text-sidebar-foreground shadow-sm">
      <pre
        aria-label={label ?? t('mcp.snippetLabel')}
        className="overflow-x-auto p-3 pe-24 text-[12px] leading-relaxed"
      >
        <code>{code}</code>
      </pre>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={buttonLabel}
        title={buttonLabel}
        className="absolute end-2 top-2 inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px] font-medium outline-none transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/40"
      >
        {copied ? <CheckIcon width={13} height={13} /> : <CopyIcon width={13} height={13} />}
        {buttonLabel}
      </button>
    </div>
  );
}

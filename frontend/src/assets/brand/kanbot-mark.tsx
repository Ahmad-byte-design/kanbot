interface KanbotMarkProps {
  width?: number;
  height?: number;
  className?: string;
}

/** The product mark as a compact SVG, used by the theme switcher. */
export function KanbotMark({ width = 16, height = 16, className }: KanbotMarkProps) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="512" height="512" rx="112" fill="#4F46E5" />
      <circle cx="256" cy="94" r="26" fill="#22C55E" />
      <rect x="78" y="232" width="44" height="88" rx="16" fill="white" />
      <rect x="390" y="232" width="44" height="88" rx="16" fill="white" />
      <rect x="104" y="148" width="304" height="252" rx="68" fill="white" />
      <rect x="144" y="190" width="224" height="168" rx="40" fill="#4F46E5" />
      <rect x="176" y="220" width="40" height="108" rx="12" fill="white" />
      <rect x="236" y="220" width="40" height="76" rx="12" fill="white" />
      <rect x="296" y="220" width="40" height="46" rx="12" fill="#22C55E" />
    </svg>
  );
}

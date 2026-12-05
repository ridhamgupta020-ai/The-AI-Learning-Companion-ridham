interface MentoraMarkProps {
  size?: number;
  className?: string;
}

export function MentoraMark({ size = 24, className = '' }: MentoraMarkProps) {
  // Original halving-interval geometric mark representing Binary Search range splitting
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="1.5"
        y="1.5"
        width="25"
        height="25"
        rx="6"
        stroke="#202123"
        strokeWidth="1.75"
        fill="#FFFFFF"
      />
      <line
        x1="14"
        y1="5.5"
        x2="14"
        y2="22.5"
        stroke="#10A37F"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="6" y="10.5" width="4.5" height="7" rx="1.2" fill="#202123" />
      <rect x="17.5" y="10.5" width="4.5" height="7" rx="1.2" fill="#D1D5DB" />
    </svg>
  );
}

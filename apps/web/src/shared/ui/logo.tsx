/**
 * The app's mark from the design: bars of a clean-energy forecast. Its colours are fixed, the same
 * in every theme and mode. Decorative: the link or heading around it carries the name.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true" className={className}>
      <rect width="36" height="36" rx="10" fill="#15171C" />
      <rect
        x=".5"
        y=".5"
        width="35"
        height="35"
        rx="9.5"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity=".12"
      />
      <rect x="4.2" y="19" width="3.6" height="8" rx="1.8" fill="#2F5F56" />
      <rect x="10.2" y="15" width="3.6" height="12" rx="1.8" fill="#2F9C85" />
      <rect x="16.2" y="9" width="3.6" height="18" rx="1.8" fill="#D4F75A" />
      <rect x="22.2" y="14" width="3.6" height="13" rx="1.8" fill="#2F9C85" />
      <rect x="28.2" y="18" width="3.6" height="9" rx="1.8" fill="#2F5F56" />
    </svg>
  );
}

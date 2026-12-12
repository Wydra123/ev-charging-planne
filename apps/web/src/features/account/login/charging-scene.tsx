import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';

/** Spinning blades around the hub; the invisible circle centres the box they turn in. */
function Turbine({
  x,
  y,
  mast,
  radius,
  blade,
  seconds,
}: {
  x: number;
  y: number;
  /** Height of the mast. */
  mast: number;
  radius: number;
  /** SVG path of one blade; the other two are the same, turned by 120°. */
  blade: string;
  seconds: '2.4s' | '3.2s' | '4s';
}) {
  // The front turbine is drawn a little heavier, as in the design.
  const large = radius > 50;
  return (
    <g transform={`translate(${x} ${y})`}>
      <line
        x1="0"
        y1="0"
        x2="0"
        y2={mast}
        stroke="#A2A7B0"
        strokeWidth={large ? 4 : 3.5}
        strokeLinecap="round"
      />
      <g
        className={cn(
          'origin-center animate-turbine [transform-box:fill-box]',
          // Full class names, so Tailwind finds them: each turbine turns at its own speed.
          {
            '2.4s': '[animation-duration:2.4s]',
            '3.2s': '[animation-duration:3.2s]',
            '4s': '[animation-duration:4s]',
          }[seconds],
        )}
      >
        <circle r={radius} fill="none" />
        <path d={blade} fill="#EDEFF2" />
        <path d={blade} fill="#EDEFF2" transform="rotate(120)" />
        <path d={blade} fill="#EDEFF2" transform="rotate(240)" />
      </g>
      <circle r={large ? 6 : 5} className="fill-hero-accent" />
    </g>
  );
}

/**
 * The sign-in screen's picture from the design: wind turbines and the sun feed a charger with a
 * car plugged in. The colours are the picture's own, the lime parts follow the theme's accent.
 */
export function ChargingScene({ className }: { className?: string }) {
  const { t } = useTranslation();

  return (
    <svg viewBox="0 0 560 330" role="img" aria-label={t('login.scene')} className={className}>
      <circle
        cx="470"
        cy="70"
        r="44"
        fill="none"
        stroke="#F2C14E"
        strokeWidth="2"
        className="origin-center animate-ripple [transform-box:fill-box]"
      />
      <circle cx="470" cy="70" r="28" fill="#F2C14E" />
      <path d="M0 262 Q 90 214 180 248 T 360 244 T 560 236 L560 330 L0 330 Z" fill="#1E2229" />
      <Turbine
        x={80}
        y={120}
        mast={128}
        radius={54}
        blade="M0 0 L-4 -48 Q0 -54 4 -48 Z"
        seconds="3.2s"
      />
      <Turbine
        x={176}
        y={150}
        mast={96}
        radius={42}
        blade="M0 0 L-3 -38 Q0 -42 3 -38 Z"
        seconds="2.4s"
      />
      <Turbine
        x={262}
        y={136}
        mast={108}
        radius={46}
        blade="M0 0 L-3.5 -42 Q0 -47 3.5 -42 Z"
        seconds="4s"
      />
      <path
        d="M80 250 Q 180 276 262 246 T 396 262"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="4 12"
        className="animate-flow stroke-hero-accent"
      />
      <rect x="380" y="262" width="180" height="4" rx="2" fill="#2A2E36" />
      <rect
        x="390"
        y="190"
        width="30"
        height="72"
        rx="8"
        fill="#252A31"
        stroke="#3A3F48"
        strokeWidth="2"
      />
      <rect
        x="397"
        y="200"
        width="16"
        height="11"
        rx="3"
        className="animate-glow fill-hero-accent"
      />
      <path
        d="M420 226 C 434 246, 430 246, 444 236"
        fill="none"
        stroke="#EDEFF2"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g transform="translate(436 214) scale(.72)">
        <path
          d="M0 48 Q0 36 12 34 L34 30 Q48 12 70 10 L104 10 Q122 10 134 28 L150 32 Q160 34 160 46 L160 54 Q160 58 156 58 L4 58 Q0 58 0 54 Z"
          className="fill-hero-accent"
        />
        <path d="M44 30 Q55 17 70 17 L98 17 Q110 17 120 30 Z" fill="#0E1013" />
        <rect x="150" y="38" width="8" height="6" rx="2" fill="#FFF6C9" />
        <circle cx="36" cy="58" r="12" fill="#0E1013" stroke="#EDEFF2" strokeWidth="3" />
        <circle cx="126" cy="58" r="12" fill="#0E1013" stroke="#EDEFF2" strokeWidth="3" />
      </g>
      <g transform="translate(476 178)">
        <rect width="44" height="20" rx="5" fill="none" stroke="#EDEFF2" strokeWidth="2" />
        <rect x="44" y="6" width="4" height="8" rx="1.5" fill="#EDEFF2" />
        <rect
          x="4"
          y="4"
          width="30"
          height="12"
          rx="2.5"
          className="animate-glow fill-hero-accent"
        />
      </g>
    </svg>
  );
}

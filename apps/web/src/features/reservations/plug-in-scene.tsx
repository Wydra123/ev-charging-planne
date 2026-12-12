import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';

/**
 * The steps of the design's animation: 0 the car waits, 1 the cable goes in, 2 connected (the car
 * lights up), 3 ready, with energy running along the cable.
 */
export type PlugInPhase = 0 | 1 | 2 | 3;

export const PLUGGED_IN: PlugInPhase = 3;

// When each next phase begins, in milliseconds after the screen opens, as in the design.
const PHASE_AT = [800, 1800, 2500] as const;

/**
 * The phase of the animation, played once from the start; `play: false` (less motion asked for, a
 * reservation that has ended) gives `still` at once.
 */
export function usePlugInPhase(play: boolean, still: PlugInPhase): PlugInPhase {
  const [phase, setPhase] = useState<PlugInPhase>(0);
  useEffect(() => {
    if (!play) {
      return;
    }
    const timers = PHASE_AT.map((ms, index) =>
      setTimeout(() => setPhase((index + 1) as PlugInPhase), ms),
    );
    return () => timers.forEach(clearTimeout);
  }, [play]);
  return play ? phase : still;
}

// The picture's own colours, the same in every theme (as on the sign-in screen); the lime parts
// follow the theme's accent.
const PAINT = {
  pill: '#252A31',
  off: '#3A3F48',
  dim: '#A2A7B0',
  light: '#EDEFF2',
  sun: '#F2C14E',
  beam: '#FFF6C9',
  car: '#4A4E56',
  window: '#0E1013',
  road: '#2A2E36',
} as const;

// The cable from the charger's socket to the car's.
const CABLE = 'M190 214 C 260 330, 440 330, 532 236';

// The energy running along the cable: the accent, then the colours of the mix's clean fuels.
const DOTS = ['', '#2456E6', '#7A5AF0', '#138A72', '#4BB3E6'] as const;

interface PlugInSceneProps {
  phase: PlugInPhase;
  chargerCode: string;
  /** What the pill above the picture says, e.g. „Połączono · energia popłynie o 03:00”. */
  status: string;
  /** The last step, e.g. „Ładowanie 03:00–06:00”. */
  chargingStep: string;
  /** Energy runs along the cable once plugged in; not when less motion is asked for. */
  flowing: boolean;
}

/**
 * The picture of the design `Ladowanie`: a wind turbine and a charger, a car that gets plugged in
 * and lights up, and the three steps of the reservation under it.
 */
export function PlugInScene({
  phase,
  chargerCode,
  status,
  chargingStep,
  flowing,
}: PlugInSceneProps) {
  const { t } = useTranslation();
  const connected = phase >= 2;
  const steps = [
    { label: t('confirmed.steps.reservation'), done: true },
    { label: t('confirmed.steps.plugIn'), done: connected },
    { label: chargingStep, done: phase >= 3 },
  ];
  const battery =
    phase >= 3
      ? t('confirmed.battery.ready')
      : connected
        ? t('confirmed.battery.connected')
        : t('confirmed.battery.waiting');

  return (
    <div className="flex min-w-0 flex-[2_1_640px] flex-col justify-between gap-4 rounded-2xl bg-hero p-6 text-hero-ink">
      <p
        aria-live="polite"
        className="inline-flex items-center gap-2.5 self-start rounded-full px-3.5 py-1.5 text-sm font-semibold"
        style={{ background: PAINT.pill }}
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-2.5 shrink-0 rounded-full transition-colors duration-400',
            connected ? 'bg-hero-accent' : 'bg-[#F2C14E]',
          )}
        />
        {status}
      </p>

      <svg
        viewBox="0 0 900 340"
        role="img"
        aria-label={t('confirmed.scene', { code: chargerCode })}
        className="h-auto w-full"
      >
        <circle cx="840" cy="56" r="22" fill={PAINT.sun} />
        <circle
          cx="840"
          cy="56"
          r="22"
          fill="none"
          stroke={PAINT.sun}
          strokeWidth="2"
          className="origin-center animate-ring [animation-duration:3s] [transform-box:fill-box]"
        />
        <rect x="0" y="290" width="900" height="4" rx="2" fill={PAINT.road} />

        <g transform="translate(62 96)">
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="194"
            stroke={PAINT.dim}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <g className="origin-center animate-turbine [animation-duration:2.6s] [transform-box:fill-box]">
            <circle r="56" fill="none" />
            <path d="M0 0 L-5 -50 Q0 -57 5 -50 Z" fill={PAINT.light} />
            <path d="M0 0 L-5 -50 Q0 -57 5 -50 Z" fill={PAINT.light} transform="rotate(120)" />
            <path d="M0 0 L-5 -50 Q0 -57 5 -50 Z" fill={PAINT.light} transform="rotate(240)" />
          </g>
          <circle r="7" className="fill-hero-accent" />
        </g>
        <path
          d="M62 288 Q 96 300 130 272"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="4 12"
          className="animate-flow stroke-hero-accent"
        />

        <rect
          x="130"
          y="130"
          width="60"
          height="160"
          rx="14"
          fill={PAINT.pill}
          stroke={PAINT.off}
          strokeWidth="2"
        />
        <rect
          x="142"
          y="148"
          width="36"
          height="26"
          rx="5"
          className={cn(
            'transition-[fill] duration-500',
            connected ? 'fill-hero-accent' : 'fill-[#3A3F48]',
          )}
        />
        <text
          x="160"
          y="200"
          textAnchor="middle"
          fontFamily="Geist Mono, monospace"
          fontSize="11"
          fill={PAINT.dim}
        >
          {chargerCode}
        </text>

        <path d={CABLE} fill="none" stroke={PAINT.off} strokeWidth="6" strokeLinecap="round" />
        <path
          d={CABLE}
          pathLength={100}
          fill="none"
          stroke={PAINT.light}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="100"
          className="transition-[stroke-dashoffset] duration-900 ease-in-out"
          style={{ strokeDashoffset: phase >= 1 ? 0 : 100 }}
        />
        <rect
          x="518"
          y="226"
          width="16"
          height="20"
          rx="4"
          fill={PAINT.light}
          className="transition-opacity delay-700 duration-300"
          style={{ opacity: phase >= 1 ? 1 : 0 }}
        />

        {flowing && phase >= 3 && (
          <g>
            {DOTS.map((color, index) => (
              <circle
                key={index}
                r="5"
                fill={color || undefined}
                className={color ? undefined : 'fill-hero-accent'}
              >
                <animateMotion
                  dur="1.5s"
                  repeatCount="indefinite"
                  begin={`${index * 0.3}s`}
                  path={CABLE}
                />
              </circle>
            ))}
          </g>
        )}

        <ellipse
          cx="680"
          cy="292"
          rx="176"
          ry="12"
          // The glow pulses only once there is a glow: the animation would override the opacity.
          className={cn(
            'fill-hero-accent transition-opacity duration-600',
            connected && 'animate-breathe',
          )}
          style={{ opacity: connected ? 0.3 : 0 }}
        />
        <polygon
          points="836,226 900,206 900,262"
          fill={PAINT.beam}
          className="transition-opacity duration-600"
          style={{ opacity: connected ? 0.22 : 0 }}
        />
        <g transform="translate(520 150) scale(2)">
          <path
            d="M0 48 Q0 36 12 34 L34 30 Q48 12 70 10 L104 10 Q122 10 134 28 L150 32 Q160 34 160 46 L160 54 Q160 58 156 58 L4 58 Q0 58 0 54 Z"
            className={cn(
              'transition-[fill] duration-700',
              connected ? 'fill-hero-accent' : 'fill-[#4A4E56]',
            )}
          />
          <path d="M44 30 Q55 17 70 17 L98 17 Q110 17 120 30 Z" fill={PAINT.window} />
          <path d="M82 17 L82 30" stroke={connected ? '#15171C' : PAINT.off} strokeWidth="1.5" />
          <rect
            x="150"
            y="38"
            width="8"
            height="6"
            rx="2"
            fill={connected ? PAINT.beam : PAINT.road}
            className="transition-[fill] duration-400"
          />
          <circle cx="36" cy="58" r="12" fill={PAINT.window} stroke={PAINT.light} strokeWidth="3" />
          <circle
            cx="126"
            cy="58"
            r="12"
            fill={PAINT.window}
            stroke={PAINT.light}
            strokeWidth="3"
          />
        </g>
        {/* The spark as the plug goes in; only then, as the ring animation sets its own opacity. */}
        {phase === 2 && (
          <circle
            cx="534"
            cy="236"
            r="10"
            fill={PAINT.beam}
            className="origin-center animate-ring [transform-box:fill-box]"
          />
        )}

        <g transform="translate(632 92)">
          <text
            x="51"
            y="-12"
            textAnchor="middle"
            fontFamily="Geist, sans-serif"
            fontSize="13"
            fontWeight="600"
            fill="#C4C8CF"
          >
            {battery}
          </text>
          <rect width="96" height="36" rx="9" fill="none" stroke={PAINT.light} strokeWidth="2" />
          <rect x="96" y="11" width="6" height="14" rx="2" fill={PAINT.light} />
          <rect
            x="6"
            y="6"
            width="84"
            height="24"
            rx="5"
            className="origin-left fill-hero-accent transition-transform duration-1600 ease-out [transform-box:fill-box]"
            style={{ transform: `scaleX(${phase >= 3 ? 1 : connected ? 0.25 : 0})` }}
          />
        </g>
      </svg>

      <ol className="grid grid-cols-3 gap-2.5">
        {steps.map((step) => (
          <li key={step.label} className="flex flex-col gap-1.5 text-[13px]">
            <span
              aria-hidden="true"
              className={cn(
                'h-1 rounded-full transition-colors duration-500',
                step.done ? 'bg-hero-accent' : 'bg-[#3A3F48]',
              )}
            />
            <span
              className={cn(
                'font-semibold transition-colors duration-500',
                step.done ? 'text-hero-ink' : 'text-[#A2A7B0]',
              )}
            >
              {step.label}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

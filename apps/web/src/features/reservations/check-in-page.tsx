import {
  type Charger,
  CHECK_IN_MAX_DISTANCE_M,
  CHECK_IN_WINDOW_MIN,
  distanceKm,
  type LatLng,
  NO_SHOW_BLOCK_DAYS,
  NO_SHOW_LIMIT,
  NO_SHOW_PERIOD_DAYS,
  type Reservation,
  reservationNumber,
} from '@ev/shared';
import { Check, ChevronLeft, MapPin, Zap } from 'lucide-react';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useNow } from '@/features/energy/use-now';
import { type Format, useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';
import { useDocumentTitle } from '@/shared/ui/use-document-title';

import { type CheckInStage, checkInProgress, checkInStage, checkInWindow } from './check-in';
import { type CheckInProblem, checkInProblem } from './check-in-problem';
import { ReservationGate } from './reservation-gate';
import { termIn } from './term-in';
import { currentPosition, LocationError, useCheckIn } from './use-check-in';
import { useChargers } from './use-chargers';

const CODE_LENGTH = 4;

type Translate = TFunction;

/** How arrival was confirmed on this screen, for the line under „Przybycie potwierdzone”. */
type How = { kind: 'location'; distanceM: number | null } | { kind: 'code' };

/**
 * `/reservations/:id/check-in` according to the designs `Checkin` and `MobileCheckin` (D-149):
 * from 15 min before the start to 15 min after it the driver confirms arrival with the location
 * (≤ 150 m) or the code on the charger's screen; without it the reservation becomes a no-show.
 */
export function CheckInPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('checkIn.title'));
  return (
    <ReservationGate>{(reservation) => <CheckIn reservation={reservation} />}</ReservationGate>
  );
}

function CheckIn({ reservation }: { reservation: Reservation }) {
  const { t } = useTranslation();
  const format = useFormat();
  // Ticks every minute: the window opens, counts down and closes on its own.
  const now = useNow();
  // Only for the power and, after the location, the distance; the screen works without them.
  const chargers = useChargers();
  const charger = chargers.data?.find((item) => item.id === reservation.charger.id);
  // Set before each attempt; shown only once the reservation is confirmed.
  const [how, setHow] = useState<How>();

  const stage = checkInStage(reservation, now);
  const { closesAt } = checkInWindow(reservation.start);
  const time = ukTime(format);

  return (
    <div className="flex flex-col gap-5.5">
      <Link
        to="/reservations"
        className="inline-flex min-h-10 items-center gap-1.5 self-start text-sm font-semibold text-muted-foreground hover:text-ink"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        {t('checkIn.back')}
      </Link>
      <div className="flex flex-col gap-2">
        <p className="font-mono text-[13px] tracking-[0.06em] text-muted-foreground uppercase">
          {t('checkIn.now', { time: time(now) })}
        </p>
        <h1 className="font-display text-[clamp(32px,6vw,48px)] leading-[1.05] font-semibold tracking-[-0.02em] text-balance">
          {t('checkIn.title')}
        </h1>
        <p className="max-w-160 text-muted-foreground">
          {t('checkIn.intro', { minutes: CHECK_IN_WINDOW_MIN })}
        </p>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <ReservationCard reservation={reservation} charger={charger} stage={stage} now={now} />
        <section
          aria-label={t('checkIn.panel')}
          className="flex min-w-0 flex-[1_1_400px] flex-col gap-3"
        >
          {stage.kind === 'open' ? (
            <Confirm reservation={reservation} charger={charger} onAttempt={setHow} />
          ) : stage.kind === 'done' ? (
            <Confirmed reservation={reservation} at={stage.at} how={how} />
          ) : (
            <Outcome stage={stage} reservation={reservation} />
          )}
        </section>
      </div>

      <Rules closesAt={time(closesAt)} />
    </div>
  );
}

/** The reservation, its status and the check-in window with how much of it is gone. */
function ReservationCard({
  reservation,
  charger,
  stage,
  now,
}: {
  reservation: Reservation;
  charger: Charger | undefined;
  stage: CheckInStage;
  now: number;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const time = ukTime(format);
  const term = termIn(format, reservation.start, reservation.end, UK_TIME_ZONE);
  const { opensAt, closesAt } = checkInWindow(reservation.start);

  const status = {
    early: { text: t('checkIn.status.pending'), className: 'bg-warn-bg text-warn-ink' },
    open: { text: t('checkIn.status.pending'), className: 'bg-warn-bg text-warn-ink' },
    done: { text: t('checkIn.status.done'), className: 'bg-cta text-cta-ink' },
    closed: { text: t('checkIn.status.closed'), className: 'bg-err-bg text-err-ink' },
    noShow: { text: t('checkIn.status.noShow'), className: 'bg-err-bg text-err-ink' },
    cancelled: { text: t('checkIn.status.cancelled'), className: 'bg-chip text-muted-foreground' },
  }[stage.kind];

  const progress =
    stage.kind === 'done'
      ? checkInProgress(reservation.start, Date.parse(stage.at))
      : checkInProgress(reservation.start, now);
  const windowText =
    stage.kind === 'early'
      ? t('checkIn.window.early', { time: time(opensAt) })
      : stage.kind === 'open'
        ? t('checkIn.window.open', { minutes: stage.minutesLeft })
        : stage.kind === 'done'
          ? t('checkIn.window.done', { time: time(stage.at) })
          : t('checkIn.window.over', { time: time(closesAt) });

  return (
    <section
      aria-label={t('checkIn.reservation')}
      className="flex min-w-0 flex-[1_1_340px] flex-col gap-3.5 rounded-2xl border border-line bg-surface p-5.5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1.5">
        <span className="font-display text-[40px] leading-[1.05] font-semibold tabular-nums">
          {t('checkIn.time', { from: term.from, to: term.to })}
        </span>
        <span
          role="status"
          className={cn(
            'rounded-full px-2.5 py-0.75 text-[13px] font-bold transition-colors',
            status.className,
          )}
        >
          {status.text}
        </span>
      </div>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-2 text-[15px]">
        <dt className="text-muted-foreground">{t('checkIn.charger')}</dt>
        <dd className="font-semibold">
          {t('checkIn.chargerValue', reservation.charger)}{' '}
          <span className="font-normal text-muted-foreground">
            {charger
              ? t('checkIn.chargerDetails', {
                  code: reservation.charger.code,
                  power: format.number(charger.powerKw),
                })
              : t('checkIn.chargerDetailsNoPower', { code: reservation.charger.code })}
          </span>
        </dd>
        <dt className="text-muted-foreground">{t('checkIn.day')}</dt>
        <dd className="font-semibold">
          {format.dateTime(reservation.start, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            timeZone: UK_TIME_ZONE,
          })}
        </dd>
        <dt className="text-muted-foreground">{t('checkIn.number')}</dt>
        <dd className="font-mono">{reservationNumber(reservation.id)}</dd>
      </dl>
      {stage.kind !== 'cancelled' && (
        <div>
          <div className="flex justify-between gap-3 text-[13px] text-muted-foreground">
            <span>{t('checkIn.window.from', { time: time(opensAt) })}</span>
            <span>{t('checkIn.window.to', { time: time(closesAt) })}</span>
          </div>
          <div
            aria-hidden="true"
            className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-chip"
          >
            <span
              className={cn(
                'absolute inset-y-0 left-0 rounded-full transition-colors',
                stage.kind === 'done'
                  ? 'bg-clean'
                  : stage.kind === 'closed' || stage.kind === 'noShow'
                    ? 'bg-err-ink'
                    : 'bg-warn-ink',
              )}
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <p className="mt-2 text-[13px] text-muted-foreground">{windowText}</p>
        </div>
      )}
    </section>
  );
}

/** The steps of the design while the window is open: location, too far, or the charger's code. */
function Confirm({
  reservation,
  charger,
  onAttempt,
}: {
  reservation: Reservation;
  charger: Charger | undefined;
  onAttempt: (how: How) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const checkIn = useCheckIn(reservation.id);
  const [step, setStep] = useState<'idle' | 'locating' | 'far' | 'code'>('idle');
  const [problem, setProblem] = useState<CheckInProblem>();
  const [code, setCode] = useState('');
  // Five wrong codes: the API takes no more for this reservation (D-197).
  const [codeLocked, setCodeLocked] = useState(false);
  const [shaking, setShaking] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);
  const messageId = useId();

  const locate = async () => {
    setProblem(undefined);
    setStep('locating');
    let position: LatLng;
    try {
      position = await currentPosition();
    } catch (error) {
      setStep('idle');
      setProblem({
        kind:
          error instanceof LocationError && error.reason === 'denied'
            ? 'locationDenied'
            : 'locationUnavailable',
      });
      return;
    }
    onAttempt({ kind: 'location', distanceM: charger ? metresBetween(position, charger) : null });
    checkIn.mutate(
      { location: position },
      {
        onError: (error) => {
          const found = checkInProblem(error);
          setProblem(found);
          setStep(found.kind === 'tooFar' ? 'far' : 'idle');
        },
      },
    );
  };

  const toCode = () => {
    setProblem(undefined);
    setCode('');
    setStep('code');
  };

  const submitCode = (event: FormEvent) => {
    event.preventDefault();
    if (code.length !== CODE_LENGTH || checkIn.isPending || codeLocked) {
      return;
    }
    setProblem(undefined);
    onAttempt({ kind: 'code' });
    checkIn.mutate(
      { code },
      {
        onError: (error) => {
          const found = checkInProblem(error);
          setProblem(found);
          setCode('');
          if (found.kind === 'wrongCode') {
            setShaking(true);
            codeInput.current?.focus();
          }
          if (found.kind === 'tooManyAttempts') {
            setCodeLocked(true);
          }
        },
      },
    );
  };

  if (step === 'locating') {
    return (
      <div
        role="status"
        className="flex min-h-55 flex-col items-center justify-center gap-3.5 rounded-2xl border border-line bg-surface p-5.5"
      >
        <span aria-hidden="true" className="relative size-13">
          <span className="absolute inset-3.5 rounded-full bg-ring" />
          <span className="absolute inset-3.5 animate-ring rounded-full bg-ring" />
        </span>
        <span className="font-semibold">{t('checkIn.locating')}</span>
      </div>
    );
  }

  if (step === 'far') {
    const distanceM = problem?.kind === 'tooFar' ? problem.distanceM : null;
    return (
      <>
        <div
          role="alert"
          className="flex animate-appear flex-col gap-1 rounded-[18px] border border-err-bd bg-err-bg p-4.5 text-err-ink"
        >
          <strong>
            {distanceM === null
              ? t('checkIn.far.titleUnknown')
              : t('checkIn.far.title', { distance: distanceText(distanceM, format, t) })}
          </strong>
          <span className="text-sm">{t('checkIn.far.text')}</span>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="primary"
            className="min-h-13 flex-[1_1_200px] rounded-[14px]"
            onClick={toCode}
          >
            {t('checkIn.far.toCode')}
          </Button>
          <Button
            variant="outline"
            className="min-h-13 flex-[1_1_200px] rounded-[14px] border-field"
            onClick={() => void locate()}
          >
            {t('checkIn.far.retry')}
          </Button>
        </div>
      </>
    );
  }

  if (step === 'code') {
    const ready = code.length === CODE_LENGTH && !checkIn.isPending && !codeLocked;
    const wrong = problem?.kind === 'wrongCode';
    return (
      <form
        noValidate
        onSubmit={submitCode}
        className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5.5"
      >
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden="true"
            className="flex h-20 w-17 flex-none flex-col items-center justify-center gap-1.25 rounded-xl bg-hero"
          >
            <span className="rounded-[5px] bg-cta px-1.75 py-0.75 font-mono text-[13px] font-semibold text-cta-ink">
              ••••
            </span>
            <span className="h-0.75 w-5 rounded-xs bg-hero-ink/20" />
          </span>
          <p className="text-sm">
            <Trans
              i18nKey="checkIn.code.hint"
              values={{ code: reservation.charger.code }}
              components={{ strong: <strong /> }}
            />
          </p>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t('checkIn.code.label')}
          <input
            ref={codeInput}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={CODE_LENGTH}
            placeholder="••••"
            value={code}
            disabled={codeLocked}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH));
              setProblem(undefined);
            }}
            onAnimationEnd={() => setShaking(false)}
            aria-invalid={wrong}
            aria-describedby={messageId}
            className={cn(
              'min-h-15 w-full rounded-xl border-2 bg-surface text-center font-mono text-[28px] font-semibold tracking-[0.5em] text-ink disabled:opacity-50',
              wrong
                ? 'border-err-ink'
                : code.length === CODE_LENGTH
                  ? 'border-ink'
                  : 'border-field',
              shaking && 'animate-shake',
            )}
          />
        </label>
        <p
          id={messageId}
          aria-live="polite"
          className="min-h-4.5 text-[13px] font-semibold text-err-ink"
        >
          {problem && problemText(problem, t)}
        </p>
        <div className="flex flex-wrap gap-2.5">
          {/* aria-disabled, not disabled: the button stays in the tab order and says why. */}
          <Button
            type="submit"
            variant="primary"
            aria-disabled={!ready}
            className="min-h-13 flex-[1_1_200px] rounded-[14px] aria-disabled:opacity-40"
          >
            {t('checkIn.code.submit')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-13 flex-[1_1_160px] rounded-[14px] border-field"
            onClick={() => {
              setProblem(undefined);
              setStep('idle');
            }}
          >
            {t('checkIn.code.back')}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          <Trans
            i18nKey="checkIn.code.demo"
            values={{ code: reservation.charger.code }}
            components={{
              screen: (
                <Link
                  to={`/chargers/${reservation.charger.id}/screen`}
                  target="_blank"
                  rel="noopener"
                  className="font-semibold text-ink underline"
                />
              ),
            }}
          />
        </p>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5.5">
      <h2 className="font-display text-[22px] font-semibold">{t('checkIn.idle.title')}</h2>
      {problem && (
        <p
          role="alert"
          className="rounded-xl border border-err-bd bg-err-bg px-3.5 py-2.5 text-sm font-semibold text-err-ink"
        >
          {problemText(problem, t)}
        </p>
      )}
      <Button
        variant="primary"
        className="min-h-15 rounded-2xl text-[17px]"
        onClick={() => void locate()}
      >
        <MapPin aria-hidden="true" className="size-5.5" />
        {t('checkIn.idle.locate')}
      </Button>
      <p className="text-center text-[13px] text-muted-foreground">
        {t('checkIn.idle.note', { meters: CHECK_IN_MAX_DISTANCE_M })}
      </p>
      <div
        aria-hidden="true"
        className="flex items-center gap-2.5 text-[13px] text-muted-foreground"
      >
        <span className="h-px flex-1 bg-line" />
        {t('checkIn.idle.or')}
        <span className="h-px flex-1 bg-line" />
      </div>
      <Button variant="outline" className="min-h-12 rounded-[14px] border-field" onClick={toCode}>
        {t('checkIn.idle.toCode')}
      </Button>
    </div>
  );
}

/** Arrival confirmed: when and how, and the way on to the plug-in screen (D-196). */
function Confirmed({
  reservation,
  at,
  how,
}: {
  reservation: Reservation;
  at: string;
  how: How | undefined;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const time = ukTime(format);
  const heading = useRef<HTMLHeadingElement>(null);
  const confirmedHere = how !== undefined;

  // Confirmed just now: the button that was pressed is gone, so the focus moves to the outcome.
  useEffect(() => {
    if (confirmedHere) {
      heading.current?.focus();
    }
  }, [confirmedHere]);

  const values = { time: time(at), until: time(reservation.end) };
  const line =
    how?.kind === 'code'
      ? t('checkIn.ok.code', values)
      : how?.kind === 'location'
        ? how.distanceM === null
          ? t('checkIn.ok.locationNoDistance', values)
          : t('checkIn.ok.location', {
              ...values,
              distance: distanceText(how.distanceM, format, t),
            })
        : t('checkIn.ok.earlier', values);

  return (
    <>
      <div className="flex animate-appear flex-col items-center gap-2.5 rounded-2xl border border-hero bg-hero px-5.5 py-6.5 text-center text-hero-ink dark:border-line">
        <span
          aria-hidden="true"
          className="flex size-15 items-center justify-center rounded-full bg-cta text-cta-ink"
        >
          <Check className="size-7.5" strokeWidth={2.6} />
        </span>
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-display text-2xl font-semibold outline-none focus-visible:outline-3"
        >
          {t('checkIn.ok.title')}
        </h2>
        <p className="text-[15px] text-hero-ink/80">{line}</p>
      </div>
      <Button asChild size="lg" className="min-h-14 rounded-2xl">
        <Link to={`/reservations/${reservation.id}/confirmed`}>
          {t('checkIn.ok.plugIn')}
          <Zap aria-hidden="true" className="size-4.5 fill-current" />
        </Link>
      </Button>
    </>
  );
}

/** Nothing to confirm (yet): too early, too late, missed or cancelled. */
function Outcome({
  stage,
  reservation,
}: {
  stage: Exclude<CheckInStage, { kind: 'open' } | { kind: 'done' }>;
  reservation: Reservation;
}) {
  const { t } = useTranslation();
  const time = ukTime(useFormat());
  const { opensAt, closesAt } = checkInWindow(reservation.start);
  const values = { opens: time(opensAt), closes: time(closesAt), minutes: CHECK_IN_WINDOW_MIN };
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-5.5">
      <h2 className="font-display text-[22px] font-semibold">
        {t(`checkIn.outcome.${stage.kind}.title`, values)}
      </h2>
      <p className="text-muted-foreground">{t(`checkIn.outcome.${stage.kind}.text`, values)}</p>
      {stage.kind === 'cancelled' || stage.kind === 'noShow' ? (
        <Link to="/reservations/new" className="mt-1 self-start font-semibold underline">
          {t('checkIn.outcome.book')}
        </Link>
      ) : null}
    </div>
  );
}

/** Why arrival has to be confirmed (design `Checkin`): the no-show and its consequences (D-198). */
function Rules({ closesAt }: { closesAt: string }) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-wrap gap-x-7 gap-y-3.5 rounded-[18px] bg-chip px-5.5 py-4.5"
    >
      <h2 id={titleId} className="flex-[1_1_100%] font-display text-lg font-semibold">
        {t('checkIn.rules.title')}
      </h2>
      <p className="flex-[1_1_260px] text-sm">
        <Trans
          i18nKey="checkIn.rules.closing"
          values={{ time: closesAt }}
          components={{ strong: <strong /> }}
        />
      </p>
      <p className="flex-[1_1_260px] text-sm">
        <Trans
          i18nKey="checkIn.rules.limit"
          values={{ limit: NO_SHOW_LIMIT, period: NO_SHOW_PERIOD_DAYS, block: NO_SHOW_BLOCK_DAYS }}
          components={{ strong: <strong /> }}
        />
      </p>
    </section>
  );
}

/** „18:52”: times of the check-in, like all of the app's times, in UK time. */
function ukTime(format: Format) {
  return (instant: number | string) =>
    format.dateTime(new Date(instant), {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: UK_TIME_ZONE,
    });
}

/** Metres from the visitor to the charger, as the API measures them (D-186). */
function metresBetween(position: LatLng, charger: Charger): number {
  return distanceKm(position, charger) * 1000;
}

/** „40 m” to the nearest 10 m, or „2,3 km” from a kilometre on. */
function distanceText(metres: number, format: Format, t: Translate): string {
  if (metres < 1000) {
    return t('checkIn.distance.m', {
      value: format.number(Math.max(10, Math.round(metres / 10) * 10)),
    });
  }
  return t('checkIn.distance.km', {
    value: format.number(metres / 1000, { maximumFractionDigits: 1 }),
  });
}

/** What a failed attempt means for the driver, in the screen's words. */
function problemText(problem: CheckInProblem, t: Translate): string {
  switch (problem.kind) {
    case 'wrongCode':
      return problem.attemptsLeft === null
        ? t('checkIn.problem.wrongCode')
        : t('checkIn.problem.wrongCodeLeft', { attemptsLeft: problem.attemptsLeft });
    case 'tooFar':
      return t('checkIn.far.text');
    default:
      return t(`checkIn.problem.${problem.kind}`);
  }
}

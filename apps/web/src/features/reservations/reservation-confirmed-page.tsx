import { type Reservation, reservationNumber } from '@ev/shared';
import { CalendarDays } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { chargeNow } from '@/features/energy/window/charge-now';
import { useEnergySlots } from '@/features/energy/window/use-energy-slots';
import { windowShare } from '@/features/energy/window/window-share';
import { UK_TIME_ZONE } from '@/features/energy/uk-zone';
import { useNow } from '@/features/energy/use-now';
import { useFormat } from '@/i18n/format';
import { downloadFile } from '@/lib/download';
import { cn } from '@/lib/utils';
import { Button } from '@/shared/ui/button';
import { useDocumentTitle } from '@/shared/ui/use-document-title';
import { useReducedMotion } from '@/shared/ui/use-reduced-motion';

import { type ConfirmedState, confirmedState } from './confirmed-state';
import { reservationHours } from './my-reservations';
import { PLUGGED_IN, PlugInScene, usePlugInPhase } from './plug-in-scene';
import { reservationsIcs } from './reservation-export';
import { termIn } from './term-in';
import { useChargers } from './use-chargers';
import { useReservations } from './use-reservations';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * `/reservations/:id/confirmed` according to the design `Ladowanie` (D-196): where „Zarezerwuj i
 * podłącz” leads. The reservation comes from the account's list, which the booking has just
 * updated, so the screen opens at once and also works when its address is opened again later.
 */
export function ReservationConfirmedPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('confirmed.title'));
  const { id } = useParams();
  const reservations = useReservations();

  if (reservations.isPending) {
    return (
      <p role="status" className="text-muted-foreground">
        {t('confirmed.loading')}
      </p>
    );
  }
  if (reservations.isError) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-err-bd bg-err-bg px-4 py-3 font-semibold text-err-ink"
      >
        {t('confirmed.error')}
        <Button variant="outline" size="sm" onClick={() => void reservations.refetch()}>
          {t('confirmed.retry')}
        </Button>
      </div>
    );
  }
  const reservation = reservations.data.find((item) => item.id === id);
  if (!reservation) {
    return (
      <section className="flex max-w-xl flex-col items-start gap-3">
        <h1 className="font-display text-[38px] leading-[1.1] font-semibold tracking-[-0.02em]">
          {t('confirmed.notFound.title')}
        </h1>
        <p className="text-muted-foreground">{t('confirmed.notFound.text')}</p>
        <Button asChild variant="outline">
          <Link to="/reservations">{t('confirmed.list')}</Link>
        </Button>
      </section>
    );
  }
  return <Confirmed reservation={reservation} />;
}

function Confirmed({ reservation }: { reservation: Reservation }) {
  const { t } = useTranslation();
  const format = useFormat();
  const now = useNow();
  const reducedMotion = useReducedMotion();
  // Only for the power after the charger's name; the screen works without it.
  const chargers = useChargers();
  const slots = useEnergySlots();

  const state = confirmedState(reservation, now);
  const active = state.kind === 'upcoming' || state.kind === 'ongoing';
  const playing = active && !reducedMotion;
  // A cancelled or missed reservation never got plugged in.
  const missed = state.kind === 'cancelled' || state.kind === 'noShow';
  const phase = usePlugInPhase(playing, missed ? 0 : PLUGGED_IN);

  const { charger } = reservation;
  const power = chargers.data?.find((item) => item.id === charger.id)?.powerKw;
  const term = termIn(format, reservation.start, reservation.end, UK_TIME_ZONE);
  const hours = reservationHours(reservation);

  const finalStatus = {
    upcoming: t('confirmed.status.upcoming', {
      // Within a day the hour is enough, as in the design; further ahead the day comes too.
      when:
        Date.parse(reservation.start) - now < DAY_MS
          ? t('confirmed.status.at', { time: term.from })
          : t('confirmed.status.on', { day: term.day, time: term.from }),
    }),
    ongoing: t('confirmed.status.ongoing', { time: term.to }),
    ended: t('confirmed.status.ended'),
    cancelled: t('confirmed.status.cancelled'),
    noShow: t('confirmed.status.noShow'),
  }[state.kind];
  const status =
    !playing || phase === PLUGGED_IN
      ? finalStatus
      : phase === 0
        ? t('confirmed.status.connecting', { code: charger.code })
        : phase === 1
          ? t('confirmed.status.plugging')
          : t('confirmed.status.connected');

  const share =
    state.kind === 'upcoming' && slots.data
      ? windowShare(slots.data.slots, reservation.start, reservation.end)
      : undefined;
  const atOnce = slots.data && chargeNow(slots.data.slots, hours, now);
  const gain = share != null && atOnce ? share - atOnce.cleanShare : undefined;
  // The badge comes in once the car is connected, as in the design.
  const badgeShown = phase >= 2 || !playing;

  const saveIcs = () => {
    const file = reservationsIcs([reservation], now, {
      t,
      format,
      chargerOf: (chargerId) => chargers.data?.find((item) => item.id === chargerId),
    });
    downloadFile(file.name, file.content, file.type);
  };

  return (
    <section className="flex flex-wrap items-stretch gap-6">
      <PlugInScene
        phase={phase}
        chargerCode={charger.code}
        status={status}
        chargingStep={t('confirmed.steps.charging', { from: term.from, to: term.to })}
        flowing={playing}
      />

      <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-4.5 rounded-2xl border border-line bg-surface p-7">
        <span
          className={cn(
            'self-start rounded-full px-3 py-1.5 text-[13px] font-bold tracking-[0.02em] uppercase transition-[opacity,translate] duration-500',
            missed ? 'bg-chip text-ink' : 'bg-cta text-cta-ink',
            badgeShown ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0',
          )}
        >
          {state.kind === 'cancelled'
            ? t('confirmed.badge.cancelled')
            : state.kind === 'noShow'
              ? t('confirmed.badge.noShow')
              : t('confirmed.badge.confirmed')}
        </span>
        <div>
          <h1 className="font-display text-[38px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance">
            {active
              ? t('confirmed.heading.active')
              : state.kind === 'ended'
                ? t('confirmed.heading.ended')
                : state.kind === 'noShow'
                  ? t('confirmed.heading.noShow')
                  : t('confirmed.heading.cancelled')}
          </h1>
          <When state={state} until={term.to} />
        </div>

        <dl className="flex flex-col gap-3">
          <Detail label={t('confirmed.charger')}>
            {power === undefined
              ? t('confirmed.chargerValueNoPower', {
                  code: charger.code,
                  city: charger.city,
                  name: charger.name,
                })
              : t('confirmed.chargerValue', {
                  code: charger.code,
                  city: charger.city,
                  name: charger.name,
                  power,
                })}
          </Detail>
          <Detail label={t('confirmed.term')}>
            {t('confirmed.termValue', { ...term, hours })}
          </Detail>
          {share !== undefined && (
            <Detail label={t('confirmed.clean')}>
              {share === null ? (
                <span className="font-medium text-muted-foreground">
                  {t('confirmed.cleanLater')}
                </span>
              ) : (
                <span className="font-bold text-clean">
                  {format.percent(share)}
                  {gain !== undefined && (
                    <span className="font-medium text-muted-foreground">
                      {' '}
                      {t('confirmed.gain', {
                        gain: format.number(gain, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                          signDisplay: 'exceptZero',
                        }),
                      })}
                    </span>
                  )}
                </span>
              )}
            </Detail>
          )}
          <Detail label={t('confirmed.number')}>
            <span className="font-mono font-normal">{reservationNumber(reservation.id)}</span>
          </Detail>
        </dl>

        <div className="mt-auto flex flex-col gap-2.5">
          {active && (
            <Button variant="primary" className="rounded-xl" onClick={saveIcs}>
              <CalendarDays aria-hidden="true" />
              {t('confirmed.ics')}
            </Button>
          )}
          <Button asChild variant="outline" className="rounded-xl">
            <Link to="/reservations">{t('confirmed.list')}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/** „Start za 13 h 20 min”, or until when charging lasts; nothing once it is over. */
function When({ state, until }: { state: ConfirmedState; until: string }) {
  const { t } = useTranslation();
  if (state.kind === 'ongoing') {
    return (
      <p className="mt-2 text-muted-foreground">
        {t('confirmed.until')} <strong className="text-ink">{until}</strong>
      </p>
    );
  }
  if (state.kind !== 'upcoming') {
    return null;
  }
  const left =
    state.days > 0
      ? t('confirmed.duration.days', state)
      : state.hours > 0
        ? t('confirmed.duration.hours', state)
        : t('confirmed.duration.minutes', state);
  return (
    <p className="mt-2 text-muted-foreground">
      {t('confirmed.startsIn')} <strong className="text-ink">{left}</strong>
    </p>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

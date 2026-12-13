import {
  ChargingHoursSchema,
  CreateReservationRequestSchema,
  DateSchema,
  MAX_CHARGING_HOURS,
  MIN_CHARGING_HOURS,
  type Reservation,
} from '@ev/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Zap } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import type { z } from 'zod';

import { useMe } from '@/features/account/use-me';
import { useNow } from '@/features/energy/use-now';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';

import { AvailabilityCalendar } from './availability-calendar';
import { BestFreeWindowTip } from './best-free-window-tip';
import { type CarReadiness, CarReady } from './car-ready';
import { ChargerFinder } from './charger-finder';
import { ChargerList } from './charger-list';
import { ChargerMap } from './charger-map';
import { DayCalendar } from './day-calendar';
import { FreeHours } from './free-hours';
import { ReservationAlert } from './reservation-alert';
import { prefillFrom } from './reservation-link';
import { reservationProblem } from './reservation-problem';
import { ReminderChoice } from './reminder-choice';
import { ReservationSummary } from './reservation-summary';
import { bookableDays, endOf, startSlots, ukDate } from './start-slots';
import { useChargers } from './use-chargers';
import { useCreateReservation } from './use-create-reservation';
import { nearestChargers } from './nearest-chargers';
import { useGeolocation } from './use-geolocation';
import { mondayOf } from './week-calendar';

/**
 * The request of `POST /api/reservations` (shared), plus the day the start is picked from. The API
 * takes any number of hours and answers 422 for a wrong one (D-125); the form offers 1–6 only.
 */
const ReservationFormSchema = CreateReservationRequestSchema.extend({
  hours: ChargingHoursSchema,
  date: DateSchema,
});

type ReservationFormSchema = typeof ReservationFormSchema;

/** Refusals that are about the term itself: the car stays grey until another one is picked. */
const TERM_REFUSALS: ReadonlySet<ReturnType<typeof reservationProblem>['kind']> = new Set([
  'slotTaken',
  'past',
  'tooFar',
  'invalidTerm',
]);

const HOUR_OPTIONS = Array.from(
  { length: MAX_CHARGING_HOURS - MIN_CHARGING_HOURS + 1 },
  (_, index) => MIN_CHARGING_HOURS + index,
);

/**
 * „Nowa rezerwacja”: charger, day, length and start, in UK time like the chargers' own clocks;
 * the summary adds the visitor's time when it differs (D-32). The form repeats the API's rules
 * only for convenience (D-21): what the API refuses is explained by its code (D-31). Beside it,
 * the availability calendar shows the week of the picked day and fills a free hour in.
 */
export function ReservationForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const now = useNow();
  const [params] = useSearchParams();
  // A link (e.g. „Zarezerwuj to okno”) fills the form in once, when it opens.
  const [prefill] = useState(() => prefillFrom(params, now));
  const chargers = useChargers();
  const create = useCreateReservation();
  const geolocation = useGeolocation();
  // RequireSession opens this page only once the account is known.
  const { data: me } = useMe();

  // Typed by the schema, not by the first values: a link may leave the hours out.
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitted },
  } = useForm<z.input<ReservationFormSchema>, unknown, z.output<ReservationFormSchema>>({
    resolver: zodResolver(ReservationFormSchema),
    defaultValues: {
      chargerId: '',
      date: prefill.date,
      start: prefill.start,
      hours: prefill.hours,
      remind: true,
    },
  });
  const [chargerId, date, hours, start, remind] = useWatch({
    control,
    name: ['chargerId', 'date', 'hours', 'start', 'remind'],
  });

  const located = geolocation.state.status === 'on' ? geolocation.state : undefined;
  // Sorted in the browser: the location never leaves the device (D-188).
  const nearest = useMemo(
    () => (chargers.data && located ? nearestChargers(chargers.data, located.position) : undefined),
    [chargers.data, located],
  );
  const nearestCharger = nearest?.chargers[0];

  // Once a location in the UK is found, the nearest charger is picked, unless one already is.
  const autoPicked = useRef(false);
  useEffect(() => {
    if (!located) {
      autoPicked.current = false;
      return;
    }
    if (autoPicked.current || !located.inUk || !nearestCharger) {
      return;
    }
    autoPicked.current = true;
    if (!getValues('chargerId')) {
      setValue('chargerId', nearestCharger.id, { shouldValidate: isSubmitted });
    }
  }, [located, nearestCharger, getValues, setValue, isSubmitted]);

  const bookable = bookableDays(now);
  const slots = date ? startSlots(date, now) : [];
  const slot = slots.find((option) => option.start === start);
  const charger = chargers.data?.find((option) => option.id === chargerId);
  const complete = Boolean(charger && date && hours && slot);
  // Until a length is picked, the calendar shows the first hour of the term. Memoized, like
  // `pickHour`, so the calendar (168 hours) re-renders only when its own data changes.
  const selectedStart = slot?.start;
  const selected = useMemo(
    () =>
      selectedStart === undefined
        ? undefined
        : { start: selectedStart, end: endOf(selectedStart, hours ?? 1) },
    [selectedStart, hours],
  );
  const [week, setWeek] = useState(() => mondayOf(prefill.date || ukDate(now)));
  // A new pick answers the last refusal, so its message goes.
  const { reset: resetCreate } = create;
  const forgetRefusal = resetCreate;

  const pickDate = (next: string) => {
    // The picked time stays on the new day, if a reservation can start then.
    const sameTime = startSlots(next, now).find(
      (option) => option.available && option.label === slot?.label,
    );
    setValue('date', next, { shouldValidate: isSubmitted });
    setValue('start', sameTime?.start ?? '', { shouldValidate: isSubmitted });
    setWeek(mondayOf(next));
    forgetRefusal();
  };

  /** A free hour clicked in the calendar becomes the day and the start; the length stays. */
  const pickHour = useCallback(
    (instant: string) => {
      const day = ukDate(instant);
      const hour = startSlots(day, now).find((option) => option.start === instant);
      setValue('date', day, { shouldValidate: isSubmitted });
      setValue('start', hour?.start ?? '', { shouldValidate: isSubmitted });
      resetCreate();
    },
    [now, isSubmitted, setValue, resetCreate],
  );

  /** „Użyj” on the cleanest free window: its day and start, and the calendar shows its week. */
  const takeWindow = (instant: string) => {
    // The form's starts are written by `toISOString`; any other spelling of the instant would
    // match none of them.
    pickHour(new Date(instant).toISOString());
    setWeek(mondayOf(ukDate(instant)));
  };

  /** A pin on the map picks its charger, as its card in the list would. */
  const pickCharger = (id: string) => {
    setValue('chargerId', id, { shouldValidate: isSubmitted });
    forgetRefusal();
  };

  // „Zarezerwuj i podłącz” leads to the confirmation with the plug-in animation (D-196).
  const confirm = (reservation: Reservation) =>
    void navigate(`/reservations/${reservation.id}/confirmed`);

  const onSubmit = handleSubmit((values) => {
    if (create.isPending) {
      return;
    }
    create.mutate(
      {
        chargerId: values.chargerId,
        start: values.start,
        hours: values.hours,
        remind: values.remind,
      },
      {
        onSuccess: confirm,
        onError: (error) => {
          if (reservationProblem(error).kind === 'chargerGone') {
            setValue('chargerId', '');
          }
        },
      },
    );
  });

  const chargerField = register('chargerId', { onChange: forgetRefusal });
  // A refusal of the term holds until the visitor picks again (`forgetRefusal`).
  const termRefused = create.isError && TERM_REFUSALS.has(reservationProblem(create.error).kind);
  const readiness: CarReadiness = !complete ? 'waiting' : termRefused ? 'blocked' : 'ready';

  return (
    <div className="flex flex-wrap items-start gap-6">
      <form
        noValidate
        aria-label={t('reservation.form')}
        onSubmit={(event) => void onSubmit(event)}
        className="flex min-w-0 flex-[1_1_400px] flex-col gap-5.5 rounded-[18px] border border-line bg-surface p-6"
      >
        {prefill.startUnavailable && !start && (
          <p role="status" className="rounded-xl bg-warn-bg px-3.5 py-3 text-sm text-warn-ink">
            {t('reservation.prefill.unavailable')}
          </p>
        )}
        <Fieldset
          legend={t('reservation.charger.legend')}
          error={errors.chargerId && t('reservation.errors.charger')}
        >
          {chargers.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t('reservation.charger.loading')}
            </p>
          ) : chargers.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-err-bd bg-err-bg px-4 py-3 text-sm font-semibold text-err-ink"
            >
              {t('reservation.charger.error')}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void chargers.refetch()}
              >
                {t('reservation.charger.retry')}
              </Button>
            </div>
          ) : chargers.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('reservation.charger.empty')}</p>
          ) : (
            <>
              <ChargerFinder
                location={geolocation.state}
                nearest={
                  nearestCharger && {
                    city: nearestCharger.city,
                    km: nearest.km.get(nearestCharger.id) ?? 0,
                  }
                }
                onLocate={geolocation.locate}
                onTurnOff={geolocation.turnOff}
                map={
                  <ChargerMap
                    chargers={chargers.data}
                    selectedId={chargerId}
                    onPick={pickCharger}
                    location={located?.position}
                    km={nearest?.km}
                    nearestId={nearest?.nearestId}
                  />
                }
              />
              <ChargerList
                chargers={nearest?.chargers ?? chargers.data}
                selectedId={chargerId}
                field={chargerField}
                invalid={!!errors.chargerId}
                km={nearest?.km}
                nearestId={nearest?.nearestId}
              />
            </>
          )}
        </Fieldset>

        <Controller
          control={control}
          name="date"
          render={({ field, fieldState }) => (
            <Fieldset
              legend={t('reservation.day.legend')}
              error={fieldState.error && t('reservation.errors.date')}
            >
              <DayCalendar
                value={field.value}
                bookable={bookable}
                onSelect={pickDate}
                focusRef={field.ref}
                chargerId={charger?.id}
                week={week}
                onWeekChange={setWeek}
                selected={selected}
                now={now}
              />
            </Fieldset>
          )}
        />

        <FreeHours charger={charger} date={date} selected={selected} now={now} />

        <Controller
          control={control}
          name="hours"
          render={({ field, fieldState }) => (
            <Fieldset
              legend={t('reservation.hours.legend')}
              error={fieldState.error && t('reservation.errors.hours')}
            >
              <div className="grid grid-cols-6 gap-1.5">
                {HOUR_OPTIONS.map((option) => (
                  <button
                    key={option}
                    ref={option === MIN_CHARGING_HOURS ? field.ref : undefined}
                    type="button"
                    aria-pressed={option === field.value}
                    onClick={() => {
                      field.onChange(option);
                      forgetRefusal();
                    }}
                    className="min-h-12 min-w-0 rounded-[10px] border border-line font-display text-[15px] font-semibold transition-colors aria-pressed:border-sel-bg aria-pressed:bg-sel-bg aria-pressed:text-sel-ink"
                  >
                    {t('reservation.hours.option', { hours: option })}
                  </button>
                ))}
              </div>
            </Fieldset>
          )}
        />

        <Field
          label={t('reservation.start.label')}
          error={errors.start && t('reservation.errors.start')}
        >
          {(fieldProps) => (
            <select
              {...fieldProps}
              // Controlled: a new day's options appear after the start is set, which an
              // uncontrolled select would not show.
              value={start}
              disabled={!date}
              className="min-h-12 w-full rounded-md border border-input bg-surface px-3 text-base text-ink disabled:opacity-50 aria-invalid:border-danger"
              {...register('start', { onChange: forgetRefusal })}
            >
              <option value="">
                {date ? t('reservation.start.placeholder') : t('reservation.start.pickDay')}
              </option>
              {slots.map((option) => (
                <option key={option.start} value={option.start} disabled={!option.available}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </Field>

        <ReservationSummary charger={charger} date={date} hours={hours} slot={slot} />

        {create.isError && (
          <ReservationAlert
            problem={reservationProblem(create.error)}
            chargerCode={
              chargers.data?.find((option) => option.id === create.variables?.chargerId)?.code
            }
          />
        )}

        <BestFreeWindowTip chargerId={charger?.id} hours={hours} onUse={takeWindow} />

        {me && (
          <ReminderChoice
            field={register('remind')}
            checked={remind ?? true}
            me={me}
            start={slot?.start}
            now={now}
          />
        )}

        <CarReady readiness={readiness} />

        {/* aria-disabled, not disabled: pressing it while something is missing says what. */}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          aria-disabled={readiness !== 'ready' || create.isPending}
          className="aria-disabled:opacity-45"
        >
          {create.isPending ? (
            t('reservation.submitting')
          ) : readiness === 'ready' ? (
            <>
              {t('reservation.submitPlugIn')}
              <Zap aria-hidden="true" />
            </>
          ) : (
            t('reservation.submit')
          )}
        </Button>
      </form>
      <AvailabilityCalendar
        charger={charger}
        week={week}
        onWeekChange={setWeek}
        now={now}
        selected={selected}
        onPick={pickHour}
      />
    </div>
  );
}

/** A group of the form's controls under a legend, with the group's error below the legend. */
function Fieldset({
  legend,
  error,
  children,
}: {
  legend: string;
  error: string | undefined;
  children: ReactNode;
}) {
  const errorId = useId();
  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="min-w-0">
      <legend className="mb-2.5 font-semibold">{legend}</legend>
      {error && (
        <p id={errorId} className="mb-2.5 text-sm font-medium text-err-ink">
          {error}
        </p>
      )}
      {children}
    </fieldset>
  );
}

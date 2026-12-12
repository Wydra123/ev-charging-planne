import type { Me } from '@ev/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock } from 'lucide-react';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { ApiError, isConnectionError } from '@/lib/api/errors';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { FormAlert } from '@/shared/ui/form-alert';
import { Input } from '@/shared/ui/input';

import { initials } from './initials';
import { PersonalDataSchema, personalDataChanges, personalDataOf } from './personal-data';
import { useUpdateMe } from './use-update-me';

const HINT = 'text-[13px] text-muted-foreground';

/** Why `PATCH /api/me` failed, by its code (D-31, D-157). */
function saveProblem(error: unknown): 'demo' | 'connection' | 'generic' {
  if (isConnectionError(error)) {
    return 'connection';
  }
  return error instanceof ApiError && error.code === 'FORBIDDEN' ? 'demo' : 'generic';
}

/**
 * The design's „Dane osobowe”: name and phone saved with „Zapisz zmiany”, the e-mail only shown
 * (it is the login, D-150). The shared demo account sees its data read-only (D-146).
 */
export function PersonalDataForm({ me }: { me: Me }) {
  const { t } = useTranslation();
  const save = useUpdateMe();
  const titleId = useId();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(PersonalDataSchema), defaultValues: personalDataOf(me) });
  const readOnly = me.isDemo;

  const onSubmit = handleSubmit((data) => {
    if (save.isPending) {
      return;
    }
    const changes = personalDataChanges(me, data);
    if (Object.keys(changes).length === 0) {
      // Only spaces were added: nothing to save, the fields go back to what the account has.
      reset(personalDataOf(me));
      return;
    }
    save.mutate(changes, {
      onSuccess: (saved) => {
        reset(personalDataOf(saved));
        toast.success(t('account.personal.saved'));
      },
    });
  });
  const canSave = isDirty && !save.isPending;

  return (
    <form
      noValidate
      aria-labelledby={titleId}
      onSubmit={(event) => void onSubmit(event)}
      className="flex min-w-0 flex-[3_1_520px] flex-col gap-4.5 rounded-[20px] border border-line bg-surface p-7 max-[420px]:p-5"
    >
      <div className="flex items-center gap-4 border-b border-line pb-5.5">
        <span
          aria-hidden
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-avatar font-display text-[22px] font-bold text-white"
        >
          {initials(me)}
        </span>
        <div className="min-w-0">
          <p className="text-[22px] font-semibold break-words">
            {[me.firstName, me.lastName].filter(Boolean).join(' ')}
          </p>
          <p className="text-sm break-all text-muted-foreground">{me.email}</p>
        </div>
      </div>

      <h2 id={titleId} className="text-[22px] font-semibold">
        {t('account.personal.title')}
      </h2>
      {readOnly && (
        <p className="rounded-md bg-warn-bg px-3.5 py-3 text-sm text-warn-ink">
          {t('account.personal.demo')}
        </p>
      )}
      {save.isError && (
        <FormAlert>{t(`account.personal.problem.${saveProblem(save.error)}`)}</FormAlert>
      )}

      <div className="grid gap-4.5 min-[560px]:grid-cols-2">
        <Field
          label={t('account.personal.firstName')}
          error={errors.firstName && t('account.personal.errors.firstName')}
        >
          {(field) => (
            <Input
              {...field}
              autoComplete="given-name"
              readOnly={readOnly}
              {...register('firstName')}
            />
          )}
        </Field>
        <Field
          label={t('account.personal.lastName')}
          error={errors.lastName && t('account.personal.errors.lastName')}
        >
          {(field) => (
            <Input
              {...field}
              autoComplete="family-name"
              readOnly={readOnly}
              {...register('lastName')}
            />
          )}
        </Field>
      </div>
      <Field
        label={t('account.personal.email')}
        hint={<p className={HINT}>{t('account.personal.emailHint')}</p>}
      >
        {(field) => (
          <div className="relative">
            <Input
              {...field}
              type="email"
              value={me.email}
              readOnly
              className="border-transparent bg-chip pr-11 text-muted-foreground"
            />
            <Lock
              aria-hidden
              className="pointer-events-none absolute top-1/2 right-4 size-4.5 -translate-y-1/2 text-muted-foreground"
            />
          </div>
        )}
      </Field>
      <Field
        label={t('account.personal.phone')}
        hint={<p className={HINT}>{t('account.personal.phoneHint')}</p>}
        error={errors.phone && t('account.personal.errors.phone')}
      >
        {(field) => (
          <Input
            {...field}
            type="tel"
            autoComplete="tel"
            readOnly={readOnly}
            {...register('phone')}
          />
        )}
      </Field>

      {!readOnly && (
        <div className="flex flex-wrap gap-2.5">
          {/* aria-disabled, not disabled: the button keeps the focus and says it has nothing to save. */}
          <Button
            type="submit"
            variant="primary"
            aria-disabled={!canSave}
            onClick={(event) => {
              if (!canSave) {
                event.preventDefault();
              }
            }}
            className="aria-disabled:cursor-default aria-disabled:opacity-40"
          >
            {save.isPending ? t('account.personal.saving') : t('account.personal.save')}
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-disabled={!isDirty}
            onClick={() => {
              reset(personalDataOf(me));
              save.reset();
            }}
            className="aria-disabled:cursor-default aria-disabled:opacity-50"
          >
            {t('account.personal.reset')}
          </Button>
        </div>
      )}
    </form>
  );
}

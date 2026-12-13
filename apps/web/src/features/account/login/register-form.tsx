import { PASSWORD_MAX_LENGTH, RegisterRequestSchema } from '@ev/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { FormAlert } from '@/shared/ui/form-alert';
import { Input } from '@/shared/ui/input';

import { useRegister } from '../use-session';
import { authErrorKey } from './auth-error';
import { PasswordInput } from './password-input';
import { PasswordRules } from './password-rules';

/** First name, e-mail and a new password (D-150); the new account is signed in at once. */
export function RegisterForm() {
  const { t } = useTranslation();
  const signUp = useRegister();
  const {
    register,
    handleSubmit,
    control,
    trigger,
    getValues,
    getFieldState,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(RegisterRequestSchema),
    defaultValues: { firstName: '', email: '', password: '' },
  });
  const password = useWatch({ control, name: 'password' });

  const onSubmit = handleSubmit((values) => {
    if (!signUp.isPending) {
      signUp.mutate(values);
    }
  });

  // The checklist shows which rules are missing; the error says the password is not there yet.
  const passwordError =
    errors.password &&
    (password.length > PASSWORD_MAX_LENGTH
      ? t('login.errors.passwordTooLong', { max: PASSWORD_MAX_LENGTH })
      : t('login.errors.passwordRules'));

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4.5">
      {signUp.isError && <FormAlert>{t(authErrorKey(signUp.error))}</FormAlert>}
      <Field label={t('login.firstName')} error={errors.firstName && t('login.errors.firstName')}>
        {(field) => (
          <Input
            {...field}
            autoComplete="given-name"
            placeholder={t('login.firstNamePlaceholder')}
            {...register('firstName')}
          />
        )}
      </Field>
      <Field label={t('login.email')} error={errors.email && t('login.errors.email')}>
        {(field) => (
          <Input
            {...field}
            type="email"
            autoComplete="email"
            placeholder={t('login.emailPlaceholder')}
            {...register('email', {
              // Checked as soon as the field is left with something in it, not only on submit
              // (D-224); an error then goes away as soon as the address is right.
              onBlur: () => {
                if (getValues('email').trim()) {
                  void trigger('email');
                }
              },
              onChange: () => {
                if (getFieldState('email').error) {
                  void trigger('email');
                }
              },
            })}
          />
        )}
      </Field>
      <Field
        label={t('login.password')}
        hint={<PasswordRules password={password} />}
        error={passwordError}
      >
        {(field) => (
          <PasswordInput
            {...field}
            autoComplete="new-password"
            placeholder={t('login.newPasswordPlaceholder')}
            {...register('password')}
          />
        )}
      </Field>
      {/* aria-disabled, not disabled: a disabled button would drop the focus of whoever clicked. */}
      <Button type="submit" variant="primary" size="lg" aria-disabled={signUp.isPending}>
        {signUp.isPending ? t('login.registering') : t('login.register')}
      </Button>
    </form>
  );
}

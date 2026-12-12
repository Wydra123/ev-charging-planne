import { LoginRequestSchema } from '@ev/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { FormAlert } from '@/shared/ui/form-alert';
import { Input } from '@/shared/ui/input';

import { useLogin } from '../use-session';
import { authErrorKey } from './auth-error';
import { PasswordInput } from './password-input';

/** E-mail and password; the sign-in screen moves on once the account is signed in. */
export function LoginForm() {
  const { t } = useTranslation();
  const login = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(LoginRequestSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit((values) => {
    if (!login.isPending) {
      login.mutate(values);
    }
  });

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4.5">
      {login.isError && <FormAlert>{t(authErrorKey(login.error))}</FormAlert>}
      <Field label={t('login.email')} error={errors.email && t('login.errors.email')}>
        {(field) => (
          <Input
            {...field}
            type="email"
            autoComplete="email"
            placeholder={t('login.emailPlaceholder')}
            {...register('email')}
          />
        )}
      </Field>
      <Field label={t('login.password')} error={errors.password && t('login.errors.password')}>
        {(field) => (
          <PasswordInput
            {...field}
            autoComplete="current-password"
            placeholder="••••••••"
            {...register('password')}
          />
        )}
      </Field>
      {/* aria-disabled, not disabled: a disabled button would drop the focus of whoever clicked. */}
      <Button type="submit" variant="primary" size="lg" aria-disabled={login.isPending}>
        {login.isPending ? t('login.signingIn') : t('login.signIn')}
      </Button>
    </form>
  );
}

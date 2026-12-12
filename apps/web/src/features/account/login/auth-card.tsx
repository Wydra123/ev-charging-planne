import { Zap } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/shared/ui/button';
import { FormAlert } from '@/shared/ui/form-alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';

import { useDemoLogin } from '../use-session';
import { authErrorKey } from './auth-error';
import { LoginForm } from './login-form';
import { RegisterForm } from './register-form';

type Mode = 'login' | 'register';

/** The card of the sign-in screen: signing in or up, and the demo account below. */
export function AuthCard() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('login');
  const demo = useDemoLogin();

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-4.5 rounded-2xl border border-line bg-surface p-8 max-[420px]:p-6">
      <div>
        <h2 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.01em]">
          {mode === 'login' ? t('login.signIn') : t('login.register')}
        </h2>
        <p className="mt-1 text-[15px] text-muted-foreground">{t('login.lead')}</p>
      </div>

      <Tabs
        value={mode}
        onValueChange={(value) => setMode(value === 'register' ? 'register' : 'login')}
        className="flex flex-col gap-4.5"
      >
        <TabsList aria-label={t('login.modes')}>
          <TabsTrigger value="login">{t('login.loginTab')}</TabsTrigger>
          <TabsTrigger value="register">{t('login.registerTab')}</TabsTrigger>
        </TabsList>
        <TabsContent value="login">
          <LoginForm />
        </TabsContent>
        <TabsContent value="register">
          <RegisterForm />
        </TabsContent>
      </Tabs>

      <div aria-hidden="true" className="flex items-center gap-3 text-[13px] text-muted-foreground">
        <span className="h-px flex-1 bg-line" />
        {t('login.or')}
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="flex flex-col gap-3">
        {demo.isError && <FormAlert>{t(authErrorKey(demo.error))}</FormAlert>}
        <Button
          size="lg"
          aria-disabled={demo.isPending}
          onClick={demo.isPending ? undefined : () => demo.mutate()}
        >
          <Zap aria-hidden="true" className="size-4.5" />
          {demo.isPending ? t('login.demoPending') : t('login.demo')}
        </Button>
        <p className="text-center text-[13px] text-muted-foreground">{t('login.demoNote')}</p>
      </div>
    </div>
  );
}

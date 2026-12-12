import type { Me } from '@ev/shared';
import { http, HttpResponse } from 'msw';

import { apiUrl, server } from './msw-server';

/** The demo account of the design (D-157). */
export const KASIA: Me = {
  id: '6f1c2c8e-8a63-4f43-9a4c-1b1f0d6a2e11',
  email: 'kasia.demo@example.com',
  firstName: 'Kasia',
  lastName: 'Dąbrowska',
  phone: '+44 7700 900123',
  role: 'USER',
  theme: 'classic',
  colorMode: 'system',
  isDemo: true,
  remindLeadMin: 60,
};

/** `GET /api/me` answers with this account; without it every test is a guest (msw-server). */
export function signedInAs(me: Me = KASIA): void {
  server.use(http.get(apiUrl('/api/me'), () => HttpResponse.json(me)));
}

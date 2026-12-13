import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Me } from '@ev/shared';
import { Body, Controller, HttpCode, HttpStatus, Inject, Post, Req, Res } from '@nestjs/common';
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';

import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { LoginRequestDto, MeDto, RegisterRequestDto } from './auth.dto';
import { type SignedIn, AuthService } from './auth.service';
import { SESSION_COOKIE_SECURE } from './auth.tokens';
import {
  ACCOUNT_BLOCKED,
  DEMO_ACCOUNT_MISSING,
  EMAIL_TAKEN,
  INVALID_CREDENTIALS,
  JSON_ONLY_NOTE,
  LOGIN_EXAMPLE,
  REGISTER_EXAMPLE,
  WEAK_PASSWORD,
} from './openapi-examples';
import { clearedSessionCookie, sessionCookie } from './session-cookie';
import { sessionTokenOf } from './session.guard';

/** Sign-up, sign-in and sign-out; the session travels in an `HttpOnly` cookie (D-143). */
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(SESSION_COOKIE_SECURE) private readonly secureCookie: boolean,
  ) {}

  /** Creates an account and signs it in. */
  @Post('register')
  @ApiBody({
    type: RegisterRequestDto,
    examples: { kasia: { summary: 'A new account', value: REGISTER_EXAMPLE } },
  })
  @ApiCreatedResponse({ type: MeDto.Output, description: 'Signed in: the cookie is set.' })
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    `The body is invalid, e.g. a weak password; every broken rule is listed. ${JSON_ONLY_NOTE}`,
    WEAK_PASSWORD,
  )
  @ApiErrorResponse(HttpStatus.CONFLICT, 'The e-mail already has an account.', EMAIL_TAKEN)
  async register(
    @Body() body: RegisterRequestDto,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<Me> {
    return this.signIn(await this.auth.register(body), response);
  }

  /** Signs in with e-mail and password. */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiBody({
    type: LoginRequestDto,
    examples: { kasia: { summary: 'The account above', value: LOGIN_EXAMPLE } },
  })
  @ApiOkResponse({ type: MeDto.Output, description: 'Signed in: the cookie is set.' })
  @ApiErrorResponse(
    HttpStatus.UNAUTHORIZED,
    'Wrong e-mail or password; the answer does not say which.',
    INVALID_CREDENTIALS,
  )
  @ApiErrorResponse(
    HttpStatus.FORBIDDEN,
    'An admin has blocked the account (D-221); said only after the right password.',
    ACCOUNT_BLOCKED,
  )
  async login(
    @Body() body: LoginRequestDto,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<Me> {
    return this.signIn(await this.auth.login(body), response);
  }

  /** Signs in to the shared demo account without a password; the session lasts a day (D-146). */
  @Post('demo')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    type: MeDto.Output,
    description: `Signed in to the demo account: the cookie is set. ${JSON_ONLY_NOTE}`,
  })
  @ApiErrorResponse(
    HttpStatus.NOT_FOUND,
    'The seed has not created the demo account yet.',
    DEMO_ACCOUNT_MISSING,
  )
  @ApiErrorResponse(HttpStatus.FORBIDDEN, 'An admin has blocked the demo account.', ACCOUNT_BLOCKED)
  async demo(@Res({ passthrough: true }) response: ServerResponse): Promise<Me> {
    return this.signIn(await this.auth.demoLogin(), response);
  }

  /** Ends the session and clears the cookie; succeeds without a session too. */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: `Signed out. ${JSON_ONLY_NOTE}` })
  async logout(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    await this.auth.logout(sessionTokenOf(request));
    response.setHeader('Set-Cookie', clearedSessionCookie(this.secureCookie));
  }

  private signIn({ user, session }: SignedIn, response: ServerResponse): Me {
    response.setHeader(
      'Set-Cookie',
      sessionCookie(session.token, session.expiresAt, this.secureCookie),
    );
    return user;
  }
}

import { EmailSchema } from '@ev/shared';
import { Question, QuestionSet, ValidateFor } from 'nest-commander';

/** Name of the question set of `ev login`. */
export const LOGIN_QUESTIONS = 'login';

export interface LoginAnswers {
  email: string;
  password: string;
}

/**
 * Questions of `ev login` for what flags and `EV_PASSWORD` did not give (D-153). Inquirer skips
 * the answered ones; the password is typed hidden.
 */
@QuestionSet({ name: LOGIN_QUESTIONS })
export class LoginQuestions {
  @Question({ type: 'input', name: 'email', message: 'E-mail' })
  parseEmail(value: string): string {
    return value.trim();
  }

  @ValidateFor({ name: 'email' })
  validateEmail(value: string): true | string {
    return EmailSchema.safeParse(value).success || 'Enter an e-mail address.';
  }

  @Question({ type: 'password', name: 'password', message: 'Password', mask: '*' })
  parsePassword(value: string): string {
    return value;
  }
}

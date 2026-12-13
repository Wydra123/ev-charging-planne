import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export class ChargerNotFoundError extends DomainError {
  readonly code = ErrorCode.NOT_FOUND;

  constructor(chargerId: string) {
    super('Charger not found.', { chargerId });
  }
}

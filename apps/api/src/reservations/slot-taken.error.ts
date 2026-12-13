import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

export interface ConflictingRange {
  start: Date;
  end: Date;
}

export class SlotTakenError extends DomainError {
  readonly code = ErrorCode.SLOT_TAKEN;

  constructor(readonly conflict: ConflictingRange | undefined) {
    super(
      'The charger is already reserved at this time.',
      conflict && {
        conflict: { start: conflict.start.toISOString(), end: conflict.end.toISOString() },
      },
    );
  }
}

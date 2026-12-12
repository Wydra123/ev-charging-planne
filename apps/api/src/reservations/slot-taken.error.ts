import { ErrorCode } from '@ev/shared';

import { DomainError } from '../common/errors/domain-error';

/** Time range of an existing reservation, without any data about its client (D-22). */
export interface ConflictingRange {
  start: Date;
  end: Date;
}

/** The charger already has an active reservation overlapping the requested time (D-22). */
export class SlotTakenError extends DomainError {
  readonly code = ErrorCode.SLOT_TAKEN;

  /** `conflict` is missing only if the other reservation was cancelled in the meantime. */
  constructor(readonly conflict: ConflictingRange | undefined) {
    super(
      'The charger is already reserved at this time.',
      conflict && {
        conflict: { start: conflict.start.toISOString(), end: conflict.end.toISOString() },
      },
    );
  }
}

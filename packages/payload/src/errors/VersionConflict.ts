import { status as httpStatus } from 'http-status'

import { APIError } from './APIError.js'

/**
 * Fork #133: an update of a drafts document lost the version it read to another save on every
 * attempt (`claimLatestVersion`), so nothing was written.
 */
export class VersionConflict extends APIError {
  constructor() {
    super(
      'This document was changed by other saves while this one was being written, on every attempt. Nothing was saved.',
      httpStatus.CONFLICT,
    )
    this.name = 'VersionConflict'
  }
}

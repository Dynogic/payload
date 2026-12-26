import type { TFunction } from '@payloadcms/translations'

import { en } from '@payloadcms/translations/languages/en'
import { status as httpStatus } from 'http-status'

import { APIError } from './APIError.js'

/**
 * Fork #133 / #144: an update met other writers of the same document on every run, for as long as
 * it may try (`SaveRetryMs`), or carries a file and so runs only once. Nothing was written.
 */
export class VersionConflict extends APIError {
  constructor(t?: TFunction) {
    super(t ? t('error:couldNotSave') : en.translations.error.couldNotSave, httpStatus.CONFLICT)
    this.name = 'VersionConflict'
  }
}

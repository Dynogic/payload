/**
 * Fork #141: a draft save that changes nothing writes no version.
 *
 * Every draft save (a Save draft, an autosave, a Local API `update` with `draft: true`) wrote a new
 * version row, even when the data it carried was the data already stored. A consumer reads a draft
 * version newer than the published one as "the document has unpublished changes", so a merchant who
 * only opened a published document (a form whose normalisation sends the same values back) left it
 * reading as edited, with nothing to publish.
 *
 * `isUnchangedDraft` is the equality the update applies, after its claim (#133) has confirmed that
 * `stored` IS the latest version row's data at the revision read: the version data the save would
 * write (`incoming`) against it.
 *
 * - **Bookkeeping is not data.** The top-level `id`, `_id`, `createdAt` and `updatedAt` are left
 *   out: the save stamps its own `updatedAt`, and the others are the document's identity.
 * - **A draft over the published version is the published version.** The top-level `_status` is
 *   left out only when the save's is the string `'draft'` and the stored one is `'draft'` or
 *   `'published'`: a draft equal to the published version has nothing to publish, so it is not
 *   written. A localized `_status` (an object per locale) must be equal.
 * - **Everything else is compared by value, strictly.** Key order is ignored (a container's keys
 *   come back in any order); a key holding `undefined` is a missing key (neither is stored), and so
 *   is an empty object, or one holding only empty objects (a group with no value: SQLite has no
 *   storage for it and reads a block's empty localized group back as `{}`, MongoDB never stores
 *   it); `null` is a value (it is stored, and a missing key is not `null`); a `Date` equals the ISO
 *   string of the same instant (the adapter answers strings); an ObjectId equals its hex string.
 *   Array order counts. Any doubt answers "changed", and the save writes, as before.
 */

type Unknown = unknown

const isPlainObject = (value: Unknown): value is Record<string, Unknown> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  !(value instanceof Date) &&
  !isObjectID(value)

const isObjectID = (value: Unknown): value is { toHexString: () => string } =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { toHexString?: unknown }).toHexString === 'function'

/** A scalar stand-in for the values the adapter answers as strings. */
const scalarOf = (value: Unknown): Unknown => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? value : value.toISOString()
  }
  if (isObjectID(value)) {
    return value.toHexString()
  }
  return value
}

/** No value at all: `undefined`, or an object whose every key holds no value (`{}`, `{ a: {} }`). */
const isAbsent = (value: Unknown): boolean =>
  value === undefined || (isPlainObject(value) && Object.values(value).every(isAbsent))

/** Deep, key-order-blind equality of two stored values (see the module doc for the rules). */
export const sameStoredValue = (a: Unknown, b: Unknown): boolean => {
  const left = scalarOf(a)
  const right = scalarOf(b)

  if (left === right) {
    return true
  }
  if (isAbsent(left) && isAbsent(right)) {
    return true
  }
  if (typeof left === 'number' && typeof right === 'number') {
    return Number.isNaN(left) && Number.isNaN(right)
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
      return false
    }
    for (let index = 0; index < left.length; index++) {
      if (!sameStoredValue(left[index], right[index])) {
        return false
      }
    }
    return true
  }
  if (isPlainObject(left) && isPlainObject(right)) {
    return sameKeys(left, right, undefined)
  }
  return false
}

const sameKeys = (
  left: Record<string, Unknown>,
  right: Record<string, Unknown>,
  skip: ReadonlySet<string> | undefined,
): boolean => {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)])
  for (const key of keys) {
    if (skip?.has(key)) {
      continue
    }
    // A key holding `undefined` (or an empty object) is a missing key: neither is stored.
    if (!sameStoredValue(left[key], right[key])) {
      return false
    }
  }
  return true
}

/** The top-level keys that are the document's bookkeeping, never its data. */
const BookkeepingKeys: ReadonlySet<string> = new Set(['_id', 'createdAt', 'id', 'updatedAt'])

const BookkeepingAndStatusKeys: ReadonlySet<string> = new Set(['_status', ...BookkeepingKeys])

/**
 * Whether a draft save's version data (`incoming`) is the stored latest version's data (`stored`),
 * so writing it would change nothing but its timestamps (or, over the published version, its
 * `_status`).
 */
export const isUnchangedDraft = ({
  incoming,
  stored,
}: {
  incoming: Record<string, Unknown>
  stored: Record<string, Unknown>
}): boolean => {
  const draftOverStoredStatus =
    incoming._status === 'draft' && (stored._status === 'draft' || stored._status === 'published')

  return sameKeys(
    incoming,
    stored,
    draftOverStoredStatus ? BookkeepingAndStatusKeys : BookkeepingKeys,
  )
}

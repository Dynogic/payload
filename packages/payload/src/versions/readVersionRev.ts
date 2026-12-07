/**
 * Fork #134: the revision (`rev`) of the version row a document was read from.
 *
 * An update reads the document's latest version (`getLatestCollectionVersion`) and hands the
 * version's DATA on, so the row's own fields (its `rev`) are not in the copy the hooks run over.
 * The read records the row's revision here, keyed by that very object, and the update's claim
 * (`claimLatestVersion`) compares it with the latest row's revision at the write: a write landing
 * between the read and the claim, even one that moved no timestamp, bumped it.
 */

const readRevs = new WeakMap<object, number>()

/** The revision of a version row (absent counts as 0). */
export const revOf = (row: { rev?: unknown } | null | undefined): number =>
  typeof row?.rev === 'number' && Number.isFinite(row.rev) ? row.rev : 0

/** Records that `doc` was read from a version row of revision `rev`. */
export const recordReadVersionRev = (doc: object, rev: number): void => {
  readRevs.set(doc, rev)
}

/** The revision of the version row `doc` was read from, or `undefined` when it was not recorded. */
export const readVersionRevOf = (doc: null | object | undefined): number | undefined =>
  doc && typeof doc === 'object' ? readRevs.get(doc) : undefined

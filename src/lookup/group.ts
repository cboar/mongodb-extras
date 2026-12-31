import { getOrCreate, toIdKeyString } from '../utils/common.ts'

/** Documents grouped by key, returned by `groupByKey`. */
export interface KeyGroups<K, T> {
  /** Returns the documents for a key in input order, or an empty array if there are none. */
  get(key: K | null | undefined): readonly T[]
}

/**
 * Groups documents by a BSON value, such as an ObjectId, UUID, Date, or string.
 * Keys match by value, so equal ObjectIds from separate queries find the same group.
 * Documents whose key is `null` or `undefined` are skipped.
 */
export function groupByKey<T, K>(
  documents: readonly T[],
  keyOf: (document: T) => K | null | undefined,
): KeyGroups<K, T> {
  const groups = new Map<string, T[]>()
  for (const document of documents) {
    const key = toIdKeyString(keyOf(document))
    if (key !== null) getOrCreate(groups, key, () => []).push(document)
  }

  return {
    get(key) {
      const keyString = toIdKeyString(key)
      return (keyString !== null && groups.get(keyString)) || []
    },
  }
}

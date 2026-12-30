import { BSON } from 'mongodb'

export function toKeyString(value: unknown): string | null {
  if (value == null) return null
  const serialized = BSON.EJSON.stringify(value, { relaxed: false })
  return typeof serialized === 'string' ? serialized : null
}

/**
 * Encode an ID or group key as BSON bytes, so equal values match across instances.
 * The round trip first reduces numeric wrappers such as Long to plain numbers.
 */
export function toIdKeyString(value: unknown): string | null {
  const normalized = BSON.deserialize(BSON.serialize({ value }), { bsonRegExp: true })
  if (normalized.value == null) return null
  return Buffer.from(BSON.serialize(normalized)).toString('latin1')
}

export function getOrCreate<K, V>(map: Map<K, V>, key: K, create: () => V): V {
  let value = map.get(key)
  if (value === undefined) {
    value = create()
    map.set(key, value)
  }
  return value
}

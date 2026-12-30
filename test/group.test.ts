import assert from 'node:assert/strict'
import test from 'node:test'
import { Binary, BSONRegExp, Decimal128, Double, Long, ObjectId, UUID } from 'mongodb'
import { defineView, groupByKey } from '../src/index.ts'
import { seedDatabase, testIds } from './shared.ts'

/** Groups one document per key and returns the indexes found for a lookup. */
function lookup(keys: readonly unknown[], key: unknown): number[] {
  const documents = keys.map((value, index) => ({ value, index }))
  return groupByKey(documents, (doc) => doc.value).get(key).map((doc) => doc.index)
}

test('groupByKey groups a child view by parent ids from a separate query', async () => {
  const { partners, courses } = await seedDatabase()
  const partnerView = defineView({ collection: partners, select: { name: 1 } })
  const courseView = defineView({ collection: courses, select: { title: 1, partner: 1 } })

  const parents = await partnerView.find({}, { sort: { name: 1 } })
  const children = await courseView.find(
    { partner: { $in: parents.map((parent) => parent._id) } },
    { sort: { title: 1 } },
  )
  const byPartner = groupByKey(children, (course) => course.partner)

  const titles = Object.fromEntries(
    parents.map((parent) => [parent.name, byPartner.get(parent._id).map((course) => course.title)]),
  )
  assert.deepEqual(titles, {
    Global: [],
    Local: [],
    Partner: ['Course 10'],
    'Partner Org': ['A', 'B'],
  })
  assert.equal(byPartner.get(testIds.partner1Id)[0], children[0])
})

test('groupByKey preserves input order and repeated documents', () => {
  const first = { key: 'a' }
  const second = { key: 'a' }
  const groups = groupByKey([second, { key: 'b' }, first, second], (doc) => doc.key)
  const group = groups.get('a')
  assert.equal(group.length, 3)
  assert.equal(group[0], second)
  assert.equal(group[1], first)
  assert.equal(group[2], second)
})

test('groupByKey skips nullish keys and returns empty arrays for absent groups', () => {
  const groups = groupByKey([{ key: null }, { key: undefined }, { key: 'a' }], (doc) => doc.key)
  assert.deepEqual(groups.get(null), [])
  assert.deepEqual(groups.get(undefined), [])
  assert.deepEqual(groups.get('missing'), [])

  const empty = groupByKey([] as { key: string }[], (doc) => doc.key)
  assert.deepEqual(empty.get('a'), [])
})

test('groupByKey matches BSON values across separate instances', () => {
  const id = new ObjectId()
  const uuid = new UUID()
  const keys = [
    id,
    uuid,
    new Date(5),
    Buffer.from('ab'),
    false,
    { tenant: 'a', user: id },
    { $oid: id.toHexString() },
    new BSONRegExp('(?i)a', 'x'),
  ]
  assert.deepEqual(lookup(keys, new ObjectId(id.toHexString())), [0])
  assert.deepEqual(lookup(keys, new UUID(uuid.toHexString())), [1])
  assert.deepEqual(lookup(keys, new Date(5)), [2])
  assert.deepEqual(lookup(keys, new Binary(Buffer.from('ab'))), [3])
  assert.deepEqual(lookup(keys, false), [4])
  assert.deepEqual(lookup(keys, { tenant: 'a', user: new ObjectId(id.toHexString()) }), [5])
  assert.deepEqual(lookup(keys, { user: id, tenant: 'a' }), [])
  assert.deepEqual(lookup(keys, new BSONRegExp('(?i)a', 'x')), [7])
})

test('groupByKey matches numeric wrappers and keeps strings and Decimal128 distinct', () => {
  const id = new ObjectId()
  const keys = [1, '1', Long.fromNumber(1), new Double(1), 1n, Decimal128.fromString('1'), id]
  assert.deepEqual(lookup(keys, 1), [0, 2, 3, 4])
  assert.deepEqual(lookup(keys, '1'), [1])
  assert.deepEqual(lookup(keys, Decimal128.fromString('1')), [5])
  assert.deepEqual(lookup(keys, Decimal128.fromString('1.0')), [])
  assert.deepEqual(lookup(keys, id.toHexString()), [])
})

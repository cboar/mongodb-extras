---
title: Query MongoDB with typed views
description: Read documents through typed views with find, findOne, and findByIds, keep ID order, use sessions, and run custom queries or aggregations.
---

Every query on a view applies its projection and population. You pass the filter
and options with each call.

| Method | What it does |
| --- | --- |
| [`find`](#find-read-matching-documents) | Returns every matching document as an array. |
| [`findOne`](#findone-read-one-document) | Returns one matching document, or `null`. |
| [`findByIds`](#findbyids-keep-the-order-of-your-ids) | Returns one result for each ID, in the order you pass them. |
| [`read`](#read-run-your-own-query) | Runs your own query or aggregation, then populates the results. |

The examples use the collections and views from
[getting started](/mongodb-extras/).

## `find()`: read matching documents

`find` accepts a native MongoDB filter and driver options:

```ts
const page = await articlePreview.find(
  { status: 'published', body: { $ne: '' } },
  { sort: { publishedAt: -1 }, skip: 20, limit: 20 },
)
```

- **`find` returns an array, not a cursor.** It loads every matching document into
  memory.
- **You can filter on fields the view doesn't return.** The example filters on
  `body`, which `articlePreview` leaves out.
- **Set the returned fields on the view.** `find` doesn't accept a `projection`
  option. The view's `select` decides which fields it returns.
- **Options apply only to the root query.** The exception is `session`, which also
  applies to population queries.

### Filter by a populated field

Filter by the stored ID. In the filter, `authorId` is an `ObjectId`, even though
the result contains the populated author:

```ts
const byAuthor = await articlePreview.find({
  authorId: new ObjectId('66d8f6d44d0f85c66a813df0'),
})
console.log(byAuthor[0]?.authorId?.name)
```

## `findOne()`: read one document

```ts
const article = await articlePreview.findOne({
  _id: new ObjectId('66d8f70a4d0f85c66a813df1'),
})
```

## `findByIds()`: keep the order of your IDs

Use `findByIds` when you already have an ordered list of IDs, such as search
results. An ID with no document returns `null`, and a repeated ID returns its
document again.

```ts
const firstId = new ObjectId('66d8f6d44d0f85c66a813df0')
const secondId = new ObjectId('66d8f70a4d0f85c66a813df1')
const missingId = new ObjectId('66d8f7684d0f85c66a813df2')

const ordered = await articlePreview.findByIds([
  secondId, missingId, firstId, secondId,
])
// [secondArticle, null, firstArticle, secondArticle]

const found = ordered.filter((doc) => doc !== null)
```

Pass `filter` to return only some of the documents. A document that doesn't match
the filter returns `null`, the same as a missing one. The filter can use fields the
view doesn't return.

```ts
const publishedOnly = await articlePreview.findByIds([secondId, firstId], {
  filter: { status: 'published' },
})
```

`findByIds` does not accept `sort`, `skip`, `limit`, or `collation`. String IDs and
strings in `filter` are always case-sensitive, even if the collection has a
case-insensitive collation. If your `_id` is an object, the view must return all of it
or leave it out with `_id: 0`. A view that selects only part of it, such as
`'_id.region': 1`, throws a `TypeError`.

## `read()`: run your own query

Use `read` for driver operations the other methods don't cover, such as an
aggregation. Your callback receives the native collection and the view's
`projection`, and the view then populates the documents you return:

```ts
const randomArticles = await articlePreview.read((collection, { projection }) =>
  collection
    .aggregate<Article>([
      { $match: { status: 'published' } },
      { $sample: { size: 5 } },
      ...(projection ? [{ $project: projection }] : []),
    ])
    .toArray(),
)
```

- **Apply `projection` in your query.** Otherwise, the results contain fields that
  are missing from the inferred type. `projection` is `undefined` when the view
  has no `select`.
- **Return documents, not a cursor.** Call `toArray()` on a cursor first. You can
  also return a single document or `null`.
- **Keep the stored IDs in the results.** If a pipeline removes or renames a field
  in `populate`, it can't be populated. Rename fields after `read` returns.
- **Return documents that nothing else uses.** The view changes them in place, so
  don't return objects from a cache.

## Use a session

Pass `session` to `find`, `findOne`, or `findByIds` to use it for the root query
and every population query. All collections must come from the client that started
the session.

```ts
const recent = await articlePreview.find(
  { status: 'published' },
  { session, limit: 10 },
)
```

With `read`, pass the session to your own query and in `populateOptions` for the
population queries:

```ts
const inSession = await articlePreview.read(
  (collection, { projection }) =>
    collection.find({ status: 'published' }, { projection, session }).toArray(),
  { populateOptions: { session } },
)
```

Views also work inside a transaction that you start with the driver. In a
transaction, population queries run one at a time, because
[MongoDB does not support parallel operations in a transaction](https://www.mongodb.com/docs/manual/core/transactions/#restricted-operations).

## Matching numeric keys

Look up numeric keys with the same type they are stored as. MongoDB treats `42`
and `Decimal128` `42.00` as equal, but `findByIds`, population, and `groupByKey` do
not. A `Decimal128` matches only a `Decimal128` with the same number of decimal
places.

For a document whose key is stored as `Decimal128.fromString('42.00')`:

| Lookup key | MongoDB query | `findByIds`, population, `groupByKey` |
| --- | --- | --- |
| `42` | Matches | Does not match |
| `Decimal128.fromString('42')` | Matches | Does not match |
| `Decimal128.fromString('42.00')` | Matches | Matches |

To avoid mismatches, reuse the stored value as the lookup key, such as `doc._id`.

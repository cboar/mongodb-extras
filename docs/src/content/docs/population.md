---
title: Populate MongoDB references without an ORM
description: Populate typed MongoDB references with reusable views, nested paths, custom foreign keys, filters, and explicit missing-reference policies.
---

Population replaces a stored reference, such as `authorId`, with a document from
another view. To load documents that point back to your results, such as the
comments on each article, use [grouping](/mongodb-extras/grouping/).

The examples use the collections and views from
[getting started](/mongodb-extras/).

## Populate a field or reference array

Map each reference field to the view that populates it:

```ts
const populatedArticles = defineView({
  collection: articles,
  select: { title: 1 },
  populate: {
    authorId: userPreview,
    reviewerIds: userPreview,
  },
})

const article = await populatedArticles.findOne({ status: 'published' })
console.log(article?.authorId?.name)
console.log(article?.reviewerIds.map((reviewer) => reviewer?.name))
```

The target view controls the fields of the populated document, so `userPreview`
returns `_id` and `name`. Reference arrays keep their order. Population queries are
batched, so their number does not grow with the number of documents.

## Relation options

To set options for a reference, pass an object instead of a view:

| Option | Default | Description |
| --- | --- | --- |
| `view` | | Sets the target view. |
| `collection`, `select`, `populate` | | Define the target view in place. Use these instead of `view`. |
| `onUnresolved` | `'null'` | Decides what happens when no document matches. See [unresolved references](#choose-how-unresolved-references-behave). |
| `filter` | | Limits which documents can match. See [filter target documents](#filter-target-documents). |
| `foreignKey` | `'_id'` | Sets the field that the stored value points to. See [foreign keys](#match-a-different-foreign-key). |

## Traverse embedded documents and arrays

Use dot notation for a reference inside a nested object or array:

```ts
interface Conference {
  _id: ObjectId
  name: string
  sessions: Array<{ title: string; speakerId: ObjectId }>
}

const conferences = db.collection<Conference>('conferences')
const conferenceView = defineView({
  collection: conferences,
  select: { name: 1, sessions: 1 },
  populate: { 'sessions.speakerId': userPreview },
})

const conference = await conferenceView.findOne()
console.log(conference?.sessions[0]?.speakerId?.name)
```

**Select the parent field to keep its other fields.** This example selects
`sessions`, so each session keeps its `title`. Without it, each session contains
only `speakerId`, and MongoDB removes any `null` entries from `sessions`.

To populate references inside a populated document, add `populate` to its target
view.

## Match a different foreign key

Set `foreignKey` when the stored value points to a field other than `_id`:

```ts
interface Publisher {
  _id: ObjectId
  code: string
  name: string
}

interface Book {
  _id: ObjectId
  title: string
  publisherCode: string
}

const publishers = db.collection<Publisher>('publishers')
const books = db.collection<Book>('books')

const bookView = defineView({
  collection: books,
  select: { title: 1 },
  populate: {
    publisherCode: {
      collection: publishers,
      select: { code: 1, name: 1 },
      foreignKey: 'code',
    },
  },
})

const book = await bookView.findOne({ publisherCode: 'northwind' })
console.log(book?.publisherCode?.name)
```

- **Select the foreign key in the target view.** The view needs `code` to match
  each publisher to its books. If `code` is not selected, `defineView` throws a
  `TypeError`.
- **Index the foreign key.** Population queries it on each read. If several
  documents share a key, any one of them can be used.

For keys stored as numbers, see
[matching numeric keys](/mongodb-extras/queries/#matching-numeric-keys).

## Filter target documents

Set `filter` to limit which documents can populate a reference:

```ts
const reviewedArticles = defineView({
  collection: articles,
  select: { title: 1 },
  populate: {
    reviewerIds: {
      view: userPreview,
      filter: { email: { $ne: 'hidden@example.com' } },
      onUnresolved: 'filter',
    },
  },
})
```

The filter can use fields the view doesn't return, such as `email` here.

**The filter does not remove articles from the result.** It only makes some
references unresolved. This example sets `onUnresolved: 'filter'` to remove them
from `reviewerIds`. Without it, each one becomes `null`.

## Choose how unresolved references behave

A reference is unresolved when no document matches it, such as after the document
was deleted. Set `onUnresolved` to choose what happens:

| Policy | Single reference | Reference in an array |
| --- | --- | --- |
| `'null'` (default) | Becomes `null`. | Becomes `null` and keeps its position. |
| `'filter'` | Becomes `null`. | Is removed. Stored `null` and `undefined` entries are removed too. |
| `'throw'` | Throws a `PopulateUnresolvedError`. | Throws a `PopulateUnresolvedError`. |

The policy also changes the inferred type. `D` is the type of the populated
document:

| Policy | `ObjectId` | `ObjectId[]` |
| --- | --- | --- |
| `'null'` (default) | `D \| null` | `(D \| null)[]` |
| `'filter'` | `D \| null` | `D[]` |
| `'throw'` | `D` | `D[]` |

A missing field or a stored `null` is not an unresolved reference. It stays as it
is and does not throw under `'throw'`. Only `'filter'` removes a stored `null` from
a reference array.

```ts
import { PopulateUnresolvedError } from 'mongodb-extras'

const strictArticles = defineView({
  collection: articles,
  populate: { authorId: { view: userPreview, onUnresolved: 'throw' } },
})

try {
  await strictArticles.findOne({ status: 'published' })
} catch (error) {
  if (error instanceof PopulateUnresolvedError) {
    console.error(error.path, error.foreignKey, error.reason, error.index)
  }
  throw error
}
```

`path` names the populated field, and `index` gives the position in a reference
array. `reason` is `'not-found'` when no document matches, or `'unkeyable'` when
the stored value can't be used as a key. The error's `code` is
`'POPULATE_UNRESOLVED'`.

## Share a view configuration

When two views differ by a few fields, define the shared part once and spread it
into both. Add `as const` so TypeScript can infer the selected fields.

```ts
const articleDetailConfig = {
  collection: articles,
  select: { reviewerIds: 0 },
  populate: { authorId: userPreview },
} as const

const articleDetail = defineView(articleDetailConfig)
const articleSummary = defineView({
  ...articleDetailConfig,
  select: { ...articleDetailConfig.select, body: 0 },
})
```

`articleSummary` leaves out `body`, and `articleDetail` keeps it.

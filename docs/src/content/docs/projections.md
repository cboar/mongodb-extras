---
title: Typed MongoDB projections in TypeScript
description: Choose the fields a MongoDB query returns, infer the TypeScript result type from them, and share typed projections with native queries.
---

A view's `select` sets which fields its queries return, and TypeScript infers the
result type from it. To filter and sort documents, see
[queries](/mongodb-extras/queries/).

The examples use the collections and views from
[getting started](/mongodb-extras/).

## Select the returned fields

Set fields to `1` to return only those fields, or to `0` to return everything
else. If you leave out `select`, the view returns every field.

```ts
const articleTitle = defineView({
  collection: articles,
  select: { _id: 0, title: 1 },
})

const articleWithoutBody = defineView({
  collection: articles,
  select: { body: 0 },
})

const title = await articleTitle.findOne()
console.log(title?.title) // string | undefined
```

- **Exclude `_id` explicitly if you don't want it.** MongoDB returns `_id` unless
  you set `_id: 0`.
- **Don't mix `1` and `0` in one `select`.** `_id` is the only field you can
  exclude while including others. MongoDB rejects other combinations when you run
  the query.
- **Use dot notation for nested fields.** For example,
  `select: { 'profile.displayName': 1 }` returns only that part of `profile`.

## Reuse a selection

Add `as const` when you define a selection outside `defineView`. Without it,
TypeScript widens `1` to `number` and can't tell which fields you selected.

```ts
const listFields = { title: 1, publishedAt: 1 } as const
const articleList = defineView({ collection: articles, select: listFields })
```

To select several fields from the same nested object, use `prefixKeys` instead of
repeating the path:

```ts
import { prefixKeys } from 'mongodb-extras'

const profileFields = prefixKeys('profile', { displayName: 1, avatar: 1 })
// { 'profile.displayName': 1, 'profile.avatar': 1 }
```

## Share a projection with native queries

Use `defineProjection` to define a selection once and use it in both views and
native queries. It also reports field names that don't exist in your document
type, and suggests field names in your editor.

```ts
import { defineProjection, type Projected } from 'mongodb-extras'

const articleFields = defineProjection<Article>()({ title: 1, publishedAt: 1 })
const articleSummary = defineView({ collection: articles, select: articleFields })

type ArticleSummary = Projected<Article, typeof articleFields>
const summaries = await articles
  .find<ArticleSummary>({ status: 'published' }, { projection: articleFields })
  .toArray()
```

`Projected` is the type a native query returns for a projection. Pass it to the
driver yourself, as in `find<ArticleSummary>`, because the driver does not infer
result types from a projection. For the result of a view, including populated
fields, use `InferViewDocument`.

`defineProjection` needs the empty `()` after the type so that TypeScript can infer
the selected fields.

## Reuse the inferred document type

Use `InferViewDocument` to name the type a view returns, such as for a function
parameter:

```ts
import type { InferViewDocument } from 'mongodb-extras'

type ArticlePreview = InferViewDocument<typeof articlePreview>

function authorName(article: ArticlePreview): string {
  return article.authorId?.name ?? 'Unknown author'
}
```

The type comes from the document type of your collection. `mongodb-extras` does
not check that stored documents match it.

## Resolve collections lazily

If your database connection isn't ready when you define a view, pass a function
that returns the collection or a promise of it. `lazyDatabase` creates these
functions for a whole set of collections:

```ts
import { lazyDatabase } from 'mongodb-extras'

const collections = lazyDatabase(async () => {
  await client.connect()
  return { users: client.db('example').collection<User>('users') }
})

const lazyUserPreview = defineView({
  collection: collections.users,
  select: { name: 1 },
})
```

**Create the client outside the function.** The function runs again on every read,
once for each collection the read uses. If it creates a client, each read opens
new connections.

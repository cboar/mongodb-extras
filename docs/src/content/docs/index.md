---
title: Typed MongoDB views in TypeScript
description: Get started with mongodb-extras, to infer MongoDB projections and populate references using the native Node.js driver.
head:
  - tag: meta
    attrs:
      property: og:type
      content: website
---

`mongodb-extras` adds typed projections and population to the native MongoDB
Node.js driver. Define a reusable view, then query it with your existing filters,
collections, and sessions.

A view exists only in your application. It is not a
[MongoDB view](https://www.mongodb.com/docs/manual/core/views/), and it does not
change stored documents.

## Install

```sh
npm install mongodb-extras mongodb
```

The package is ESM-only and requires Node.js 20 or later. It works with MongoDB
Node.js driver 6 and 7. The examples assume TypeScript with `strict` enabled.

## Define your collections

Start with the document types you already pass to the MongoDB driver:

```ts
import { MongoClient, ObjectId } from 'mongodb'
import { defineView } from 'mongodb-extras'

interface User {
  _id: ObjectId
  name: string
  email: string
}

interface Article {
  _id: ObjectId
  title: string
  body: string
  status: 'draft' | 'published'
  publishedAt?: Date
  authorId: ObjectId
  reviewerIds: ObjectId[]
}

const client = new MongoClient(process.env.MONGODB_URI!)
const db = client.db('example')
const users = db.collection<User>('users')
const articles = db.collection<Article>('articles')
```

## Select fields and populate references

Define a view for each result shape you want to reuse. Populated references use
the fields of their own view:

```ts
const userPreview = defineView({
  collection: users,
  select: { name: 1 },
})

const articlePreview = defineView({
  collection: articles,
  select: { title: 1, status: 1, publishedAt: 1 },
  populate: {
    authorId: userPreview,
    reviewerIds: userPreview,
  },
})
```

Results include `_id` by default. Populated fields are included too, so you don't
need to repeat them in `select`.

## Query the view

```ts
const recentArticles = await articlePreview.find(
  { status: 'published' },
  { sort: { publishedAt: -1 }, limit: 20 },
)

for (const article of recentArticles) {
  console.log(article.title)
  console.log(article.authorId?.name)
  console.log(article.reviewerIds.map((reviewer) => reviewer?.name))
}

await client.close()
```

TypeScript infers the selected and populated fields, so `body` and
`authorId.email` are missing from the result type. A reference with no matching
document becomes `null` by default. You can
[change this](/mongodb-extras/population/#choose-how-unresolved-references-behave)
for each reference.

## Next steps

- [Projections](/mongodb-extras/projections/): select fields and reuse the
  inferred types.
- [Population](/mongodb-extras/population/): populate nested fields and arrays,
  filter references, and handle missing documents.
- [Queries](/mongodb-extras/queries/): find documents, look up ordered IDs, use
  sessions, and run aggregations.
- [Grouping](/mongodb-extras/grouping/): attach documents that point back to your
  results, such as the comments on each article.

Views only read data. For writes, keep using the native collection.

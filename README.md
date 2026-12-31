[![mongodb-extras: TypeScript projections and populated references for the native MongoDB driver](https://raw.githubusercontent.com/cboar/mongodb-extras/main/docs/public/social-preview.png)](https://cboar.github.io/mongodb-extras/)

# mongodb-extras

[![npm version](https://img.shields.io/npm/v/mongodb-extras)](https://www.npmjs.com/package/mongodb-extras)
[![Release](https://github.com/cboar/mongodb-extras/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/cboar/mongodb-extras/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/npm/l/mongodb-extras)](https://github.com/cboar/mongodb-extras/blob/main/LICENSE)

TypeScript projection inference and reference population for the native MongoDB Node.js driver. Define reusable, typed queries without Mongoose or an ORM.

[Documentation](https://cboar.github.io/mongodb-extras/) · [npm package](https://www.npmjs.com/package/mongodb-extras) · [GitHub](https://github.com/cboar/mongodb-extras)

## Features

- **[Typed projections](https://cboar.github.io/mongodb-extras/projections/#select-the-returned-fields):** result types contain only the fields you select, including nested fields. `defineProjection` shares a checked selection with native queries.
- **[Reference population](https://cboar.github.io/mongodb-extras/population/):** replace stored IDs with documents from other collections, including references inside nested objects and arrays. References are loaded in batches, not one query per document.
- **[Missing-reference policies](https://cboar.github.io/mongodb-extras/population/#choose-how-unresolved-references-behave):** return `null`, remove the entry, or throw. The result type follows your choice.
- **[Ordered ID lookups](https://cboar.github.io/mongodb-extras/queries/#findbyids-keep-the-order-of-your-ids):** `findByIds` returns documents in the order of the IDs you pass, with an optional filter.
- **[Grouping](https://cboar.github.io/mongodb-extras/grouping/):** `groupByKey` groups related documents by ObjectId, UUID, date, or any other BSON value.
- **[Native driver access](https://cboar.github.io/mongodb-extras/queries/#read-run-your-own-query):** use your existing collections, filters, and sessions, or run your own query or aggregation through a view.

## Install

```sh
npm install mongodb-extras mongodb
```

The package is ESM-only and requires Node.js 20 or later. It works with MongoDB Node.js driver 6 and 7.

## Quick start

```ts
import { MongoClient, type ObjectId } from 'mongodb'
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
  authorId: ObjectId
}

const client = new MongoClient(process.env.MONGODB_URI!)
const db = client.db('example')

const userPreview = defineView({
  collection: db.collection<User>('users'),
  select: { name: 1 },
})

const articlePreview = defineView({
  collection: db.collection<Article>('articles'),
  select: { title: 1 },
  populate: { authorId: userPreview },
})

const articles = await articlePreview.find({ status: 'published' }, { limit: 20 })
// {
//   _id: ObjectId
//   title: string
//   authorId: { _id: ObjectId, name: string } | null
// }[]
```

Filters can use any field in the collection, including fields the view does not return. A reference with no matching document becomes `null` by default.

## Documentation

- [Getting started](https://cboar.github.io/mongodb-extras/)
- [Projections](https://cboar.github.io/mongodb-extras/projections/)
- [Population](https://cboar.github.io/mongodb-extras/population/)
- [Queries](https://cboar.github.io/mongodb-extras/queries/)
- [Grouping](https://cboar.github.io/mongodb-extras/grouping/)

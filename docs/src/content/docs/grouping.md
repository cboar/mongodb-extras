---
title: Group related MongoDB documents
description: Load one-to-many MongoDB relations in TypeScript by grouping documents by ObjectId, UUID, date, or compound keys with groupByKey.
---

`groupByKey` groups documents by a key, so you can attach related documents to
their parents, such as the comments on each article. Use it when the related
documents store the reference. When the parent stores it, use
[population](/mongodb-extras/population/).

The examples use the collections and views from
[getting started](/mongodb-extras/).

## Attach related documents

Load the parents, load their related documents with one `$in` query, then group
the results:

```ts
import { groupByKey } from 'mongodb-extras'

interface Comment {
  _id: ObjectId
  articleId: ObjectId
  text: string
  createdAt: Date
}

const comments = db.collection<Comment>('comments')
const commentPreview = defineView({
  collection: comments,
  select: { articleId: 1, text: 1 },
})

const publishedArticles = await articlePreview.find({ status: 'published' })
const articleComments = await commentPreview.find(
  { articleId: { $in: publishedArticles.map((article) => article._id) } },
  { sort: { createdAt: 1 } },
)

const commentsByArticle = groupByKey(articleComments, (comment) => comment.articleId)
const articlesWithComments = publishedArticles.map((article) => ({
  ...article,
  comments: commentsByArticle.get(article._id),
}))
```

Each group keeps the order of the query results. If a key has no documents, `get`
returns an empty array. You can also pass results from a native collection query,
because `groupByKey` accepts any array of documents.

If the selector returns `null` or `undefined`, the document is not in any group.

## Choose a key

A key can be any BSON value, such as an ObjectId, UUID, date, or string. Keys
match by value, so you can look up a group with an ObjectId from another query.
String keys are always case-sensitive. For keys stored as numbers, see
[matching numeric keys](/mongodb-extras/queries/#matching-numeric-keys).

## Group by several fields

Return an object from the selector to group by more than one field:

```ts
const byArticleAndText = groupByKey(articleComments, ({ articleId, text }) => ({
  articleId,
  text,
}))

const articleId = new ObjectId('66d8f70a4d0f85c66a813df1')
const duplicates = byArticleAndText.get({ articleId, text: 'First!' })
```

**Use the same field order in the selector and in `get`.** Objects with a
different field order are different keys.

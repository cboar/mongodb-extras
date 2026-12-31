export { PopulateUnresolvedError } from './populate/errors.ts'
export { defineView } from './view/define.ts'
export { defineProjection } from './projection/define.ts'
export { groupByKey } from './lookup/group.ts'
export { lazyDatabase } from './database/lazy.ts'
export { prefixKeys } from './utils/path.ts'

export type { KeyGroups } from './lookup/group.ts'
export type { CollectionSource, LazyDatabase } from './types/collection.ts'
export type {
  DocumentSelection,
  PopulateMap,
  PopulateUnresolvedPolicy,
  View,
  ViewConfig,
  ViewFindByIdsOptions,
  ViewFindOneOptions,
  ViewFindOptions,
  ViewPopulateOptions,
  ViewReadOptions,
} from './types/core.ts'
export type { Projected } from './types/projection.ts'
export type { InferSchema, InferViewDocument, ViewDocument } from './types/schema.ts'

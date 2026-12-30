import type { DocumentSelection } from '../types/core.ts'
import type { SelectionPaths, ValidateSelection } from '../types/projection.ts'

/**
 * Defines a selection that native queries and views can share.
 * Pass the document type first, then the selection: `defineProjection<User>()({ name: 1 })`.
 * Fields that are missing from the document type are type errors.
 */
export function defineProjection<T>(): <const S extends SelectionPaths<T> & DocumentSelection>(
  selection: S & ValidateSelection<T, S>,
) => S {
  return (selection) => selection
}

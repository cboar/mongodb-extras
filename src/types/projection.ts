import type { WithId } from 'mongodb'
import type { DocumentSelection } from './core.ts'
import type { ApplyProjection } from './schema.ts'
import type { IsAny } from './view-validation.ts'

/**
 * The document type a native query returns for a projection, before any population.
 * Pass the document type of the collection and `typeof` a selection from `defineProjection`.
 */
export type Projected<T, S extends DocumentSelection> = ApplyProjection<WithId<T>, S>

type Leaf =
  | string
  | number
  | bigint
  | boolean
  | symbol
  | null
  | undefined
  | Date
  | RegExp
  | Uint8Array
  | ReadonlyMap<any, any>
  | { readonly _bsontype: string }
  | ((...args: any) => unknown)

type IsSame<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

// Fields of unknown shape accept any path.
type HasPath<T, P, Whole = T> =
  IsAny<T> extends true
    ? true
    : unknown extends T
      ? true
      : T extends Leaf
        ? false
        : T extends readonly (infer Item)[]
          ? IsSame<Item, Whole> extends true
            ? false // Recursive arrays, such as JSON values, add no new paths
            : HasPath<Item, P>
          : [keyof T] extends [never]
            ? true
            : P extends keyof T
              ? true
              : P extends `${infer Head}.${infer Rest}`
                ? Head extends keyof T
                  ? HasPath<T[Head], Rest>
                  : false
                : false

/** Maps selected paths that are missing from the document type to `never`. */
export type ValidateSelection<T, S> = {
  [P in keyof S]: string extends P ? S[P] : true extends HasPath<WithId<T>, P> ? S[P] : never
}

type KnownKeys<T> = keyof {
  [K in keyof T as string extends K ? never : K extends string ? K : never]: 1
}

// Validation covers every depth. This limit only bounds editor suggestions, which
// grow exponentially on recursive schemas.
type MaxSuggestedDepth = 3

type SuggestedPath<T, Depth extends 1[] = []> = Depth['length'] extends MaxSuggestedDepth
  ? never
  : unknown extends T
    ? never
    : T extends Leaf
      ? never
      : T extends readonly (infer Item)[]
        ? SuggestedPath<Item, [...Depth, 1]>
        : KnownKeys<T> extends infer K
          ? K extends string & keyof T
            ? K | `${K}.${SuggestedPath<T[K], [...Depth, 1]>}`
            : never
          : never

export type SelectionPaths<T> = { readonly [P in SuggestedPath<WithId<T>>]?: 0 | 1 }

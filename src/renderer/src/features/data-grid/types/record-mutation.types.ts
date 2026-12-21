import type {
    ColumnInfo,
    DatabaseValue
} from '@shared/types/database.types'

import type {
    PrimaryKeyValue
} from './data-edit.types'

export type InsertFieldMode =
    | 'default'
    | 'value'
    | 'null'

export interface InsertField {
    mode: InsertFieldMode
    input: string
}

export type InsertFields = Record<string, InsertField>

export interface InsertColumnMetadata {
    column: ColumnInfo
    generated: boolean
    insertable: boolean
    hasDefault: boolean
}

export interface InsertedRecord {
    id: string

    values: Record<string, DatabaseValue>

    omittedColumns: string[]
}

export interface DeletedRecord {
    id: string

    rowIndex: number

    originalRow: DatabaseValue[]

    primaryKeys: PrimaryKeyValue[]
}

export interface RecordMutationState {
    requestKey: string

    inserted: InsertedRecord[]

    deleted: DeletedRecord[]
}
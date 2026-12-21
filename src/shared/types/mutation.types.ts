import type {
    TableReference
} from './database.types'

export type MutationValue =
    | string
    | number
    | boolean
    | null

export interface MutationColumnValue {
    columnName: string
    value: MutationValue
}

export interface MutationColumnChange {
    columnName: string
    originalValue: MutationValue
    newValue: MutationValue
}

export interface InsertMutation {
    id: string
    type: 'insert'
    values: MutationColumnValue[]
}

export interface UpdateMutation {
    id: string
    type: 'update'

    primaryKeys: MutationColumnValue[]

    changes: MutationColumnChange[]
}

export interface DeleteMutation {
    id: string
    type: 'delete'

    primaryKeys: MutationColumnValue[]

    originalValues: MutationColumnValue[]
}

export type RecordMutation =
    | InsertMutation
    | UpdateMutation
    | DeleteMutation

export interface MutationRequest {
    table: TableReference

    operations: RecordMutation[]
}

export interface MutationOperationResult {
    id: string

    type: RecordMutation['type']

    affectedRows: number

    insertId?: string
}

export interface MutationSummary {
    inserted: number
    updated: number
    deleted: number
    total: number
}

export interface MutationResult {
    committed: true

    operations: MutationOperationResult[]

    summary: MutationSummary

    duration: number
}

export type MutationErrorCode =
    | 'INVALID_MUTATION'
    | 'INVALID_COLUMN'
    | 'INVALID_PRIMARY_KEY'
    | 'READ_ONLY_COLUMN'
    | 'PERMISSION_DENIED'
    | 'RECORD_CONFLICT'
    | 'UNSUPPORTED_TABLE'
    | 'TRANSACTION_FAILED'
    | 'ROLLBACK_FAILED'
    | 'COMMIT_UNKNOWN'

export interface MutationStatement {
    id: string

    type: RecordMutation['type']

    sql: string

    parameters: MutationValue[]
}
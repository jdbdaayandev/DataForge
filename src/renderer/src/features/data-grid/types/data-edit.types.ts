import type {
    DatabaseValue
} from '@shared/types/database.types'

export interface PrimaryKeyValue {
    columnName: string
    value: DatabaseValue
}

export interface CellChange {
    rowIndex: number
    columnIndex: number
    columnName: string

    originalValue: DatabaseValue
    newValue: DatabaseValue

    primaryKeys: PrimaryKeyValue[]
}

export type CellChanges = Record<string, CellChange>

export interface EditingCell {
    rowIndex: number
    columnIndex: number
}

export interface CellValidationResult {
    valid: boolean
    value?: DatabaseValue
    error?: string
}
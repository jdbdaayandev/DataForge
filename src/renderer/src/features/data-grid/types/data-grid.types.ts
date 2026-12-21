import type {
    DatabaseValue,
    QueryColumn,
    ColumnInfo
} from '@shared/types/database.types'

import type {
    CellChanges,
    EditingCell
} from './data-edit.types'

export type DataGridRow = DatabaseValue[]

export type DataGridDensity =
    | 'compact'
    | 'comfortable'
    | 'spacious'

export interface DataGridProps {
    columns: QueryColumn[]
    rows: DataGridRow[]

    density?: DataGridDensity
    showRowNumbers?: boolean
    rowOffset?: number

    selectedRow?: number | null
    onRowSelect?: (index: number) => void

    editable?: boolean
    columnMetadata?: ColumnInfo[]

    changes?: CellChanges
    editingCell?: EditingCell | null

    canEditCell?: (
        rowIndex: number,
        columnIndex: number
    ) => boolean

    onStartEdit?: (
        rowIndex: number,
        columnIndex: number
    ) => void

    onCommitEdit?: (
        value: DatabaseValue
    ) => void

    onCancelEdit?: () => void
}

export interface BinaryValue {
    type: 'binary'
    encoding: 'base64'
    data: string
}
import type {
    DatabaseValue,
    QueryColumn
} from '@shared/types/database.types'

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
}

export interface BinaryValue {
    type: 'binary'
    encoding: 'base64'
    data: string
}
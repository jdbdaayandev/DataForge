export type TableSortDirection = 'asc' | 'desc'

export interface TableSortColumn {

    columnName: string

    direction: TableSortDirection
}
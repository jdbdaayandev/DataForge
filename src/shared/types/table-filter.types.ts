export type TableFilterOperator =
    | 'eq'
    | 'ne'
    | 'gt'
    | 'gte'
    | 'lt'
    | 'lte'
    | 'contains'
    | 'startsWith'
    | 'endsWith'
    | 'isNull'
    | 'isNotNull'

export interface TableFilterCondition {

    columnName: string

    operator: TableFilterOperator

    value?: string
}

export interface TableFilter {

    match: 'all' | 'any'

    conditions: TableFilterCondition[]
}
export type ViewAlgorithm = 'UNDEFINED' | 'MERGE' | 'TEMPTABLE'
export type ViewSecurity = 'INVOKER' | 'DEFINER'
export type ViewCheckOption = 'NONE' | 'LOCAL' | 'CASCADED'
export interface ViewDefinition {
    databaseName: string
    viewName: string
    selectSql: string
    algorithm: ViewAlgorithm
    security: ViewSecurity
    checkOption: ViewCheckOption
}

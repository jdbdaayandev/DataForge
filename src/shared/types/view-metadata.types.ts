import type { ViewAlgorithm, ViewSecurity, ViewCheckOption } from './view-designer.types'

export interface ViewMetadata {
    databaseName: string
    viewName: string
    selectSql: string | null
    algorithm: ViewAlgorithm | null
    security: ViewSecurity | null
    checkOption: ViewCheckOption | null
    definer: string | null
    updatable: boolean | null
    characterSetClient: string | null
    collationConnection: string | null
    createSql: string | null
}

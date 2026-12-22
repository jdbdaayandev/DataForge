export interface TableProperties {
    name: string
    engine: string | null
    collation: string | null
    rowFormat: string | null
    estimatedRows: string | null
    dataBytes: string | null
    indexBytes: string | null
    freeBytes: string | null
    autoIncrement: string | null
    createdAt: string | null
    updatedAt: string | null
    comment: string | null
}

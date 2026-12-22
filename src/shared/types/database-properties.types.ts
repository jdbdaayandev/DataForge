export interface DatabaseProperties {
    name: string
    charset: string
    collation: string
    tables: number
    views: number
    dataBytes: string
    indexBytes: string
    engines: { name: string; tables: number }[]
}

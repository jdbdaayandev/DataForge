import mysql from 'mysql2/promise'
import type { RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { DatabaseCharsetInfo } from '@shared/types/database-charset.types'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function loadDatabaseCharsets(resolve: () => ConnectionConfig): Promise<DatabaseCharsetInfo[]> {
    const config = resolve()
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: undefined, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>(`SELECT CHARACTER_SET_NAME AS charsetName, COLLATION_NAME AS collationName, IS_DEFAULT AS isDefault FROM information_schema.COLLATIONS ORDER BY CHARACTER_SET_NAME, COLLATION_NAME`)
        resolve()
        const groups = new Map<string, DatabaseCharsetInfo>()
        for (const row of rows) {
            const name = row.charsetName, collation = row.collationName
            if (typeof name !== 'string' || typeof collation !== 'string' || !/^[A-Za-z0-9_]+$/.test(name) || !/^[A-Za-z0-9_]+$/.test(collation)) continue
            const group = groups.get(name) ?? { name, defaultCollation: '', collations: [] }
            group.collations.push(collation)
            if (row.isDefault === 'Yes') group.defaultCollation = collation
            groups.set(name, group)
        }
        return [...groups.values()].map(g => ({ ...g, defaultCollation: g.defaultCollation || g.collations[0] }))
    } finally { clearTimeout(timer); connection.destroy() }
}

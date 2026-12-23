import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { DdlDefinition, DdlTarget } from '@shared/types/ddl-viewer.types'
import { buildShowCreateSQL, extractDdlDefinition } from '@shared/utils/ddl-viewer.utils'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function loadDdlDefinition(resolve: () => ConnectionConfig, input: unknown): Promise<DdlDefinition> {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid DDL target.')
    const raw = input as Record<string, unknown>
    if (typeof raw.kind !== 'string' || typeof raw.databaseName !== 'string') throw new Error('Invalid DDL target.')
    const target = (raw.kind === 'database'
        ? { kind: raw.kind, databaseName: raw.databaseName }
        : { kind: raw.kind, databaseName: raw.databaseName, objectName: raw.objectName }) as DdlTarget
    const sql = buildShowCreateSQL(target)
    const config = resolve()
    if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
    const timeout = config.queryTimeout * 1000
    if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 2147483647) throw new Error('Invalid query timeout.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: undefined, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), timeout)
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>(sql)
        resolve()
        return extractDdlDefinition(target, rows)
    } finally {
        clearTimeout(timer)
        connection.destroy()
    }
}

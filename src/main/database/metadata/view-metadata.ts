import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { ViewMetadata } from '@shared/types/view-metadata.types'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function loadViewMetadata(resolve: () => ConnectionConfig, database: string, view: string): Promise<ViewMetadata> {
    const config = resolve()
    if (config.engine !== 'mysql' && config.engine !== 'mariadb') throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: undefined, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    try {
        resolve()
        const [rows] = await connection.query<RowDataPacket[]>(`SELECT VIEW_DEFINITION AS selectSql, CHECK_OPTION AS checkOption, IS_UPDATABLE AS updatable, DEFINER AS definer, SECURITY_TYPE AS security, CHARACTER_SET_CLIENT AS characterSetClient, COLLATION_CONNECTION AS collationConnection FROM information_schema.VIEWS WHERE BINARY TABLE_SCHEMA = BINARY ? AND BINARY TABLE_NAME = BINARY ?`, [database, view])
        resolve()
        if (rows.length !== 1) throw new Error('View not found or not accessible.')
        const row = rows[0]
        const value = (key: string): string | null => row[key] == null ? null : String(row[key])
        const quote = (name: string): string => '`' + name.replace(/`/g, '``') + '`'
        let createSql: string | null = null
        try {
            const [definitions] = await connection.query<RowDataPacket[]>(`SHOW CREATE VIEW ${quote(database)}.${quote(view)}`)
            if (definitions.length === 1 && typeof definitions[0]['Create View'] === 'string') createSql = definitions[0]['Create View']
        } catch (error) {
            // Only permission errors may be represented as unavailable metadata.
            const code = (error as { code?: string }).code
            if (code !== 'ER_TABLEACCESS_DENIED_ERROR' && code !== 'ER_SPECIFIC_ACCESS_DENIED_ERROR' && code !== 'ER_DBACCESS_DENIED_ERROR') throw error
        }
        resolve()
        const algorithm = /^CREATE\s+ALGORITHM\s*=\s*(UNDEFINED|MERGE|TEMPTABLE)\b/i.exec(createSql ?? '')?.[1]?.toUpperCase()
        const security = value('security')
        const checkOption = value('checkOption')
        const updatable = value('updatable')
        return {
            databaseName: database, viewName: view, selectSql: value('selectSql'), createSql,
            algorithm: algorithm === 'UNDEFINED' || algorithm === 'MERGE' || algorithm === 'TEMPTABLE' ? algorithm : null,
            security: security === 'INVOKER' || security === 'DEFINER' ? security : null,
            checkOption: checkOption === 'NONE' || checkOption === 'LOCAL' || checkOption === 'CASCADED' ? checkOption : null,
            updatable: updatable === 'YES' ? true : updatable === 'NO' ? false : null,
            definer: value('definer'), characterSetClient: value('characterSetClient'), collationConnection: value('collationConnection')
        }
    } finally { clearTimeout(timer); connection.destroy() }
}

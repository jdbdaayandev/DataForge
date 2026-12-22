import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'
import type { ProcedureReplacementPreflight } from '@shared/types/procedure-replacement-preflight.types'

/** Read-only advisory inspection. Never authorizes replacement. */
export async function inspectProcedureReplacement(resolve: () => ConnectionConfig, database: string, procedure: string, expected: string): Promise<ProcedureReplacementPreflight> {
    if (![database, procedure].every(v => /^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(v))) throw new Error('Unsupported routine identifier.')
    if (!expected || expected.length > 1000000) throw new Error('Original definition required.')
    const config = resolve()
    if (!['mysql', 'mariadb'].includes(config.engine)) throw new Error('Unsupported database engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database: undefined, multipleStatements: false })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    try {
        const check = async () => {
            resolve()
            const [rows] = await connection.query<RowDataPacket[]>(`SHOW CREATE PROCEDURE \`${database}\`.\`${procedure}\``)
            if (rows.length !== 1 || rows[0]['Create Procedure'] !== expected) throw new Error('Routine changed or definition unavailable. Reload first.')
        }
        await check()
        let directGrantCount: number | null = null
        try {
            const [rows] = await connection.execute<RowDataPacket[]>("SELECT COUNT(*) AS total FROM mysql.procs_priv WHERE Db = ? AND Routine_name = ? AND Routine_type = 'PROCEDURE'", [database, procedure])
            const count = Number(rows[0]?.total)
            if (rows.length === 1 && Number.isSafeInteger(count) && count >= 0) directGrantCount = count
        } catch (error) {
            const code = (error as { code?: string }).code
            if (!['ER_TABLEACCESS_DENIED_ERROR', 'ER_DBACCESS_DENIED_ERROR', 'ER_COLUMNACCESS_DENIED_ERROR', 'ER_SPECIFIC_ACCESS_DENIED_ERROR', 'ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(code ?? '')) throw error
        }
        await check()
        resolve()
        return { directGrantCount, replacementAllowed: false, message: directGrantCount === null ? 'Direct routine grants are unavailable. Replacement blocked.' : 'Direct routine grant count is advisory only. Effective privileges, roles, recovery and concurrent changes are not verified. Replacement blocked.' }
    } finally { clearTimeout(timer); connection.destroy() }
}

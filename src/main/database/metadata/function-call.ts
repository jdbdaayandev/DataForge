import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import { generateFunctionDropDDL } from '@shared/utils/function-designer.utils'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function callFunction(resolve: () => ConnectionConfig, database: string, name: string, expected: string, values: unknown): Promise<{status: 'completed' | 'outcome-unknown'; message: string; results: string}> {
    generateFunctionDropDDL(database, name)
    if (typeof expected !== 'string' || !expected || expected.length > 1000000 || !Array.isArray(values) || values.length > 128 || values.some(v => v !== null && (typeof v !== 'string' || v.length > 8192))) throw new Error('Invalid function call.')
    const config = resolve()
    if (!['mysql', 'mariadb'].includes(config.engine)) throw new Error('Unsupported engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database, multipleStatements: false, supportBigNumbers: true, bigNumberStrings: true, dateStrings: true })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    let dispatched = false
    try {
        resolve()
        const [params] = await connection.execute<RowDataPacket[]>("SELECT ORDINAL_POSITION AS pos FROM information_schema.PARAMETERS WHERE ROUTINE_TYPE = 'FUNCTION' AND BINARY SPECIFIC_SCHEMA = BINARY ? AND BINARY SPECIFIC_NAME = BINARY ? ORDER BY ORDINAL_POSITION", [database, name])
        if (params.length !== values.length + 1 || params.some((p, i) => Number(p.pos) !== i)) throw new Error('Parameter metadata unavailable or changed.')
        const [rows] = await connection.query<RowDataPacket[]>(`SHOW CREATE FUNCTION \`${database}\`.\`${name}\``)
        if (rows.length !== 1 || rows[0]['Create Function'] !== expected) throw new Error('Definition changed or unavailable. Reload first.')
        resolve()
        dispatched = true
        const [result] = await connection.execute(`SELECT \`${database}\`.\`${name}\`(${values.map(() => '?').join(', ')}) AS result`, values)
        const serialized = JSON.stringify(result, (_, v) => typeof v === 'bigint' ? String(v) : v, 2)
        return { status: 'completed', message: serialized.length > 200000 ? 'Completed. Display truncated.' : 'Function completed.', results: serialized.slice(0, 200000) }
    } catch (e) {
        if (!dispatched) throw e
        return { status: 'outcome-unknown', message: 'Execution could not be confirmed. Effects may have occurred. Verify before retrying.', results: '' }
    } finally { clearTimeout(timer); connection.destroy() }
}

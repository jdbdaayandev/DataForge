import mysql, { type RowDataPacket } from 'mysql2/promise'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { ProcedureCallRequest, ProcedureCallResult } from '@shared/types/procedure-call.types'
import { createConnectionOptions } from '../drivers/mysql/mysql.utils'

export async function callProcedure(resolve: () => ConnectionConfig, input: ProcedureCallRequest): Promise<ProcedureCallResult> {
    if (!input || typeof input !== 'object') throw new Error('Invalid call request.')
    const { database, procedure, expected, values } = input
    if ([database, procedure].some(v => typeof v !== 'string' || !/^[A-Za-z0-9_]{1,64}$/.test(v))) throw new Error('Unsupported routine identifier.')
    if (['mysql', 'sys', 'information_schema', 'performance_schema'].includes(database.toLowerCase())) throw new Error('System routines are blocked.')
    if (typeof expected !== 'string' || !expected || expected.length > 1000000 || !Array.isArray(values) || values.length > 128 || values.some(v => v !== null && (typeof v !== 'string' || v.length > 8192))) throw new Error('Invalid call parameters.')
    const config = resolve()
    if (!['mysql', 'mariadb'].includes(config.engine)) throw new Error('Unsupported engine.')
    const connection = await mysql.createConnection({ ...createConnectionOptions(config), database, multipleStatements: false, supportBigNumbers: true, bigNumberStrings: true, dateStrings: true })
    const timer = setTimeout(() => connection.destroy(), config.queryTimeout * 1000)
    let dispatched = false
    try {
        resolve()
        const [params] = await connection.execute<RowDataPacket[]>("SELECT PARAMETER_MODE AS mode, ORDINAL_POSITION AS pos FROM information_schema.PARAMETERS WHERE ROUTINE_TYPE = 'PROCEDURE' AND BINARY SPECIFIC_SCHEMA = BINARY ? AND BINARY SPECIFIC_NAME = BINARY ? ORDER BY ORDINAL_POSITION", [database, procedure])
        if (params.length !== values.length || params.some((p, i) => Number(p.pos) !== i + 1 || !['IN', 'OUT', 'INOUT'].includes(p.mode))) throw new Error('Parameter metadata changed or is unavailable.')
        const args: string[] = [], bound: (string | null)[] = [], outputs: string[] = []
        for (let i = 0; i < params.length; i++) {
            if (params[i].mode === 'IN') { args.push('?'); bound.push(values[i]); continue }
            const variable = `@df_arg_${i}`
            await connection.execute(`SET ${variable} = ?`, [params[i].mode === 'OUT' ? null : values[i]])
            args.push(variable); outputs.push(`${variable} AS arg_${i + 1}`)
        }
        const [definitions] = await connection.query<RowDataPacket[]>(`SHOW CREATE PROCEDURE \`${database}\`.\`${procedure}\``)
        if (definitions.length !== 1 || definitions[0]['Create Procedure'] !== expected) throw new Error('Procedure definition changed or is unavailable. Reload it.')
        resolve()
        dispatched = true
        const [result] = await connection.execute(`CALL \`${database}\`.\`${procedure}\`(${args.join(', ')})`, bound)
        const output = outputs.length ? (await connection.query(`SELECT ${outputs.join(', ')}`))[0] : []
        const serialized = JSON.stringify({ result, output }, (_, v) => typeof v === 'bigint' ? String(v) : v, 2)
        return { status: 'completed', message: serialized.length > 200000 ? 'Call completed. Display truncated.' : 'Call completed.', results: serialized.slice(0, 200000) }
    } catch (e) {
        if (!dispatched) throw e
        return { status: 'outcome-unknown', message: 'Call or result retrieval failed. Effects may have occurred. Do not retry blindly. ' + String(e), results: '' }
    } finally { clearTimeout(timer); connection.destroy() }
}

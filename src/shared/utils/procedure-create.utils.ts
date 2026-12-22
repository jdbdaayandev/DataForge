import type { ProcedureDefinition } from '../types/procedure-designer.types'
import { generateProcedureDDL, normalizeProcedureBody } from './procedure-designer.utils'

/** Deliberately narrower than the draft validator. No arbitrary SQL is accepted. */
export function generateProtectedProcedureDDL(definition: ProcedureDefinition): string {
    const sql = generateProcedureDDL(definition)
    if (definition.security !== 'INVOKER' || !['READS SQL DATA', 'CONTAINS SQL'].includes(definition.dataAccess)) throw new Error('Direct creation currently requires INVOKER and read-only routine characteristics.')
    const body = normalizeProcedureBody(definition.body)
    if (!/^[\x20-\x7e\t\r\n]+$/.test(body)) throw new Error('Unsupported routine characters.')
    const inner = body.replace(/^BEGIN\s+/i, '').replace(/\s+END$/i, '')
    const identifier = '[A-Za-z_][A-Za-z0-9_]{0,63}'
    const select = new RegExp(`^SELECT\\s+(?:[0-9]{1,15}|${identifier}(?:\\s*,\\s*${identifier})*\\s+FROM\\s+${identifier}(?:\\s+WHERE\\s+${identifier}\\s*=\\s*(?:${identifier}|[0-9]{1,15}))?)$`, 'i')
    for (const statement of inner.split(';').slice(0, -1)) {
        if (!select.test(statement.trim())) throw new Error('Direct Save supports simple SELECT statements only (no functions, variables, joins or writes).')
    }
    return sql
}

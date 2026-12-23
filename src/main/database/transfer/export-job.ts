import type { ExportJobStatus, ExportSelection } from '../../../shared/types/data-transfer.types'
import { quoteMySQLIdentifier } from '../drivers/mysql/mysql.utils'

const jobs = new Map<number, ExportJobStatus & { cancelled: boolean }>()
export function beginExport(owner: number): void { jobs.set(owner, { processedRows: 0, stage: 'Reading records', cancellable: true, cancelled: false }) }
export function endExport(owner: number): void { jobs.delete(owner) }
export function exportStatus(owner: number): ExportJobStatus | null { const j = jobs.get(owner); return j ? { processedRows: j.processedRows, totalRows: j.totalRows, stage: j.stage, cancellable: j.cancellable } : null }
export function cancelExport(owner: number): boolean { const j = jobs.get(owner); if (!j?.cancellable) return false; j.cancelled = true; j.stage = 'Cancelling'; return true }
export class ExportCancelled extends Error {}
export function checkExport(owner: number): void { if (jobs.get(owner)?.cancelled) throw new ExportCancelled('Export cancelled.') }
export function reportExport(owner: number, processedRows: number, totalRows: number): void { checkExport(owner); const j = jobs.get(owner); if (j) Object.assign(j, { processedRows, totalRows, stage: 'Writing file' }) }
export function commitExport(owner: number): void { checkExport(owner); const j = jobs.get(owner); if (j) Object.assign(j, { cancellable: false, stage: 'Finalizing file' }) }

export function buildExportSelect(table: string, metadata: unknown, input: ExportSelection, sql = false): string {
    if (!Array.isArray(metadata)) throw new Error('Unable to read column metadata.')
    const columns = metadata.map((r: unknown) => {
        if (!Array.isArray(r) || typeof r[0] !== 'string' || typeof r[1] !== 'string' || typeof r[6] !== 'string') throw new Error('Invalid column metadata.')
        return { name: r[0] as string, type: r[1] as string, pk: r[4] === 'PRI', generated: /\b(?:VIRTUAL|STORED|PERSISTENT) GENERATED\b/i.test(r[6]) }
    })
    const eligible = columns.filter(c => !sql || !c.generated)
    const names = input.columns ?? eligible.map(c => c.name)
    if (!Array.isArray(names) || !names.length || new Set(names).size !== names.length || names.some(n => typeof n !== 'string' || !eligible.some(c => c.name === n))) throw new Error('Invalid export column selection.')
    if (sql && eligible.some(c => names.includes(c.name) && /^(geometry|point|linestring|polygon|multipoint|multilinestring|multipolygon|geometrycollection)\b/i.test(c.type))) throw new Error('Spatial columns are not supported by SQL export.')
    const limit = input.rowLimit
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 1 || limit > 100000)) throw new Error('Invalid row limit.')
    const pk = columns.filter(c => c.pk).map(c => quoteMySQLIdentifier(c.name))
    if (limit !== undefined && !pk.length) throw new Error('Limited export requires a primary key.')
    return `SELECT ${names.map(quoteMySQLIdentifier).join(', ')} FROM ${table}${limit !== undefined ? ' ORDER BY ' + pk.join(', ') : ''} LIMIT ${limit ?? 100001}`
}

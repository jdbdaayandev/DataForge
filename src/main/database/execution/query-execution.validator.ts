import type { QueryExecutionRequest } from '@shared/types/query-execution.types'

export function validateQueryExecution(input: unknown): QueryExecutionRequest {
    if (!input || typeof input !== 'object') throw new Error('Invalid execution request.')
    const r = input as Record<string, unknown>
    if (typeof r.requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(r.requestId)) throw new Error('Invalid request ID.')
    if (typeof r.connectionId !== 'string' || !r.connectionId.trim() || r.connectionId.length > 255 || r.connectionId.includes('\0')) throw new Error('Invalid connection ID.')
    if (typeof r.expectedConnectedAt !== 'number' || !Number.isSafeInteger(r.expectedConnectedAt) || r.expectedConnectedAt <= 0) throw new Error('Invalid session identity.')
    if (typeof r.sql !== 'string' || !r.sql.trim() || Buffer.byteLength(r.sql, 'utf8') > 1024 * 1024 || r.sql.includes('\0')) throw new Error('SQL must contain 1 to 1048576 bytes without NUL characters.')
    if (r.databaseName !== undefined && (typeof r.databaseName !== 'string' || !r.databaseName.trim() || r.databaseName.length > 255 || r.databaseName.includes('\0'))) throw new Error('Invalid database name.')
    return { requestId: r.requestId.toLowerCase(), connectionId: r.connectionId, expectedConnectedAt: r.expectedConnectedAt, databaseName: r.databaseName as string | undefined, sql: r.sql }
}

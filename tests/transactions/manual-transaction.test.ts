import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConnectionConfig } from '@shared/types/database.types'
import type { ActiveExecution } from '../../src/main/database/execution/query-execution.registry'
import { ManualTransactionManager } from '../../src/main/database/execution/manual-transaction.manager'

const mocks = vi.hoisted(() => ({ createConnection: vi.fn(), query: vi.fn(), destroy: vi.fn() }))
vi.mock('mysql2/promise', () => ({ default: { createConnection: mocks.createConnection } }))
vi.mock('../../src/main/database/drivers/mysql/mysql.utils', () => ({
    createConnectionOptions: () => ({}),
    normalizeDatabaseValue: (value: unknown) => value
}))

const context = { tabId: 'query:1', connectionId: 'test', expectedConnectedAt: 123, databaseName: 'test_db' }
const config = { engine: 'mysql', queryTimeout: 5 } as ConnectionConfig
let manager: ManualTransactionManager

function execution(transactionId: string, sql = 'SELECT 1 AS test'): ActiveExecution {
    return { ownerId: 1, cancelled: false, dispatched: false, request: { ...context, transactionId, requestId: 'test-request', sql } }
}

beforeEach(() => {
    vi.resetAllMocks()
    mocks.createConnection.mockResolvedValue({ query: mocks.query, destroy: mocks.destroy })
    mocks.query.mockResolvedValue([[], []])
    manager = new ManualTransactionManager(() => config)
})
afterEach(() => manager.shutdown())

describe('manual transaction safety', () => {
    it('starts read-only and reuses the physical connection', async () => {
        const info = await manager.begin(1, context)
        expect(info.readOnly).toBe(true)
        expect(mocks.query).toHaveBeenCalledWith(expect.objectContaining({ sql: 'START TRANSACTION READ ONLY' }))
        mocks.query.mockResolvedValueOnce([[[1]], [{ name: 'test', columnType: 3 }]])
        expect((await manager.run(1, execution(info.transactionId))).status).toBe('completed')
        expect(mocks.createConnection).toHaveBeenCalledTimes(1)
        expect(mocks.destroy).not.toHaveBeenCalled()
    })
    it('rejects duplicate transactions and isolates window ownership', async () => {
        const info = await manager.begin(1, context)
        await expect(manager.begin(1, context)).rejects.toThrow()
        expect(manager.list(2)).toEqual([])
        expect(() => manager.route(2, execution(info.transactionId).request)).toThrow()
        await expect(manager.finish(2, context.tabId, info.transactionId, 'commit')).rejects.toThrow()
    })
    it('rejects missing tokens and mismatched context', async () => {
        const info = await manager.begin(1, context)
        const request = execution(info.transactionId).request
        expect(() => manager.route(1, { ...request, transactionId: undefined })).toThrow()
        expect(() => manager.route(1, { ...request, databaseName: 'other' })).toThrow()
        expect(() => manager.route(1, { ...request, expectedConnectedAt: 456 })).toThrow()
    })
    it.each(['UPDATE users SET active=1', 'CREATE TABLE t(id INT)', 'SELECT SLEEP(1)', 'SELECT 1; SELECT 2', 'SELECT * FROM users FOR UPDATE'])('rejects unsupported SQL: %s', async sql => {
        const info = await manager.begin(1, context)
        expect((await manager.run(1, execution(info.transactionId, sql))).status).toBe('failed')
        expect(mocks.query).toHaveBeenCalledTimes(1)
        expect(manager.list(1)).toHaveLength(1)
    })
    it.each(['commit', 'rollback'] as const)('releases connection after %s', async action => {
        const info = await manager.begin(1, context)
        expect((await manager.finish(1, context.tabId, info.transactionId, action)).status).toBe(action === 'commit' ? 'committed' : 'rolled-back')
        expect(manager.list(1)).toEqual([])
        expect(mocks.destroy).toHaveBeenCalledTimes(1)
        expect(() => manager.route(1, execution(info.transactionId).request)).toThrow()
    })
    it('reports unknown completion on connection failure', async () => {
        const info = await manager.begin(1, context)
        mocks.query.mockRejectedValueOnce(new Error('connection lost'))
        expect((await manager.finish(1, context.tabId, info.transactionId, 'commit')).status).toBe('outcome-unknown')
        expect(manager.list(1)).toEqual([])
        expect(mocks.destroy).toHaveBeenCalled()
    })
    it('cleans up after owner destruction', async () => {
        await manager.begin(1, context)
        manager.cancelOwner(1)
        expect(manager.list(1)).toEqual([])
        expect(mocks.destroy).toHaveBeenCalled()
    })
    it('blocks completion while a query is in flight', async () => {
        const info = await manager.begin(1, context)
        let resolve!: (value: unknown) => void
        mocks.query.mockImplementationOnce(() => new Promise(r => { resolve = r }))
        const pending = manager.run(1, execution(info.transactionId))
        try {
            await expect(manager.finish(1, context.tabId, info.transactionId, 'rollback')).rejects.toThrow()
        } finally {
            resolve([[[1]], [{ name: 'test', columnType: 3 }]])
            await pending
        }
    })
})

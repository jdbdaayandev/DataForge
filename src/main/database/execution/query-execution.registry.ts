import type { Connection } from 'mysql2/promise'
import type { QueryExecutionRequest } from '@shared/types/query-execution.types'

export interface ActiveExecution {
    request: QueryExecutionRequest
    ownerId: number
    cancelled: boolean
    dispatched: boolean
    connection?: Connection
}

export class QueryExecutionRegistry {
    private readonly active = new Map<string, ActiveExecution>()
    private readonly seen = new Set<string>()

    register(request: QueryExecutionRequest, ownerId: number): ActiveExecution {
        if (this.seen.has(request.requestId)) throw new Error('Execution ID already used.')
        if (this.active.size >= 4 || this.seen.size >= 10000) throw new Error('Execution capacity reached.')
        const entry: ActiveExecution = { request, ownerId, cancelled: false, dispatched: false }
        this.seen.add(request.requestId)
        this.active.set(request.requestId, entry)
        return entry
    }

    get(id: string, ownerId: number): ActiveExecution | undefined {
        const entry = this.active.get(id.toLowerCase())
        return entry?.ownerId === ownerId ? entry : undefined
    }

    release(entry: ActiveExecution): void {
        if (this.active.get(entry.request.requestId) === entry) this.active.delete(entry.request.requestId)
    }

    cancel(entry: ActiveExecution): void {
        entry.cancelled = true
        entry.connection?.destroy()
    }

    cancelOwner(ownerId: number): void {
        for (const entry of this.active.values()) {
            if (entry.ownerId === ownerId) this.cancel(entry)
        }
    }

    cancelAll(): void {
        for (const entry of this.active.values()) this.cancel(entry)
    }
}

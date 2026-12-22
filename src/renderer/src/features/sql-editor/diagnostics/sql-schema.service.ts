import { analyzeSchemaDiagnostics, extractSchemaReferences } from '@shared/utils/sql-schema-diagnostics.utils'
import type { SqlDiagnostic } from '@shared/types/sql-diagnostic.types'
import { loadTables, loadColumns } from '../autocomplete/sql-metadata.cache'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'

export async function loadSchemaDiagnostics(source: string, connectionId: string, connectedAt: number, databaseName: string, isCurrent: () => boolean): Promise<SqlDiagnostic[]> {
    const live = () => {
        const state = useConnectionSessionStore.getState()
        return isCurrent() && state.sessions[connectionId]?.status === 'connected' && state.sessions[connectionId]?.connectedAt === connectedAt && !state.pendingIds.includes(connectionId)
    }
    const references = extractSchemaReferences(source)
    if (!references.length || !databaseName || !live()) return []
    try {
        const tables = await loadTables(connectionId, connectedAt, databaseName)
        if (!live()) return []
        const columns = new Map<string, string[]>()
        const targets = new Set<string>()
        for (const ref of references) {
            if (!ref.columns.length) continue
            const matches = tables.filter(t => t.toLowerCase() === ref.table.name.toLowerCase())
            const actual = matches.find(t => t === ref.table.name) ?? (matches.length === 1 ? matches[0] : undefined)
            if (actual) targets.add(actual)
        }
        for (const table of Array.from(targets).slice(0, 4)) {
            if (!live()) return []
            try {
                const fields = await loadColumns(connectionId, connectedAt, databaseName, table)
                if (!live()) return []
                columns.set(table, fields.map(f => f.name))
            } catch { /* Unavailable metadata is not evidence of an unknown column. */ }
        }
        return live() ? analyzeSchemaDiagnostics(source, { tables, columns }) : []
    } catch { return [] }
}

import { useEffect } from 'react'
import type * as Monaco from 'monaco-editor'
import { monaco } from '../config/monaco.config'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useTabsStore } from '@/features/workspace/stores/tabs.store'
import type { QueryTab } from '@/features/workspace/types/tab.types'
import { getSqlContext, quoteIdentifier, SQL_KEYWORDS, SQL_FUNCTIONS } from '../autocomplete/sql-context.utils'
import { loadTables, loadColumns } from '../autocomplete/sql-metadata.cache'

export function useSqlAutocomplete(tab: QueryTab, active: boolean, instance: Monaco.editor.IStandaloneCodeEditor | null, databases: string[]) {
    const session = useConnectionSessionStore(s => tab.connectionId ? s.sessions[tab.connectionId] : undefined)
    const pending = useConnectionSessionStore(s => !!tab.connectionId && s.pendingIds.includes(tab.connectionId))
    const connectedAt = session?.connectedAt
    const connected = session?.status === 'connected' && !pending && typeof connectedAt === 'number'
    const databaseKey = JSON.stringify(databases)
    useEffect(() => {
        const model = instance?.getModel()
        if (!active || !model) return
        let disposed = false
        const id = tab.connectionId
        const db = tab.databaseName
        const names: string[] = JSON.parse(databaseKey)
        function valid() {
            const store = useTabsStore.getState()
            const current = store.tabs.find(t => t.id === tab.id)
            return !disposed && store.activeTabId === tab.id && current?.type === 'query' && current.connectionId === id && current.databaseName === db
        }
        function live() {
            if (!id || !connected) return false
            const state = useConnectionSessionStore.getState()
            return valid() && state.sessions[id]?.status === 'connected' && state.sessions[id]?.connectedAt === connectedAt && !state.pendingIds.includes(id)
        }
        const provider = monaco.languages.registerCompletionItemProvider('sql', {
            triggerCharacters: ['.'],
            async provideCompletionItems(target, position, _context, token) {
                if (target !== model || !valid() || token.isCancellationRequested) return { suggestions: [] }
                const version = target.getVersionId()
                const word = target.getWordUntilPosition(position)
                const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn)
                const offset = target.getOffsetAt(position)
                const context = getSqlContext(target.getValue(), offset)
                const suggestions: Monaco.languages.CompletionItem[] = []
                const K = monaco.languages.CompletionItemKind
                const add = (label: string, kind: Monaco.languages.CompletionItemKind, insertText = label, detail = '', sortText = '2'+label) => {
                    suggestions.push({ label, kind, insertText, detail, range, sortText })
                }
                if (context.blocked) return { suggestions: [] }
                if (!context.qualifier && !context.tablePosition) {
                    SQL_KEYWORDS.forEach(k => add(k, K.Keyword))
                    SQL_FUNCTIONS.forEach(k => add(k, K.Function, k+'()', 'SQL function', '3'+k))
                }
                if (live() && id && connectedAt !== undefined) {
                    try {
                        if (!context.qualifier && context.tablePosition) names.forEach(n => add(n, K.Module, quoteIdentifier(n), 'Database', '1'+n))
                        const targetDb = context.tablePosition && context.qualifier && names.includes(context.qualifier) ? context.qualifier : db
                        if (targetDb) {
                            const tables = await loadTables(id, connectedAt, targetDb)
                            if (!live() || token.isCancellationRequested) return { suggestions: [] }
                            if (context.tablePosition || !context.qualifier) tables.forEach(t => add(t, K.Class, quoteIdentifier(t), targetDb, '1'+t))
                            if (!context.tablePosition) {
                                const refs = context.qualifier ? [context.aliases.get(context.qualifier.toLowerCase()) ?? context.qualifier] : [...new Set(context.aliases.values())].slice(0, 4)
                                for (const table of refs) {
                                    if (!tables.includes(table) || !live() || token.isCancellationRequested) continue
                                    const columns = await loadColumns(id, connectedAt, targetDb, table)
                                    columns.forEach(c => add(c.name, K.Field, quoteIdentifier(c.name), `${table} · ${c.type}`, '0'+c.name))
                                }
                            }
                        }
                    } catch { /* Metadata failures must not prevent keyword completion. */ }
                    if (!live()) return { suggestions: [] }
                }
                if (!valid() || token.isCancellationRequested || target.getVersionId() !== version) return { suggestions: [] }
                return { suggestions: suggestions.slice(0, 1500) }
            }
        })
        return () => { disposed = true; provider.dispose() }
    }, [active, instance, tab.id, tab.connectionId, tab.databaseName, connectedAt, connected, databaseKey])
}

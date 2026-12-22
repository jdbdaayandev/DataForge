import { useEffect, useRef, useState } from 'react'
import { Code2, Save } from 'lucide-react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { generateTableDuplicateDDL } from '@shared/utils/table-duplicate.utils'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useMetadataStore } from '@/features/explorer/stores/metadata.store'
import { notify } from '@/features/notifications/stores/notification.store'
export type DuplicateTableTarget = { connectionId: string; connectedAt: number; databaseName: string; tableName: string }
export default function DuplicateTableDialog({ target, onClose }: { target: DuplicateTableTarget; onClose: () => void }): React.JSX.Element {
    const ref = useRef<HTMLDialogElement>(null)
    const busy = useRef(false)
    const [name, setName] = useState(`${target.tableName}_copy`)
    const [withData, setWithData] = useState(false)
    const [preview, setPreview] = useState(false)
    const [saving, setSaving] = useState(false)
    const [uncertain, setUncertain] = useState(false)
    const [error, setError] = useState('')
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt
    useEffect(() => { const d = ref.current; d?.showModal(); return () => { if (d?.open) d.close() } }, [])
    let sql = '', validation = ''
    let statements: string[] = []
    try { statements = generateTableDuplicateDDL(target.databaseName, target.tableName, name, withData); sql = statements.join('\n\n') } catch (e) { validation = e instanceof Error ? e.message : String(e) }
    function current() {
        const s = useConnectionSessionStore.getState()
        return !s.pendingIds.includes(target.connectionId) && s.sessions[target.connectionId]?.status === 'connected' && s.sessions[target.connectionId]?.connectedAt === target.connectedAt
    }
    async function save() {
        if (!sql || !live || busy.current || uncertain || !current()) return
        if (!window.confirm(`Duplicate table on ${session?.name ?? target.connectionId}?\n\n${sql}\n\nForeign keys and triggers are not copied. Copying records may take time. A failed copy can leave the new table behind.`)) return
        busy.current = true; setSaving(true); setError('')
        let dispatched = false, completed = false
        try {
            const tables = await window.dataforge.database.metadata.tables(target.connectionId, target.databaseName)
            if (!tables.success) throw new Error(tables.error.message)
            if (!tables.data.some(t => t.type === 'table' && t.name === target.tableName)) throw new Error('Source table no longer exists.')
            if (tables.data.some(t => t.name.toLowerCase() === name.toLowerCase())) throw new Error('Destination name already exists.')
            if (!current()) throw new Error('Connection changed. Reopen this dialog.')
            if (withData) {
                const structure = await window.dataforge.database.metadata.structure(target.connectionId, { databaseName: target.databaseName, tableName: target.tableName })
                if (!structure.success) throw new Error(structure.error.message)
                if (!structure.data.columns.length || structure.data.columns.some(c => !c.mysqlAttributes || c.mysqlAttributes.generationExpression || /generated|invisible/i.test(c.mysqlAttributes.extra))) throw new Error('Data copying requires ordinary visible columns. Use structure-only for unsupported columns.')
            }
            for (const statement of statements) {
                if (!current()) throw new Error('Connection changed. Verify whether the destination was created.')
                dispatched = true
                const result = await window.dataforge.database.query.run({ requestId: crypto.randomUUID(), connectionId: target.connectionId, expectedConnectedAt: target.connectedAt, databaseName: target.databaseName, sql: statement, guardianReviewed: true })
                if (!result.success) throw new Error(result.error.message)
                if (result.data.status !== 'completed') throw new Error(result.data.message)
            }
            completed = true
            notify({ type: 'success', title: 'Table duplicated', message: `${target.tableName} → ${name}` })
            if (!current()) throw new Error('Reconnect and refresh the Explorer.')
            await useMetadataStore.getState().loadTables(target.connectionId, target.databaseName, true)
            const entry = useMetadataStore.getState().connections[target.connectionId]?.tables[target.databaseName]
            if (!current() || !entry?.isLoaded || entry.isLoading || entry.error || !entry.data.some(t => t.name === name)) throw new Error('Refresh the Explorer manually to see the new table.')
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e)
            if (completed) notify({ type: 'warning', title: 'Refresh required', message })
            else { if (dispatched) { setUncertain(true); if (current()) void useMetadataStore.getState().loadTables(target.connectionId, target.databaseName, true).catch(() => undefined) }; setError(message + (dispatched ? ' The destination may exist or contain partial data. Refresh and verify server state before retrying.' : '')) }
        } finally { busy.current = false; setSaving(false); if (completed) onClose() }
    }
    return <dialog ref={ref} onCancel={e => { e.preventDefault(); if (!busy.current) onClose() }} className="no-drag m-auto w-[min(520px,95vw)] rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <h2 className="mb-4 text-lg font-semibold">Duplicate Table</h2>
        <div className="space-y-3 text-sm">
            <Input label="Database" value={target.databaseName} readOnly />
            <Input label="Source table" value={target.tableName} readOnly />
            <Input label="New table name" value={name} disabled={saving || uncertain} onChange={e => setName(e.target.value)} />
            <label className="flex items-center gap-2"><input type="checkbox" checked={withData} disabled={saving || uncertain} onChange={e => setWithData(e.target.checked)} /> Include existing records</label>
            <p className="text-warning">Foreign keys and triggers are not copied. Data copying is not atomic with table creation.</p>
            {!live && <p className="text-danger">Connection changed. Reopen this dialog.</p>}
            {validation && <p className="text-danger">{validation}</p>}
            {error && <p role="alert" className="text-danger">{error}</p>}
            {uncertain && <p className="text-warning">Verify the server state before reopening this dialog.</p>}
        </div>
        {preview && <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-md border border-border bg-background p-3 font-mono text-xs">{sql}</pre>}
        <footer className="mt-5 flex items-center gap-2"><Button variant="outline" disabled={!sql || saving} onClick={() => setPreview(v => !v)}><Code2 size={15}/>{preview ? 'Hide SQL' : 'Preview SQL'}</Button><div className="flex-1"/><Button variant="ghost" disabled={saving} onClick={onClose}>Cancel</Button><Button loading={saving} disabled={!sql || !live || uncertain} onClick={() => void save()}><Save size={15}/>Save</Button></footer>
    </dialog>
}

import { useEffect, useRef, useState } from 'react'
import { Code2, Trash2 } from 'lucide-react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { generateViewDropDDL } from '@shared/utils/view-designer.utils'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useMetadataStore } from '@/features/explorer/stores/metadata.store'
import { useTabsStore } from '@/features/workspace/stores/tabs.store'
import { notify } from '@/features/notifications/stores/notification.store'
export type DropViewTarget = { connectionId: string; connectedAt: number; databaseName: string; viewName: string }
export default function DropViewDialog({ target, onClose }: { target: DropViewTarget; onClose: () => void }): React.JSX.Element {
    const ref = useRef<HTMLDialogElement>(null)
    const busy = useRef(false)
    const [name, setName] = useState('')
    const [preview, setPreview] = useState(false)
    const [saving, setSaving] = useState(false)
    const [uncertain, setUncertain] = useState(false)
    const [error, setError] = useState('')
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt
    useEffect(() => { const d = ref.current; d?.showModal(); return () => { if (d?.open) d.close() } }, [])
    let sql = '', validation = ''
    try { sql = generateViewDropDDL(target.databaseName, target.viewName) } catch (e) { validation = e instanceof Error ? e.message : String(e) }
    function current() {
        const s = useConnectionSessionStore.getState()
        return !s.pendingIds.includes(target.connectionId) && s.sessions[target.connectionId]?.status === 'connected' && s.sessions[target.connectionId]?.connectedAt === target.connectedAt
    }
    function assertNoOpenView() {
        if (useTabsStore.getState().tabs.some(t => (t.type === 'table' || t.type === 'object') && t.node.connectionId === target.connectionId && t.node.databaseName === target.databaseName && (t.node.tableName ?? t.node.name).toLowerCase() === target.viewName.toLowerCase())) throw new Error('Close the source view tabs before dropping it. Save or discard pending edits first.')
    }
    async function save() {
        if (!sql || name !== target.viewName || !live || busy.current || uncertain || !current()) return
        if (!window.confirm(`Permanently delete the view definition on ${session?.name ?? target.connectionId}?\n\n${sql}\n\nThis cannot be rolled back.`)) return
        busy.current = true; setSaving(true); setError('')
        let dispatched = false, completed = false
        try {
            assertNoOpenView()
            const tables = await window.dataforge.database.metadata.tables(target.connectionId, target.databaseName)
            if (!tables.success) throw new Error(tables.error.message)
            if (!tables.data.some(t => t.type === 'view' && t.name === target.viewName)) throw new Error('Source view no longer exists.')
            if (!current()) throw new Error('Connection changed. Reopen this dialog.')
            assertNoOpenView()
            dispatched = true
            const result = await window.dataforge.database.query.run({ requestId: crypto.randomUUID(), connectionId: target.connectionId, expectedConnectedAt: target.connectedAt, databaseName: target.databaseName, sql, guardianReviewed: true })
            if (!result.success) throw new Error(result.error.message)
            if (result.data.status !== 'completed') {
                if (result.data.status === 'outcome-unknown') setUncertain(true)
                setError(result.data.message); return
            }
            completed = true
            notify({ type: 'success', title: 'View dropped', message: `${target.databaseName}.${target.viewName} deleted.` })
            if (!current()) throw new Error('Reconnect and refresh the Explorer.')
            await useMetadataStore.getState().loadTables(target.connectionId, target.databaseName, true)
            const entry = useMetadataStore.getState().connections[target.connectionId]?.tables[target.databaseName]
            if (!current() || !entry?.isLoaded || entry.isLoading || entry.error || entry.data.some(t => t.name === target.viewName)) throw new Error('Refresh the Explorer manually to update view metadata.')
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e)
            if (completed) notify({ type: 'warning', title: 'Refresh required', message })
            else { if (dispatched) setUncertain(true); setError(message + (dispatched ? ' Verify server state before retrying.' : '')) }
        } finally { busy.current = false; setSaving(false); if (completed) onClose() }
    }
    return <dialog ref={ref} onCancel={e => { e.preventDefault(); if (!busy.current) onClose() }} className="no-drag m-auto w-[min(520px,95vw)] rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <h2 className="mb-4 text-lg font-semibold">Drop View</h2>
        <div className="space-y-3 text-sm">
            <Input label="Database" value={target.databaseName} readOnly />
            <Input label="View name" value={target.viewName} readOnly />
            <Input label="Type the exact view name to confirm" value={name} disabled={saving || uncertain} onChange={e => setName(e.target.value)} />
            <p className="text-danger">The view definition will be permanently removed. Underlying table records are not deleted. Dependent views and applications may break. This operation cannot be rolled back. Close open view tabs first.</p>
            {!live && <p className="text-danger">Connection changed. Reopen this dialog.</p>}
            {validation && <p className="text-danger">{validation}</p>}
            {error && <p role="alert" className="text-danger">{error}</p>}
            {uncertain && <p className="text-warning">Verify the server state before reopening this dialog.</p>}
        </div>
        {preview && <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-md border border-border bg-background p-3 font-mono text-xs">{sql}</pre>}
        <footer className="mt-5 flex items-center gap-2"><Button variant="outline" disabled={!sql || saving} onClick={() => setPreview(v => !v)}><Code2 size={15}/>{preview ? 'Hide SQL' : 'Preview SQL'}</Button><div className="flex-1"/><Button variant="ghost" disabled={saving} onClick={onClose}>Cancel</Button><Button loading={saving} variant="danger" disabled={!sql || name !== target.viewName || !live || uncertain} onClick={() => void save()}><Trash2 size={15}/>Drop</Button></footer>
    </dialog>
}

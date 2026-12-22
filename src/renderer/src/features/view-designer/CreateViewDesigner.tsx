import { useEffect, useRef, useState } from 'react'
import { Code2, Save } from 'lucide-react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useMetadataStore } from '@/features/explorer/stores/metadata.store'
import { notify } from '@/features/notifications/stores/notification.store'
import { generateViewDDL } from '@shared/utils/view-designer.utils'
import type { ViewDefinition } from '@shared/types/view-designer.types'

export type CreateViewTarget = { connectionId: string; connectedAt: number; databaseName: string }
const options = (values: string[]) => values.map(value => ({ value, label: value }))
export default function CreateViewDesigner({ target, onClose }: { target: CreateViewTarget; onClose: () => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const busy = useRef(false)
    const [design, setDesign] = useState<ViewDefinition>({ databaseName: target.databaseName, viewName: '', selectSql: 'SELECT ', algorithm: 'UNDEFINED', security: 'INVOKER', checkOption: 'NONE' })
    const [dirty, setDirty] = useState(false)
    const [preview, setPreview] = useState(false)
    const [saving, setSaving] = useState(false)
    const [uncertain, setUncertain] = useState(false)
    const [error, setError] = useState('')
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(session.engine)
    let sql = '', validation = ''
    try { sql = generateViewDDL('create', design) } catch (e) { validation = e instanceof Error ? e.message : String(e) }
    useEffect(() => { const d = dialog.current; d?.showModal(); return () => { if (d?.open) d.close() } }, [])
    function change(patch: Partial<ViewDefinition>) {
        if (busy.current || uncertain) return
        setDesign(d => ({ ...d, ...patch })); setDirty(true); setError('')
    }
    function close() { if (!busy.current && (!dirty || window.confirm('Discard this view design?'))) onClose() }
    function current() {
        const s = useConnectionSessionStore.getState(), c = s.sessions[target.connectionId]
        return !s.pendingIds.includes(target.connectionId) && c?.status === 'connected' && c.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(c.engine)
    }
    async function save() {
        if (!sql || !live || !current() || busy.current || uncertain) return
        if (!window.confirm(`Create view on ${session?.name ?? target.connectionId}?\n\n${sql}\n\nDDL may implicitly commit.${design.security === 'DEFINER' ? '\nDEFINER security uses the creator account privileges.' : ''}`)) return
        busy.current = true; setSaving(true); setError('')
        let dispatched = false, completed = false
        try {
            const tables = await window.dataforge.database.metadata.tables(target.connectionId, target.databaseName)
            if (!tables.success) throw new Error(tables.error.message)
            if (tables.data.some(t => t.name.toLowerCase() === design.viewName.toLowerCase())) throw new Error('A table or view with this name already exists.')
            if (!current()) throw new Error('Connection changed. Reopen the designer.')
            dispatched = true
            const result = await window.dataforge.database.query.run({ requestId: crypto.randomUUID(), connectionId: target.connectionId, expectedConnectedAt: target.connectedAt, databaseName: target.databaseName, sql, guardianReviewed: true })
            if (!result.success) throw new Error(result.error.message)
            if (result.data.status !== 'completed') {
                if (result.data.status === 'outcome-unknown') setUncertain(true)
                setError(result.data.message); return
            }
            completed = true
            notify({ type: 'success', title: 'View created', message: `${target.databaseName}.${design.viewName}` })
            if (!current()) throw new Error('Reconnect and refresh the Explorer.')
            await useMetadataStore.getState().loadTables(target.connectionId, target.databaseName, true)
            const entry = useMetadataStore.getState().connections[target.connectionId]?.tables[target.databaseName]
            if (!current() || !entry?.isLoaded || entry.isLoading || entry.error || !entry.data.some(t => t.name === design.viewName)) throw new Error('Refresh the Explorer manually to see the new view.')
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e)
            if (completed) notify({ type: 'warning', title: 'Refresh required', message })
            else { if (dispatched) setUncertain(true); setError(message + (dispatched ? ' Verify server state before retrying.' : '')) }
        } finally { busy.current = false; setSaving(false); if (completed) onClose() }
    }
    return <dialog ref={dialog} onCancel={e => { e.preventDefault(); close() }} className="no-drag m-auto max-h-[90vh] w-[min(900px,95vw)] overflow-auto rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <header className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">New View</h2><span className="text-xs text-muted">{target.databaseName}</span></header>
        {!live && <p role="alert" className="mb-2 text-sm text-danger">Connection changed. Reopen the designer.</p>}
        <fieldset disabled={saving || uncertain} className="min-w-0 space-y-3">
            <Input label="View name" value={design.viewName} onChange={e => change({ viewName: e.target.value })} />
            <div className="grid grid-cols-3 gap-3">
                <Select label="Algorithm" value={design.algorithm} options={options(['UNDEFINED', 'MERGE', 'TEMPTABLE'])} onValueChange={v => change({ algorithm: v as ViewDefinition['algorithm'] })} />
                <Select label="SQL Security" value={design.security} options={options(['INVOKER', 'DEFINER'])} onValueChange={v => change({ security: v as ViewDefinition['security'] })} />
                <Select label="Check option" value={design.checkOption} options={options(['NONE', 'LOCAL', 'CASCADED'])} onValueChange={v => change({ checkOption: v as ViewDefinition['checkOption'] })} />
            </div>
            {design.security === 'DEFINER' && <p className="text-xs text-warning">The view runs with its definer's privileges. Use INVOKER unless elevated access is intended.</p>}
            <p className="text-xs font-medium">SELECT definition</p>
            <div className="h-[260px] overflow-hidden rounded-md border border-border"><SqlEditor value={design.selectSql} onChange={v => change({ selectSql: v })} readOnly={saving || uncertain} /></div>
        </fieldset>
        {validation && dirty && <p role="alert" className="mt-2 text-sm text-danger">{validation}</p>}
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        {uncertain && <p className="mt-2 text-sm text-warning">Verify server state before reopening this designer.</p>}
        {preview && <pre className="mt-3 max-h-40 overflow-auto rounded border border-border bg-background p-3 text-xs">{sql || 'Resolve validation issues first.'}</pre>}
        <footer className="mt-4 flex items-center gap-2"><Button variant="outline" disabled={!sql || saving} onClick={() => setPreview(v => !v)}><Code2 size={15}/>{preview ? 'Hide SQL' : 'Preview SQL'}</Button><div className="flex-1"/><Button variant="ghost" disabled={saving} onClick={close}>Cancel</Button><Button loading={saving} disabled={!sql || !live || uncertain} onClick={() => void save()}><Save size={15}/>Save</Button></footer>
    </dialog>
}

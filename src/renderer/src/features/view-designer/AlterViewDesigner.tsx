import { useEffect, useRef, useState } from 'react'
import { Code2, Save } from 'lucide-react'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import Select from '@/components/ui/Select'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useMetadataStore } from '@/features/explorer/stores/metadata.store'
import { notify } from '@/features/notifications/stores/notification.store'
import { useTabsStore } from '@/features/workspace/stores/tabs.store'
import type { ViewMetadata } from '@shared/types/view-metadata.types'
import { generateAlterViewDDL } from '@shared/utils/view-designer.utils'
import type { ViewDefinition } from '@shared/types/view-designer.types'

export type AlterViewTarget = { connectionId: string; connectedAt: number; databaseName: string; viewName: string }
const options = (values: string[]) => values.map(value => ({ value, label: value }))
export default function AlterViewDesigner({ target, onClose }: { target: AlterViewTarget; onClose: () => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const busy = useRef(false)
    const [design, setDesign] = useState<ViewDefinition>({ databaseName: target.databaseName, viewName: target.viewName, selectSql: 'SELECT ', algorithm: 'UNDEFINED', security: 'INVOKER', checkOption: 'NONE' })
    const [original, setOriginal] = useState<ViewMetadata | null>(null)
    const [loading, setLoading] = useState(true)
    const [dirty, setDirty] = useState(false)
    const [preview, setPreview] = useState(false)
    const [saving, setSaving] = useState(false)
    const [uncertain, setUncertain] = useState(false)
    const [error, setError] = useState('')
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(session.engine)
    let sql = '', validation = ''
    try { if (original) {
        sql = generateAlterViewDDL(design, original.createSql ?? '', original.definer ?? '')
    } } catch (e) { validation = e instanceof Error ? e.message : String(e) }
    useEffect(() => { const d = dialog.current; d?.showModal(); return () => { if (d?.open) d.close() } }, [])
    useEffect(() => {
        let active = true
        void (async () => {
            try {
                const result = await window.dataforge.database.metadata.viewMetadata(target.connectionId, target.connectedAt, target.databaseName, target.viewName)
                if (!result.success) throw new Error(result.error.message)
                const m = result.data
                if (!m.selectSql || !m.algorithm || !m.security || !m.checkOption || !m.createSql || !m.definer) throw new Error('Complete view metadata is required before editing.')
                if (!active) return
                setDesign({ databaseName: target.databaseName, viewName: target.viewName, selectSql: m.selectSql, algorithm: m.algorithm, security: m.security, checkOption: m.checkOption })
                setOriginal(m)
            } catch (e) { if (active) setError(e instanceof Error ? e.message : String(e)) }
            finally { if (active) setLoading(false) }
        })()
        return () => { active = false }
    }, [target.connectionId, target.connectedAt, target.databaseName, target.viewName])
    function assertClosed() {
        if (useTabsStore.getState().tabs.some(t => (t.type === 'table' || t.type === 'object') && t.node.connectionId === target.connectionId && t.node.databaseName === target.databaseName && (t.node.tableName ?? t.node.name).toLowerCase() === target.viewName.toLowerCase())) throw new Error('Close open view tabs before saving.')
    }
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
        if (!original || !dirty || !sql || !live || !current() || busy.current || uncertain) return
        if (!window.confirm(`Alter view on ${session?.name ?? target.connectionId}?\n\n${sql}\n\nDDL may implicitly commit.${design.security === 'DEFINER' ? '\nDEFINER security uses the existing definer account privileges.' : ''}`)) return
        busy.current = true; setSaving(true); setError('')
        let dispatched = false, completed = false
        try {
            assertClosed()
            const fresh = await window.dataforge.database.metadata.viewMetadata(target.connectionId, target.connectedAt, target.databaseName, target.viewName)
            if (!fresh.success) throw new Error(fresh.error.message)
            if (JSON.stringify(fresh.data) !== JSON.stringify(original)) throw new Error('View definition changed. Close and reopen the designer.')
            assertClosed()
            if (!current()) throw new Error('Connection changed. Reopen the designer.')
            dispatched = true
            const result = await window.dataforge.database.query.run({ requestId: crypto.randomUUID(), connectionId: target.connectionId, expectedConnectedAt: target.connectedAt, databaseName: target.databaseName, sql, guardianReviewed: true })
            if (!result.success) throw new Error(result.error.message)
            if (result.data.status !== 'completed') {
                if (result.data.status === 'outcome-unknown') setUncertain(true)
                setError(result.data.message); return
            }
            completed = true
            notify({ type: 'success', title: 'View updated', message: `${target.databaseName}.${design.viewName}` })
            if (!current()) throw new Error('Reconnect and refresh the Explorer.')
            await useMetadataStore.getState().loadTables(target.connectionId, target.databaseName, true)
            const entry = useMetadataStore.getState().connections[target.connectionId]?.tables[target.databaseName]
            if (!current() || !entry?.isLoaded || entry.isLoading || entry.error || !entry.data.some(t => t.name === design.viewName)) throw new Error('Refresh the Explorer manually to see the updated view.')
        } catch (e) {
            const message = e instanceof Error ? e.message : String(e)
            if (completed) notify({ type: 'warning', title: 'Refresh required', message })
            else { if (dispatched) setUncertain(true); setError(message + (dispatched ? ' Verify server state before retrying.' : '')) }
        } finally { busy.current = false; setSaving(false); if (completed) onClose() }
    }
    return <dialog ref={dialog} onCancel={e => { e.preventDefault(); close() }} className="no-drag m-auto max-h-[90vh] w-[min(900px,95vw)] overflow-auto rounded-lg border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-black/60">
        <header className="mb-4 flex items-center justify-between"><h2 className="text-lg font-semibold">Alter View</h2><span className="text-xs text-muted">{target.databaseName}</span></header>
        {!live && <p role="alert" className="mb-2 text-sm text-danger">Connection changed. Reopen the designer.</p>}
        <fieldset disabled={loading || !original || saving || uncertain} className="min-w-0 space-y-3">
            <Input label="View name" value={design.viewName} disabled />
            <div className="grid grid-cols-3 gap-3">
                <Select label="Algorithm" value={design.algorithm} options={options(['UNDEFINED', 'MERGE', 'TEMPTABLE'])} onValueChange={v => change({ algorithm: v as ViewDefinition['algorithm'] })} />
                <Select label="SQL Security" value={design.security} options={options(['INVOKER', 'DEFINER'])} onValueChange={v => change({ security: v as ViewDefinition['security'] })} />
                <Select label="Check option" value={design.checkOption} options={options(['NONE', 'LOCAL', 'CASCADED'])} onValueChange={v => change({ checkOption: v as ViewDefinition['checkOption'] })} />
            </div>
            {design.security === 'DEFINER' && <p className="text-xs text-warning">The view runs with its definer's privileges. Use INVOKER unless elevated access is intended.</p>}
            <p className="text-xs font-medium">SELECT definition</p>
            <div className="h-[260px] overflow-hidden rounded-md border border-border"><SqlEditor value={design.selectSql} onChange={v => change({ selectSql: v })} readOnly={loading || !original || saving || uncertain} /></div>
        </fieldset>
        {loading && <p className="text-sm text-muted">Loading view definition…</p>}
        {original && <p className="text-xs text-muted">Definer: {original.definer} (preserved). Server permissions and connection character settings apply.</p>}
        {validation && original && <p role="alert" className="mt-2 text-sm text-danger">{validation}</p>}
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
        {uncertain && <p className="mt-2 text-sm text-warning">Verify server state before reopening this designer.</p>}
        {preview && <pre className="mt-3 max-h-40 overflow-auto rounded border border-border bg-background p-3 text-xs">{sql || 'Resolve validation issues first.'}</pre>}
        <footer className="mt-4 flex items-center gap-2"><Button variant="outline" disabled={!sql || saving} onClick={() => setPreview(v => !v)}><Code2 size={15}/>{preview ? 'Hide SQL' : 'Preview SQL'}</Button><div className="flex-1"/><Button variant="ghost" disabled={saving} onClick={close}>Cancel</Button><Button loading={saving} disabled={!dirty || !original || !sql || !live || uncertain || loading} onClick={() => void save()}><Save size={15}/>Save</Button></footer>
    </dialog>
}

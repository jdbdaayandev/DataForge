import { useEffect, useState } from 'react'
import { usePreferencesStore } from '@/features/preferences/stores/preferences.store'
import Button from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import type { DdlDefinition, DdlTarget } from '@shared/types/ddl-viewer.types'

export interface DdlViewerTarget {
    connectionId: string
    connectedAt: number
    object: DdlTarget
}

export default function DdlViewer({ target, onClose }: { target: DdlViewerTarget; onClose: () => void }): React.JSX.Element {
    const preferences = usePreferencesStore(s => s.preferences.editor)
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt && ['mysql', 'mariadb'].includes(session.engine)
    const [definition, setDefinition] = useState<DdlDefinition | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [revision, setRevision] = useState(0)
    const [copied, setCopied] = useState(false)
    const [copyError, setCopyError] = useState('')
    useEffect(() => {
        let active = true
        setDefinition(null)
        setError('')
        setCopied(false)
        setCopyError('')
        setLoading(live)
        if (live) {
            void (async () => {
                try {
                    const result = await window.dataforge.database.metadata.ddlDefinition(target.connectionId, target.connectedAt, target.object)
                    if (!active) return
                    const state = useConnectionSessionStore.getState()
                    const current = state.sessions[target.connectionId]
                    if (state.pendingIds.includes(target.connectionId) || current?.status !== 'connected' || current.connectedAt !== target.connectedAt) throw new Error('Connection changed. Reopen the viewer.')
                    if (!result.success) throw new Error(result.error.message)
                    setDefinition(result.data)
                } catch (e) {
                    if (active) setError(e instanceof Error ? e.message : String(e))
                } finally {
                    if (active) setLoading(false)
                }
            })()
        }
        return () => { active = false }
    }, [target, live, revision])
    const name = target.object.kind === 'database' ? target.object.databaseName : `${target.object.databaseName}.${target.object.objectName}`
    const visible = live && !loading ? definition : null
    async function copy() {
        if (!visible) return
        const state = useConnectionSessionStore.getState()
        const current = state.sessions[target.connectionId]
        if (state.pendingIds.includes(target.connectionId) || current?.status !== 'connected' || current.connectedAt !== target.connectedAt) return
        setCopyError('')
        setCopied(false)
        try { await navigator.clipboard.writeText(visible.sql); setCopied(true) }
        catch { setCopyError('Clipboard unavailable. Select and copy the SQL in the editor.') }
    }
    return <Dialog open title="DDL Viewer" description={`${target.object.kind.toUpperCase()} · ${name}`} onClose={onClose} className="no-drag max-w-[min(1000px,95vw)]" footer={<div className="flex w-full items-center gap-2"><Button variant="outline" disabled={!live || loading} onClick={() => setRevision(v => v + 1)}>Refresh</Button><Button variant="outline" disabled={!visible} onClick={() => void copy()}>Copy SQL</Button><span role="status" className="text-xs text-muted">{copied && visible ? 'SQL copied' : ''}</span><div className="flex-1"/><Button variant="ghost" onClick={onClose}>Close</Button></div>}>
        <div className="space-y-3">
            <p className="text-sm text-muted">Read-only server definition. May contain definers or sensitive literals. Not a portable migration script.</p>
            {!live && <p role="alert" className="text-sm text-danger">Connection unavailable or changed. Reopen the viewer.</p>}
            {live && loading && <p role="status" className="text-sm text-muted">Loading definition…</p>}
            {live && error && <p role="alert" className="text-sm text-danger">{error}</p>}
            {visible && <><dl className="grid grid-cols-2 gap-2 rounded border border-border p-3 text-xs">{Object.entries({ 'SQL mode': visible.sqlMode, 'Client character set': visible.characterSetClient, 'Connection collation': visible.collationConnection, 'Database collation': visible.databaseCollation, 'Time zone': visible.timeZone }).map(([key,value]) => <div key={key} className="min-w-0"><dt className="text-muted">{key}</dt><dd className="break-all">{value ?? 'Unavailable'}</dd></div>)}</dl><div className="h-[min(45vh,420px)] min-h-[160px] overflow-hidden rounded border border-border bg-background"><SqlEditor value={visible.sql} onChange={() => {}} readOnly fontSize={preferences.fontSize} tabSize={preferences.tabSize} wordWrap={preferences.wordWrap} /></div></>}
            {copyError && visible && <p role="alert" className="text-sm text-danger">{copyError}</p>}
        </div>
    </Dialog>
}

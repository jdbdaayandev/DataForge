import { useEffect, useState } from 'react'
import Dialog from '@/components/ui/Dialog'
import Button from '@/components/ui/Button'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import type { ViewMetadata } from '@shared/types/view-metadata.types'
import type { DropViewTarget } from './DropViewDialog'

export default function ViewPropertiesDialog({ target, onClose }: { target: DropViewTarget; onClose: () => void }): React.JSX.Element {
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const valid = !pending && session?.status === 'connected' && session.connectedAt === target.connectedAt
    const [data, setData] = useState<ViewMetadata | null>(null)
    const [error, setError] = useState('')
    const [revision, setRevision] = useState(0)
    useEffect(() => {
        let active = true
        setData(null); setError('')
        if (valid) void window.dataforge.database.metadata.viewMetadata(target.connectionId, target.connectedAt, target.databaseName, target.viewName).then(result => {
            if (!active) return
            if (result.success) setData(result.data)
            else setError(result.error.message)
        }).catch(e => { if (active) setError(e instanceof Error ? e.message : String(e)) })
        return () => { active = false }
    }, [target, valid, revision])
    const fields = data ? [['Database', data.databaseName], ['View', data.viewName], ['Algorithm', data.algorithm], ['Security', data.security], ['Definer', data.definer], ['Check option', data.checkOption], ['Updatable', data.updatable === null ? null : data.updatable ? 'Yes' : 'No'], ['Character set', data.characterSetClient], ['Collation', data.collationConnection]] : []
    return <Dialog open title="View Properties" description={`${target.databaseName}.${target.viewName}`} onClose={onClose} footer={<><Button variant="outline" disabled={!valid || (!data && !error)} onClick={() => setRevision(n => n + 1)}>Refresh</Button><Button onClick={onClose}>Close</Button></>}>
        {!valid ? <p role="alert" className="text-danger">Connection changed. Reopen properties.</p> : error ? <p role="alert" className="text-danger">{error}</p> : !data ? <p role="status" className="text-muted">Loading view properties…</p> : <div className="max-h-[60vh] space-y-4 overflow-auto text-[13px]">
            <dl className="divide-y divide-border rounded-md border border-border">{fields.map(([label, value]) => <div key={label} className="grid grid-cols-2 gap-3 px-3 py-2"><dt className="text-muted">{label}</dt><dd className="break-all text-right">{value ?? '—'}</dd></div>)}</dl>
            <h3 className="font-medium">SELECT definition</h3><pre className="select-text whitespace-pre-wrap break-all rounded-md border border-border bg-background p-3">{data.selectSql ?? 'Unavailable'}</pre>
            <h3 className="font-medium">CREATE definition</h3><pre className="select-text whitespace-pre-wrap break-all rounded-md border border-border bg-background p-3">{data.createSql ?? 'Unavailable'}</pre>
        </div>}
    </Dialog>
}

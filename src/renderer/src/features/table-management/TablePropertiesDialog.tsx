import { useEffect, useState } from 'react'
import Dialog from '@/components/ui/Dialog'
import Button from '@/components/ui/Button'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import type { TableProperties } from '@shared/types/table-properties.types'

export interface TablePropertiesTarget { connectionId: string; connectedAt: number; databaseName: string; tableName: string }
function size(value: string | null): string {
    if (value === null) return "—"
    const bytes = Number(value)
    if (bytes < 1024) return `${bytes} B`
    const unit = Math.min(4, Math.floor(Math.log(bytes) / Math.log(1024)))
    return `${(bytes / 1024 ** unit).toFixed(2)} ${['B','KiB','MiB','GiB','TiB'][unit]}`
}
export default function TablePropertiesDialog({ target, onClose }: { target: TablePropertiesTarget; onClose: () => void }) {
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const valid = session?.status === 'connected' && session.connectedAt === target.connectedAt
    const [data, setData] = useState<TableProperties | null>(null)
    const [error, setError] = useState('')
    const [revision, setRevision] = useState(0)
    useEffect(() => {
        let active = true
        setData(null); setError('')
        if (!valid) return
        void window.dataforge.database.metadata.tableProperties(target.connectionId, target.connectedAt, target.databaseName, target.tableName).then(result => {
            if (!active) return
            if (result.success) setData(result.data)
            else setError(result.error.message)
        }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Unable to load properties.') })
        return () => { active = false }
    }, [target, valid, revision])
    const fields = data ? [['Database', target.databaseName], ['Table', data.name], ['Engine', data.engine], ['Collation', data.collation], ['Row format', data.rowFormat], ['Estimated rows', data.estimatedRows], ['Data size', size(data.dataBytes)], ['Index size', size(data.indexBytes)], ['Total size', data.dataBytes !== null && data.indexBytes !== null ? size((BigInt(data.dataBytes) + BigInt(data.indexBytes)).toString()) : '—'], ['Free space', size(data.freeBytes)], ['Next auto-increment', data.autoIncrement], ['Created', data.createdAt], ['Updated', data.updatedAt], ['Comment', data.comment]] : []
    return <Dialog open title="Table Properties" description={`${target.databaseName}.${target.tableName}`} onClose={onClose} footer={<><Button variant="outline" disabled={!valid || (!data && !error)} onClick={() => setRevision(n => n + 1)}>Refresh</Button><Button onClick={onClose}>Close</Button></>}>
        {!valid ? <p role="alert" className="text-sm text-danger">Connection changed. Reopen properties.</p> : error ? <p role="alert" className="text-sm text-danger">{error}</p> : !data ? <p role="status" className="text-sm text-muted">Loading table properties…</p> : <div className="max-h-[60vh] overflow-y-auto space-y-4 text-[13px]">
            <dl className="divide-y divide-border rounded-md border border-border">{fields.map(([label,value]) => <div key={label} className="grid grid-cols-2 gap-3 px-3 py-2"><dt className="text-muted">{label}</dt><dd className="break-all text-right">{value ?? "—"}</dd></div>)}</dl>
            <p className="text-xs text-muted">Row counts and storage sizes may be estimates or cached. Free space can be shared across tables. Dates are reported by the server; unavailable values are shown as —.</p>
        </div>}
    </Dialog>
}

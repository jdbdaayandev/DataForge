import { useEffect, useState } from 'react'
import Dialog from '@/components/ui/Dialog'
import Button from '@/components/ui/Button'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import type { DatabaseProperties } from '@shared/types/database-properties.types'

export interface PropertiesTarget { connectionId: string; connectedAt: number; databaseName: string }
function size(value: string): string {
    const bytes = Number(value)
    if (bytes < 1024) return `${bytes} B`
    const unit = Math.min(4, Math.floor(Math.log(bytes) / Math.log(1024)))
    return `${(bytes / 1024 ** unit).toFixed(2)} ${['B','KiB','MiB','GiB','TiB'][unit]}`
}
export default function DatabasePropertiesDialog({ target, onClose }: { target: PropertiesTarget; onClose: () => void }) {
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const valid = session?.status === 'connected' && session.connectedAt === target.connectedAt
    const [data, setData] = useState<DatabaseProperties | null>(null)
    const [error, setError] = useState('')
    const [revision, setRevision] = useState(0)
    useEffect(() => {
        let active = true
        setData(null); setError('')
        if (!valid) return
        void window.dataforge.database.metadata.properties(target.connectionId, target.connectedAt, target.databaseName).then(result => {
            if (!active) return
            if (result.success) setData(result.data)
            else setError(result.error.message)
        }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Unable to load properties.') })
        return () => { active = false }
    }, [target, valid, revision])
    const fields = data ? [['Database', data.name], ['Character set', data.charset], ['Collation', data.collation], ['Tables', String(data.tables)], ['Views', String(data.views)], ['Data size', size(data.dataBytes)], ['Index size', size(data.indexBytes)], ['Total size', size((BigInt(data.dataBytes) + BigInt(data.indexBytes)).toString())]] : []
    return <Dialog open title="Database Properties" description={target.databaseName} onClose={onClose} footer={<><Button variant="outline" disabled={!valid || (!data && !error)} onClick={() => setRevision(n => n + 1)}>Refresh</Button><Button onClick={onClose}>Close</Button></>}>
        {!valid ? <p role="alert" className="text-sm text-danger">Connection changed. Reopen properties.</p> : error ? <p role="alert" className="text-sm text-danger">{error}</p> : !data ? <p role="status" className="text-sm text-muted">Loading database properties…</p> : <div className="space-y-4 text-[13px]">
            <dl className="divide-y divide-border rounded-md border border-border">{fields.map(([label,value]) => <div key={label} className="grid grid-cols-2 gap-3 px-3 py-2"><dt className="text-muted">{label}</dt><dd className="break-all text-right">{value}</dd></div>)}</dl>
            <h3 className="font-medium">Storage engines</h3>
            {data.engines.length ? data.engines.map((engine,i) => <div key={i} className="flex justify-between"><span>{engine.name}</span><span>{engine.tables} tables</span></div>) : <p className="text-muted">No visible base tables.</p>}
            <p className="text-xs text-muted">Storage sizes are server estimates. Counts include only objects visible to your database account.</p>
        </div>}
    </Dialog>
}

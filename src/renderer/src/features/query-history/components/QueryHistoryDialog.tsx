import Select from '@/components/ui/Select'
import { useEffect, useRef, useState } from 'react'
import { History, Search, X, Copy, FileCode, Trash2 } from 'lucide-react'
import { useQueryHistoryStore } from '../stores/query-history.store'
import type { QueryHistoryEntry } from '../types/query-history.types'
import { useTabsStore } from '@/features/workspace/stores/tabs.store'

const action = 'flex items-center gap-1.5 rounded border px-3 py-1.5 hover:bg-secondary disabled:opacity-40'

export default function QueryHistoryDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const { entries, settings, configure, remove, clear, pruneExpired } = useQueryHistoryStore()
    const [search, setSearch] = useState('')
    const [status, setStatus] = useState('all')
    const [mode, setMode] = useState('all')
    const [selectedId, setSelectedId] = useState<string>()
    const [message, setMessage] = useState('')
    useEffect(() => {
        pruneExpired()
        dialog.current?.showModal()
    }, [pruneExpired])
    const filtered = entries.filter(entry => {
        const term = search.trim().toLowerCase()
        return (status === 'all' || entry.status === status) &&
            (mode === 'all' || entry.mode === mode) &&
            [entry.sql, entry.databaseName ?? '', entry.connectionId].some(value => value.toLowerCase().includes(term))
    })
    const selected = filtered.find(entry => entry.id === selectedId) ?? filtered[0]
    function reopen(entry: QueryHistoryEntry): void {
        // Historical SQL is opened without a connection to prevent accidental execution against a stale target.
        useTabsStore.getState().openQuery({ sql: entry.sql })
        onClose()
    }
    async function copy(entry: QueryHistoryEntry): Promise<void> {
        try {
            await navigator.clipboard.writeText(entry.sql)
            setMessage('SQL copied.')
        } catch {
            setMessage('Unable to copy SQL.')
        }
    }
    return (
        <dialog ref={dialog} onCancel={event => { event.preventDefault(); onClose() }}
            className="no-drag fixed inset-0 m-auto h-[80vh] w-[92vw] max-w-[1100px] overflow-hidden rounded-lg border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/50">
            <div className="flex h-full flex-col">
                <header className="flex items-center gap-2 border-b bg-surface px-4 py-3">
                    <History size={19} className="text-primary" />
                    <h2 className="flex-1 text-sm font-semibold">Query History</h2>
                    <button type="button" aria-label="Close history" onClick={onClose} className="rounded p-1 hover:bg-secondary"><X size={18}/></button>
                </header>
                <div className="flex flex-wrap items-center gap-3 border-b p-3">
                    <label className="flex items-center gap-2"><input type="checkbox" checked={settings.enabled} onChange={e => configure({ enabled: e.target.checked })}/> Record queries</label>
                    <label className="flex items-center gap-2">Retention <div className="w-40 min-w-0"><Select  value={settings.retentionDays} onChange={e => configure({ retentionDays: Number(e.target.value) })} options={[...Array.from(new Set([7, 30, 90, 365, settings.retentionDays])).sort((a,b)=>a-b).map(n => ({ value: String(n), label: String(n + "days"), }))]} /></div></label>
                    <label className="flex items-center gap-2">Limit <div className="w-40 min-w-0"><Select  value={settings.maxEntries} onChange={e => configure({ maxEntries: Number(e.target.value) })} options={[...Array.from(new Set([100,500,1000,2000,settings.maxEntries])).sort((a,b)=>a-b).map(n => ({ value: String(n), label: String(n), }))]} /></div></label>
                    <button type="button" className={`${action} ml-auto text-danger`} disabled={!entries.length} onClick={() => { if (window.confirm('Permanently delete all query history?')) { clear(); setMessage('History cleared.') } }}><Trash2 size={14}/> Clear all</button>
                    <p className="w-full text-xs text-muted">SQL is stored locally without encryption and may contain sensitive values. Disabling recording does not delete existing history.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-b p-3">
                    <div className="flex min-w-40 flex-1 items-center gap-2 rounded border px-2"><Search size={15} className="text-muted"/><input aria-label="Search history" placeholder="Search SQL, database or connection ID..." className="w-full bg-transparent py-2 outline-none" value={search} onChange={e => setSearch(e.target.value)}/></div>
                    <div className="w-40 min-w-0"><Select aria-label="Execution status"  value={status} onChange={e => setStatus(e.target.value)} options={[...['all','completed','failed','cancelled-before-dispatch','outcome-unknown','skipped'].map(s => ({ value: String(s), label: String(s === 'all' ? 'All statuses' : s), }))]} /></div>
                    <div className="w-40 min-w-0"><Select aria-label="Execution mode"  value={mode} onChange={e => setMode(e.target.value)} options={[{ value: String("all"), label: String("All modes"), }, { value: String("single"), label: String("Single"), }, { value: String("batch"), label: String("Batch"), }]} /></div>
                </div>
                <div className="flex min-h-0 flex-1">
                    <div className="min-w-0 flex-1 overflow-auto border-r">
                        {filtered.length === 0 ? <p className="p-8 text-center text-muted">No matching query history. Enable recording and run a query to get started.</p> : filtered.map(entry => (
                            <button key={entry.id} type="button" onClick={() => { setSelectedId(entry.id); setMessage('') }} className={`block w-full border-b px-3 py-3 text-left ${selected?.id === entry.id ? 'bg-selection text-selection-text' : 'hover:bg-secondary'}`}>
                                <div className="flex items-center gap-2 text-xs"><span className={entry.status === 'completed' ? 'text-success' : entry.status === 'failed' ? 'text-danger' : 'text-muted'}>{entry.status}</span><span className="ml-auto text-muted">{new Date(entry.executedAt).toLocaleString()}</span></div>
                                <div className="mt-1 truncate font-mono text-xs">{entry.sql}</div>
                                <div className="mt-1 truncate text-xs text-muted">{entry.databaseName ?? 'No database'} · {Math.round(entry.duration)} ms · {entry.mode}</div>
                            </button>
                        ))}
                    </div>
                    <section className="flex w-[48%] min-w-0 flex-col bg-surface">
                        {selected ? <>
                            <div className="flex flex-wrap gap-2 border-b p-3">
                                <button type="button" className={action} onClick={() => reopen(selected)}><FileCode size={14}/> Reopen</button>
                                <button type="button" className={action} onClick={() => { void copy(selected) }}><Copy size={14}/> Copy</button>
                                <button type="button" className={`${action} text-danger`} onClick={() => { remove(selected.id); setMessage('Entry deleted.') }}><Trash2 size={14}/> Delete</button>
                            </div>
                            <div className="space-y-1 break-all border-b p-3 text-xs text-muted">
                                <div>Connection ID: {selected.connectionId}</div><div>Database: {selected.databaseName ?? 'None'}</div><div>Returned rows: {selected.rowCount ?? '—'} · Affected rows: {selected.affectedRows ?? '—'}</div>
                                {selected.error && <div className="text-danger">{selected.error}</div>}
                            </div>
                            <pre className="min-h-0 flex-1 select-text overflow-auto whitespace-pre-wrap break-all p-4 font-mono text-xs">{selected.sql}</pre>
                        </> : <p className="p-4 text-muted">Select a query to preview its SQL.</p>}
                    </section>
                </div>
                <footer className="flex items-center justify-between border-t px-3 py-2 text-xs text-muted"><span>{filtered.length} of {entries.length} entries</span><span role="status">{message}</span></footer>
            </div>
        </dialog>
    )
}

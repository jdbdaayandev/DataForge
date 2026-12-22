import Select from '@/components/ui/Select'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, X, Plus, Star, Copy, Trash2, FileCode, Save } from 'lucide-react'
import { useSavedQueryStore } from '../stores/saved-query.store'
import type { SavedQuery, SavedQueryDraft } from '../types/saved-query.types'
import { useTabsStore } from '@/features/workspace/stores/tabs.store'

const field = 'w-full rounded border bg-background px-2 py-1.5 text-foreground'
const button = 'flex items-center gap-1.5 rounded border px-3 py-1.5 hover:bg-secondary disabled:opacity-40'
const empty = (): SavedQueryDraft => ({ name: '', description: '', folder: '', kind: 'query', sql: '', favorite: false })
function activeDraft(): SavedQueryDraft {
    const { tabs, activeTabId } = useTabsStore.getState()
    const tab = tabs.find(t => t.id === activeTabId)
    return { ...empty(), sql: tab?.type === 'query' ? tab.sql : '' }
}
export default function SavedQueriesDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
    const dialog = useRef<HTMLDialogElement>(null)
    const { entries, loadError, save, remove } = useSavedQueryStore()
    const [draft, setDraft] = useState<SavedQueryDraft>(activeDraft)
    const [baseline, setBaseline] = useState(() => JSON.stringify(draft))
    const [id, setId] = useState<string>()
    const [search, setSearch] = useState('')
    const [kind, setKind] = useState('all')
    const [folder, setFolder] = useState('all')
    const [favorites, setFavorites] = useState(false)
    const [message, setMessage] = useState('')
    const dirty = JSON.stringify(draft) !== baseline
    useEffect(() => { const el = dialog.current; el?.showModal(); return () => el?.close() }, [])
    function permit(): boolean { return !dirty || window.confirm('Discard unsaved script changes?') }
    function select(next: SavedQueryDraft, nextId?: string): void {
        if (!permit()) return
        setDraft(next); setBaseline(JSON.stringify(next)); setId(nextId); setMessage('')
    }
    function edit<K extends keyof SavedQueryDraft>(key: K, value: SavedQueryDraft[K]): void { setDraft(old => ({ ...old, [key]: value })) }
    function fromEntry(q: SavedQuery): SavedQueryDraft { return { name: q.name, description: q.description, folder: q.folder, kind: q.kind, sql: q.sql, favorite: q.favorite } }
    function perform(action: () => void): void { try { action() } catch (e) { setMessage(e instanceof Error ? e.message : 'Action failed.') } }
    function close(): void { if (permit()) onClose() }
    const folders = Array.from(new Set(entries.map(q => q.folder).filter(Boolean))).sort()
    const filtered = entries.filter(q => (!favorites || q.favorite) && (kind === 'all' || q.kind === kind) && (folder === 'all' || q.folder === folder.slice(1)) && [q.name,q.description,q.sql,q.folder].some(v => v.toLowerCase().includes(search.trim().toLowerCase())))
    return <dialog ref={dialog} aria-label="Saved queries" onCancel={e => { e.preventDefault(); close() }} className="no-drag fixed inset-0 m-auto h-[82vh] w-[92vw] max-w-[1100px] overflow-hidden rounded-lg border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/50">
        <div className="flex h-full flex-col">
            <header className="flex items-center gap-2 border-b bg-surface p-3"><BookOpen size={19} className="text-primary"/><h2 className="flex-1 font-semibold">Saved Queries & Snippets</h2><button type="button" aria-label="Close" onClick={close}><X size={18}/></button></header>
            <div className="flex min-h-0 flex-1">
                <aside className="flex w-[35%] min-w-0 flex-col border-r">
                    <div className="space-y-2 border-b p-3">
                        <div className="flex flex-wrap gap-2"><button className={button} onClick={() => select(empty())}><Plus size={14}/> New</button><button className={button} onClick={() => select(activeDraft())}>From editor</button></div>
                        <input className={field} aria-label="Search scripts" placeholder="Search scripts..." value={search} onChange={e => setSearch(e.target.value)}/>
                        <Select  aria-label="Script type" value={kind} onChange={e => setKind(e.target.value)} options={[{ value: String("all"), label: String("All types"), }, { value: String("query"), label: String("Queries"), }, { value: String("snippet"), label: String("Snippets"), }]} />
                        <Select  aria-label="Folder filter" value={folder} onChange={e => setFolder(e.target.value)} options={[{ value: String("all"), label: String("All folders"), }, { value: String(":"), label: String("Unfiled"), }, ...folders.map(f => ({ value: String(':'+f), label: String(f), }))]} />
                        <label className="flex items-center gap-2"><input type="checkbox" checked={favorites} onChange={e => setFavorites(e.target.checked)}/> Favorites only</label>
                    </div>
                    <div className="min-h-0 flex-1 overflow-auto">{filtered.length ? filtered.map(q => <button key={q.id} onClick={() => select(fromEntry(q), q.id)} className={`block w-full border-b p-3 text-left ${id === q.id ? 'bg-selection text-selection-text' : 'hover:bg-secondary'}`}><div className="flex items-center gap-2"><span className="flex-1 truncate font-medium">{q.name}</span>{q.favorite && <Star size={14} className="text-warning"/>}</div><div className="truncate text-xs text-muted">{q.folder || 'Unfiled'} · {q.kind}</div></button>) : <p className="p-4 text-muted">No matching scripts.</p>}</div>
                </aside>
                <section className="flex min-w-0 flex-1 flex-col gap-3 overflow-auto p-4">
                    <div className="flex flex-wrap gap-2"><button className={button} disabled={!!loadError} onClick={() => perform(() => { const nextId = save(draft,id); const saved = useSavedQueryStore.getState().entries.find(q => q.id === nextId)!; const next = fromEntry(saved); setId(nextId); setDraft(next); setBaseline(JSON.stringify(next)); setMessage('Saved locally.') })}><Save size={14}/> Save</button><button className={button} disabled={!draft.sql.trim()} onClick={() => { if (permit()) { useTabsStore.getState().openQuery({ sql: draft.sql }); onClose() } }}><FileCode size={14}/> Open</button><button className={button} disabled={!draft.sql} onClick={() => { void navigator.clipboard.writeText(draft.sql).then(() => setMessage('Copied.'), () => setMessage('Copy failed.')) }}><Copy size={14}/> Copy SQL</button><button className={button} disabled={!id} onClick={() => select({...draft,name: (draft.name.slice(0,113)+' (copy)')})}>Duplicate</button><button className={`${button} text-danger`} disabled={!id || !!loadError} onClick={() => { if (id && window.confirm('Delete this saved script and discard its unsaved edits?')) perform(() => { remove(id); const next = empty(); setId(undefined); setDraft(next); setBaseline(JSON.stringify(next)); setMessage('Deleted.') }) }}><Trash2 size={14}/> Delete</button></div>
                    <label>Name<input className={field} maxLength={120} value={draft.name} onChange={e => edit('name',e.target.value)}/></label>
                    <div className="grid grid-cols-2 gap-3"><label>Folder<input className={field} list="saved-folders" maxLength={120} value={draft.folder} onChange={e => edit('folder',e.target.value)}/><datalist id="saved-folders">{folders.map(f => <option key={f} value={f}/>)}</datalist></label><label>Type<Select  value={draft.kind} onChange={e => edit('kind',e.target.value === 'snippet' ? 'snippet' : 'query')} options={[{ value: String("query"), label: String("Query"), }, { value: String("snippet"), label: String("Snippet"), }]} /></label></div>
                    <label>Description<input className={field} maxLength={1000} value={draft.description} onChange={e => edit('description',e.target.value)}/></label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={draft.favorite} onChange={e => edit('favorite',e.target.checked)}/> Favorite</label>
                    <label className="flex min-h-40 flex-1 flex-col gap-1">SQL<textarea className={`${field} min-h-32 flex-1 resize-y font-mono text-xs`} maxLength={100000} spellCheck={false} value={draft.sql} onChange={e => edit('sql',e.target.value)}/></label>
                    <p className="text-xs text-muted">{draft.sql.length.toLocaleString()} / 100,000 characters · Stored locally without encryption. Do not save secrets.</p>
                </section>
            </div>
            <footer className="flex justify-between gap-3 border-t p-3 text-xs text-muted"><span>{filtered.length} of {entries.length} scripts · {dirty ? 'Unsaved changes' : 'Local library'}</span><span role="status">{loadError || message}</span></footer>
        </div>
    </dialog>
}

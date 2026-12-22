import { GitBranch, Play, ListVideo, WandSparkles, Square, Save, Undo2, Redo2, WrapText, RefreshCw, Maximize2, Minimize2 } from 'lucide-react'
import { Button } from '@/components/ui'
import type { useQueryContext } from '../hooks/useQueryContext'

interface Props {
    contextLocked: boolean
    batchBlocked: boolean
    running: boolean
    cancelling: boolean
    canRun: boolean
    onExplain: () => void
    onRun: () => void
    onRunAll: () => void
    onStop: () => void
    context: ReturnType<typeof useQueryContext>
    connectionId?: string
    databaseName?: string
    wordWrap: boolean
    editorReady: boolean
    maximized: boolean
    onFormat: () => void
    onUndo: () => void
    onRedo: () => void
    onToggleWordWrap: () => void
    onToggleMaximize: () => void
}

export default function SqlEditorToolbar({ contextLocked, batchBlocked, running, cancelling, canRun, onExplain, onRun, onRunAll, onStop, context, connectionId, databaseName, wordWrap, editorReady, maximized, onFormat, onUndo, onRedo, onToggleWordWrap, onToggleMaximize }: Props): React.JSX.Element {
    const selectClass = 'h-7 max-w-48 rounded border border-border bg-background px-2 text-xs text-foreground disabled:opacity-50'
    return <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-1 border-b border-border bg-surface px-2 py-1">
        <Button size="sm" variant="ghost" disabled={!canRun || running} onClick={onRun}><Play size={15}/>Run</Button>
        <Button size="sm" variant="ghost" disabled={!canRun || running || batchBlocked} onClick={onRunAll}><ListVideo size={15}/>Run All</Button>
        <Button size="sm" variant="ghost" disabled={!canRun || running || batchBlocked} onClick={onExplain}><GitBranch size={15}/>Explain</Button>
        <Button size="sm" variant="ghost" disabled={!running || cancelling} onClick={onStop}><Square size={14}/>{cancelling ? 'Stopping…' : 'Stop'}</Button>
        <Button size="sm" variant="ghost" disabled><Save size={14}/>Save</Button>
        <div className="mx-1 h-5 w-px bg-border"/>
        <Button size="sm" variant="ghost" disabled={!editorReady || running} onClick={onUndo}><Undo2 size={14}/>Undo</Button>
        <Button size="sm" variant="ghost" disabled={!editorReady || running} onClick={onRedo}><Redo2 size={14}/>Redo</Button>
        <button type="button" aria-pressed={wordWrap} onClick={onToggleWordWrap} className={`flex h-7 items-center gap-1 rounded px-2 text-xs hover:bg-secondary ${wordWrap ? 'text-primary' : 'text-muted'}`}><WrapText size={14}/>Wrap</button>
        <button type="button" title="Format selection or document (Shift+Alt+F)" disabled={!editorReady || running} onClick={onFormat} className="flex h-7 items-center gap-1 rounded px-2 text-xs hover:bg-secondary disabled:opacity-50"><WandSparkles size={14}/>Format</button>
        <div className="flex-1"/>
        <select disabled={running || contextLocked} aria-label="Query connection" className={selectClass} value={connectionId ?? ''} onChange={e => context.changeConnection(e.target.value)}>
            <option value="">Select connection</option>
            {connectionId && !context.connections.some(c => c.connectionId === connectionId) && <option value={connectionId} disabled>Disconnected connection</option>}
            {context.connections.map(c => <option key={c.connectionId} value={c.connectionId}>{c.name}</option>)}
        </select>
        <select aria-label="Query database" className={selectClass} disabled={running || contextLocked || !context.connected || context.loading || !!context.error} value={databaseName ?? ''} onChange={e => context.changeDatabase(e.target.value)}>
            <option value="">{context.loading ? 'Loading databases…' : 'Select database'}</option>
            {databaseName && !context.names.includes(databaseName) && <option value={databaseName} disabled>{databaseName} (unverified)</option>}
            {context.names.map(name => <option key={name} value={name}>{name}</option>)}
        </select>
        <Button size="sm" variant="ghost" disabled={running || contextLocked || !context.connected || context.loading} onClick={context.refresh}><RefreshCw size={14}/></Button>
        <button type="button" aria-label={maximized ? 'Restore editor' : 'Maximize editor'} onClick={onToggleMaximize} className="rounded p-1.5 hover:bg-secondary">{maximized ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}</button>
        {context.error && <div role="alert" className="w-full text-xs text-danger">{context.error}</div>}
    </div>
}

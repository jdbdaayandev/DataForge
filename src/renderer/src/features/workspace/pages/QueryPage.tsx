import { useQueryExecution } from '@/features/sql-editor/hooks/useQueryExecution'
import { currentStatement } from '@/features/sql-editor/utils/sql-statement.utils'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useEffect, useRef, useState } from 'react'
import type { editor } from 'monaco-editor'
import type { QueryTab } from '../types/tab.types'
import { useTabsStore } from '../stores/tabs.store'
import { usePreferencesStore } from '@/features/preferences/stores/preferences.store'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import SqlEditorToolbar from '@/features/sql-editor/components/SqlEditorToolbar'
import SqlEditorStatusBar from '@/features/sql-editor/components/SqlEditorStatusBar'
import SqlResultsPanel from '@/features/sql-editor/components/SqlResultsPanel'
import { useSqlAutocomplete } from '@/features/sql-editor/hooks/useSqlAutocomplete'
import { useQueryContext } from '@/features/sql-editor/hooks/useQueryContext'
import type { SqlEditorPosition, SqlEditorTheme } from '@/features/sql-editor/types/sql-editor.types'

function getTheme(): SqlEditorTheme {
    const root = document.documentElement
    return root.classList.contains('dark') || root.dataset.theme === 'dark' ? 'dark' : 'light'
}

export default function QueryPage({ tab }: { tab: QueryTab }): React.JSX.Element {
    const instance = useRef<editor.IStandaloneCodeEditor | null>(null)
    const body = useRef<HTMLDivElement>(null)
    const drag = useRef<{ y: number; percent: number } | null>(null)
    const active = useTabsStore(s => s.activeTabId === tab.id)
    const updateQuery = useTabsStore(s => s.updateQuery)
    const preferences = usePreferencesStore(s => s.preferences.editor)
    const context = useQueryContext(tab, active)
    const [ready, setReady] = useState(false)
    const [theme, setTheme] = useState(getTheme)
    const [wrap, setWrap] = useState<boolean | null>(null)
    const [position, setPosition] = useState<SqlEditorPosition>({ lineNumber: 1, column: 1 })
    const [percent, setPercent] = useState(35)
    const [collapsed, setCollapsed] = useState(false)
    const [maximized, setMaximized] = useState(false)
    useSqlAutocomplete(tab, active, ready ? instance.current : null, context.names)
    const execution = useQueryExecution(tab.id)
    const canRun = ready && active && context.connected && !context.loading && !context.error && !!tab.databaseName && context.names.includes(tab.databaseName) && !!tab.sql.trim()
    const wordWrap = wrap ?? preferences.wordWrap
    const clamp = (value: number) => Math.min(75, Math.max(15, value))

    useEffect(() => {
        const observer = new MutationObserver(() => setTheme(getTheme()))
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
        return () => observer.disconnect()
    }, [])
    useEffect(() => {
        if (!active || !ready) return
        const frame = requestAnimationFrame(() => instance.current?.layout())
        return () => cancelAnimationFrame(frame)
    }, [active, ready, percent, collapsed, maximized])

    function edit(sql: string) {
        const current = useTabsStore.getState().tabs.find(t => t.id === tab.id)
        if (current?.type === 'query' && current.sql !== sql) updateQuery(tab.id, sql)
    }
    function run() {
        if (!canRun || execution.running || useTabsStore.getState().activeTabId !== tab.id) return
        const model = instance.current?.getModel()
        const selection = instance.current?.getSelection()
        const live = useTabsStore.getState().tabs.find(t => t.id === tab.id)
        if (!model || !selection || live?.type !== 'query' || live.connectionId !== tab.connectionId || live.databaseName !== tab.databaseName || !live.connectionId || !live.databaseName) return
        const sessions = useConnectionSessionStore.getState()
        const session = sessions.sessions[live.connectionId]
        if (session?.status !== 'connected' || !session.connectedAt || sessions.pendingIds.includes(live.connectionId)) return
        let sql: string
        try {
            sql = selection.isEmpty() ? currentStatement(model.getValue(), model.getOffsetAt(selection.getPosition())) : model.getValueInRange(selection).trim()
        } catch (error) { window.alert(error instanceof Error ? error.message : 'Select SQL to execute.'); return }
        if (!sql) return
        if (!window.confirm(`Execute SQL on ${session.name} / ${live.databaseName}?\n\n${sql.slice(0, 2000)}${sql.length > 2000 ? '\n… (preview truncated)' : ''}\n\nSQL may modify data permanently.`)) return
        setCollapsed(false); setMaximized(false)
        void execution.run({ connectionId: live.connectionId, expectedConnectedAt: session.connectedAt, databaseName: live.databaseName, sql })
    }
    function command(name: string) {
        instance.current?.trigger('toolbar', name, null)
        instance.current?.focus()
    }
    return <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
        <SqlEditorToolbar running={execution.running} cancelling={execution.cancelling} canRun={canRun} onRun={run} onStop={() => void execution.cancel()} context={context} connectionId={tab.connectionId} databaseName={tab.databaseName} editorReady={ready} wordWrap={wordWrap} maximized={maximized} onUndo={() => command('undo')} onRedo={() => command('redo')} onToggleWordWrap={() => setWrap(!wordWrap)} onToggleMaximize={() => setMaximized(v => !v)}/>
        <div ref={body} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <div className="relative min-h-0 flex-1 overflow-hidden">
                    <SqlEditor onExecute={run} readOnly={execution.running} value={tab.sql} onChange={edit} onMount={value => { instance.current = value; setReady(true) }} onPositionChange={setPosition} theme={theme} fontSize={preferences.fontSize} tabSize={preferences.tabSize} wordWrap={wordWrap}/>
                </div>
                <SqlEditorStatusBar position={position} lineCount={tab.sql.split(/\r\n|\r|\n/).length} characterCount={tab.sql.length} tabSize={preferences.tabSize} wordWrap={wordWrap}/>
            </div>
            {!maximized && !collapsed && <div role="separator" aria-label="Resize query results" aria-orientation="horizontal" aria-valuemin={15} aria-valuemax={75} aria-valuenow={Math.round(percent)} tabIndex={0} className="flex h-2 shrink-0 touch-none cursor-row-resize items-center justify-center bg-surface hover:bg-primary/30 focus-visible:bg-primary/30" onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); drag.current = { y: e.clientY, percent }; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={e => { const start = drag.current; const height = body.current?.clientHeight; if (start && height) setPercent(clamp(start.percent + (start.y - e.clientY) / height * 100)) }} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} onLostPointerCapture={() => { drag.current = null }} onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setPercent(v => clamp(v + (e.key === 'ArrowUp' ? 5 : -5))) } }}><div className="h-0.5 w-8 rounded bg-muted"/></div>}
            <div hidden={maximized} className="shrink-0 overflow-hidden" style={{ height: collapsed ? 36 : `${percent}%` }}>
                <SqlResultsPanel execution={execution} collapsed={collapsed} onToggle={() => setCollapsed(v => !v)}/>
            </div>
        </div>
    </div>
}

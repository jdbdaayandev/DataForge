import SqlHealthPanel from '@/features/sql-editor/health/SqlHealthPanel'
import { resolveSqlQuickFix } from '@shared/utils/sql-health.utils'
import SqlOptimizerPanel from '@/features/sql-editor/optimizer/SqlOptimizerPanel'
import { useSqlDiagnostics } from '@/features/sql-editor/diagnostics/useSqlDiagnostics'
import SqlProblemsPanel from '@/features/sql-editor/diagnostics/SqlProblemsPanel'
import ConnectionProtectionDialog from '@/features/connections/components/ConnectionProtectionDialog'
import { useConnectionProtection } from '@/features/connections/hooks/useConnectionProtection'
import GuardianDialog, { type GuardianReview } from '@/features/sql-editor/components/GuardianDialog'
import { analyzeSqlRisk } from '@shared/utils/sql-risk.utils'
import TransactionToolbar from '@/features/sql-editor/components/TransactionToolbar'
import { useManualTransactionStore } from '@/features/sql-editor/stores/manual-transaction.store'
import { formatSql } from '@/features/sql-editor/utils/sql-format.utils'
import { useQueryExecution } from '@/features/sql-editor/hooks/useQueryExecution'
import { currentStatement, parseSqlScript } from '@/features/sql-editor/utils/sql-statement.utils'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import { useEffect, useRef, useState } from 'react'
import type { editor } from 'monaco-editor'
import { monaco } from '@/features/sql-editor/config/monaco.config'
import type { QueryTab } from '../types/tab.types'
import { useTabsStore } from '../stores/tabs.store'
import { usePreferencesStore } from '@/features/preferences/stores/preferences.store'
import SqlEditor from '@/features/sql-editor/components/SqlEditor'
import SqlEditorToolbar from '@/features/sql-editor/components/SqlEditorToolbar'
import SqlEditorStatusBar from '@/features/sql-editor/components/SqlEditorStatusBar'
import SqlResultsPanel from '@/features/sql-editor/components/SqlResultsPanel'
import { useSqlAutocomplete } from '@/features/sql-editor/hooks/useSqlAutocomplete'
import { useQueryContext } from '@/features/sql-editor/hooks/useQueryContext'
import type { SqlEditorPosition } from '@/features/sql-editor/types/sql-editor.types'

export default function QueryPage({ tab }: { tab: QueryTab }): React.JSX.Element {
    const [review, setReview] = useState<GuardianReview | null>(null)
    const schemaChecking = useRef(false)
    const decision = useRef<((accepted: boolean) => void) | null>(null)
    function settleReview(accepted: boolean) {
        const resolve = decision.current
        decision.current = null
        setReview(null)
        resolve?.(accepted)
    }
    useEffect(() => () => { decision.current?.(false); decision.current = null }, [])
    const formatRef = useRef<() => void>(() => {})
    const runAllRef = useRef<() => void>(() => {})
    const instance = useRef<editor.IStandaloneCodeEditor | null>(null)
    const body = useRef<HTMLDivElement>(null)
    const drag = useRef<{ y: number; percent: number } | null>(null)
    const active = useTabsStore(s => s.activeTabId === tab.id)
    const updateQuery = useTabsStore(s => s.updateQuery)
    const preferences = usePreferencesStore(s => s.preferences.editor)
    const context = useQueryContext(tab, active)
    const [ready, setReady] = useState(false)
    const [wrap, setWrap] = useState<boolean | null>(null)
    const [position, setPosition] = useState<SqlEditorPosition>({ lineNumber: 1, column: 1 })
    const [percent, setPercent] = useState(35)
    const [collapsed, setCollapsed] = useState(false)
    const [maximized, setMaximized] = useState(false)
    useSqlAutocomplete(tab, active, ready ? instance.current : null, context.names)
    const execution = useQueryExecution(tab.id)
    const transaction = useManualTransactionStore(s => s.transactions[tab.id])
    const transactionBusy = useManualTransactionStore(s => s.busy)
    const transactionSynced = useManualTransactionStore(s => s.synchronized)
    const contextLocked = !!transaction || transactionBusy || !transactionSynced
    const epoch = useConnectionSessionStore(s => tab.connectionId ? s.sessions[tab.connectionId]?.connectedAt : undefined)
    const [analysisEnabled, setAnalysisEnabled] = useState(true)
    const diagnostics = useSqlDiagnostics(ready ? instance.current : null, active, analysisEnabled, tab.sql, context.connected ? tab.connectionId : undefined, context.connected ? epoch : undefined, tab.databaseName)
    const protection = useConnectionProtection(tab.connectionId, active, epoch)
    const [protectionOpen, setProtectionOpen] = useState(false)
    const policy = protection?.policy
    const canRun = !!policy && !policy.readOnly && !transactionBusy && transactionSynced && (!transaction || transaction.state === 'active') && ready && active && context.connected && !context.loading && !context.error && !!tab.databaseName && context.names.includes(tab.databaseName) && !!tab.sql.trim()
    const wordWrap = wrap ?? preferences.wordWrap
    const clamp = (value: number) => Math.min(75, Math.max(15, value))

    useEffect(() => {
        if (!active || !ready) return
        const frame = requestAnimationFrame(() => instance.current?.layout())
        return () => cancelAnimationFrame(frame)
    }, [active, ready, percent, collapsed, maximized])

    function edit(sql: string) {
        const current = useTabsStore.getState().tabs.find(t => t.id === tab.id)
        if (current?.type === 'query' && current.sql !== sql) updateQuery(tab.id, sql)
    }
    useEffect(() => { if (!active && decision.current) settleReview(false) }, [active])
    async function executeSql(batch: boolean, explain = false) {
        if (decision.current || schemaChecking.current) return
        if (((batch || explain) && useManualTransactionStore.getState().transactions[tab.id]) || !canRun || execution.running || useTabsStore.getState().activeTabId !== tab.id) return
        const editorInstance = instance.current
        const model = editorInstance?.getModel()
        const selection = editorInstance?.getSelection()
        const live = useTabsStore.getState().tabs.find(t => t.id === tab.id)
        if (!model || !selection || live?.type !== 'query' || live.connectionId !== tab.connectionId || live.databaseName !== tab.databaseName || !live.connectionId || !live.databaseName) return
        const sessions = useConnectionSessionStore.getState()
        const session = sessions.sessions[live.connectionId]
        if (session?.status !== 'connected' || !session.connectedAt || sessions.pendingIds.includes(live.connectionId)) return
        if ((editorInstance?.getSelections()?.length ?? 0) > 1) {
            window.alert('Use a single contiguous selection before executing SQL.')
            return
        }
        const version = model.getVersionId()
        let sql: string
        let count: number
        try {
            sql = !selection.isEmpty()
                ? model.getValueInRange(selection).trim()
                : batch ? model.getValue() : currentStatement(model.getValue(), model.getOffsetAt(selection.getPosition()))
            count = parseSqlScript(sql).length
            if (!count) return
            if (!batch && count !== 1) {
                window.alert('Run executes one statement. Use Run All for multiple statements.')
                return
            }
        } catch (error) {
            window.alert(error instanceof Error ? error.message : 'Unable to parse SQL.')
            return
        }
        const schema = live.schemaReview
        if (schema && (batch || explain || transaction || session.connectedAt !== schema.connectedAt || sql.trim().replace(/;$/, '').trim() !== schema.sql.trim().replace(/;$/, '').trim() || model.getValue() !== schema.sql)) {
            window.alert('Schema review requires the original SQL, connection and a single Run outside manual transactions. Reopen the designer if needed.')
            return
        }
        const risk = explain ? null : analyzeSqlRisk(sql)
        const warning = (policy?.requireEnhancedReview ? 'STAGING: Review the target and consequences. ' : '') + (explain ? 'Retrieve an estimated plan. Optimizer work and locks may still occur.' : batch
            ? 'Statements execute sequentially and stop on failure. Earlier changes may already be committed. This is not an atomic transaction.'
            : risk?.findings.every(f => f.code === 'READ_ONLY_METADATA') && risk.statementCount === 1
                ? 'Metadata inspection only. Verify the target database.'
                : 'SQL may modify data permanently.')
        const transactionBefore = useManualTransactionStore.getState().transactions[tab.id]?.transactionId
        const accepted = await new Promise<boolean>(resolve => {
            decision.current = resolve
            setReview({ enhancedReview: policy?.requireEnhancedReview === true && !explain, sql, target: `${session.name} / ${live.databaseName}`, count, warning, risk, explain, previewRequest: !batch && !explain && !transactionBefore ? { tabId: tab.id, connectionId: live.connectionId!, expectedConnectedAt: session.connectedAt!, databaseName: live.databaseName!, sql } : undefined })
        })
        if (!accepted) return
        const txState = useManualTransactionStore.getState()
        const currentTransaction = txState.transactions[tab.id]
        if (txState.busy || !txState.synchronized || currentTransaction?.transactionId !== transactionBefore || (currentTransaction && (currentTransaction.state !== 'active' || batch || explain))) {
            window.alert('Transaction context changed. Review the SQL and try again.')
            return
        }
        const latest = useTabsStore.getState()
        const latestTab = latest.tabs.find(t => t.id === tab.id)
        const latestSessions = useConnectionSessionStore.getState()
        const latestSession = latestSessions.sessions[live.connectionId]
        if (latest.activeTabId !== tab.id || latestTab?.type !== 'query' || latestTab.connectionId !== live.connectionId || latestTab.databaseName !== live.databaseName || latestSession?.status !== 'connected' || latestSession.connectedAt !== session.connectedAt || latestSessions.pendingIds.includes(live.connectionId) || editorInstance?.getModel() !== model || model.getVersionId() !== version) {
            window.alert('Query context changed. Review the SQL and try again.')
            return
        }
        if (schema) {
            schemaChecking.current = true
            try {
                if (schema.original) {
                    const result = await window.dataforge.database.metadata.structure(live.connectionId, {databaseName: live.databaseName, tableName: schema.tableName})
                    if (!result.success || JSON.stringify(result.data) !== JSON.stringify(schema.original)) throw new Error('Schema changed or could not be verified. Reopen designer.')
                } else {
                    const result = await window.dataforge.database.metadata.tables(live.connectionId, live.databaseName)
                    if (!result.success || result.data.some(t => t.name.toLowerCase() === schema.tableName.toLowerCase())) throw new Error('Table already exists or metadata could not be verified.')
                }
                const state = useTabsStore.getState()
                const current = state.tabs.find(t => t.id === tab.id)
                const sessions = useConnectionSessionStore.getState()
                const tx = useManualTransactionStore.getState()
                if (state.activeTabId !== tab.id || current !== latestTab || sessions.pendingIds.includes(live.connectionId) || sessions.sessions[live.connectionId]?.status !== 'connected' || sessions.sessions[live.connectionId]?.connectedAt !== schema.connectedAt || model.getVersionId() !== version || tx.busy || !tx.synchronized || tx.transactions[tab.id]) throw new Error('Context changed during schema verification.')
            } catch (error) {
                window.alert(String(error)); return
            } finally { schemaChecking.current = false }
        }
        setCollapsed(false)
        setMaximized(false)
        const input = { connectionId: live.connectionId, expectedConnectedAt: session.connectedAt, databaseName: live.databaseName, sql, guardianReviewed: risk?.requiresReview === true || policy?.requireEnhancedReview === true }
        if (explain) void execution.explain(input)
        else if (batch) void execution.runBatch(input)
        else void execution.run(input)
    }
    function run() { executeSql(false) }
    function runAll() { executeSql(true) }
    function formatQuery() {
        const editorInstance = instance.current
        const model = editorInstance?.getModel()
        const selection = editorInstance?.getSelection()
        if (!active || !ready || execution.running || !editorInstance || !model || !selection || editorInstance.getOption(monaco.editor.EditorOption.readOnly)) return
        if ((editorInstance.getSelections()?.length ?? 0) > 1) {
            window.alert('Use a single selection to format SQL.')
            return
        }
        const range = selection.isEmpty() ? model.getFullModelRange() : selection
        const original = model.getValueInRange(range)
        try {
            const formatted = formatSql(original, preferences.tabSize)
            if (formatted === original) return
            editorInstance.pushUndoStop()
            editorInstance.executeEdits('dataforge.format', [{ range, text: formatted, forceMoveMarkers: true }])
            editorInstance.pushUndoStop()
            editorInstance.focus()
        } catch (error) {
            window.alert(error instanceof Error ? error.message : 'Unable to format SQL.')
        }
    }
    useEffect(() => { runAllRef.current = runAll; formatRef.current = formatQuery })
    function mountEditor(value: editor.IStandaloneCodeEditor) {
        instance.current = value
        value.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => runAllRef.current())
        value.addCommand(monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF, () => formatRef.current())
        setReady(true)
    }
    function command(name: string) {
        instance.current?.trigger('toolbar', name, null)
        instance.current?.focus()
    }
    return <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
        {protectionOpen && active && <ConnectionProtectionDialog onClose={() => setProtectionOpen(false)}/>}
        <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-1 text-xs"><strong className={policy?.readOnly ? "text-danger" : policy?.requireEnhancedReview ? "text-warning" : "text-muted"}>{!tab.connectionId ? "No connection" : policy ? policy.environment.toUpperCase() : protection?.error ? "Protection unavailable" : "Checking protection…"}</strong><span>{policy?.readOnly ? "SQL blocked · browse only" : protection?.error ?? ""}</span><button className="ml-auto rounded border border-border px-2 py-1" disabled={execution.running || !!review} onClick={() => setProtectionOpen(true)}>Protection settings</button></div>
        {review && <GuardianDialog review={review} onDecision={settleReview}/>}
        <SqlEditorToolbar contextLocked={contextLocked} batchBlocked={!!transaction} running={execution.running} cancelling={execution.cancelling} canRun={canRun} onRun={run} onExplain={() => executeSql(false, true)} onRunAll={runAll} onStop={() => void execution.cancel()} context={context} connectionId={tab.connectionId} databaseName={tab.databaseName} editorReady={ready} wordWrap={wordWrap} maximized={maximized} onFormat={formatQuery} onUndo={() => command('undo')} onRedo={() => command('redo')} onToggleWordWrap={() => setWrap(!wordWrap)} onToggleMaximize={() => setMaximized(v => !v)}/>
        <TransactionToolbar beginBlocked={!policy || policy.requireEnhancedReview} tabId={tab.id} active={active} running={execution.running}/>
        <div ref={body} className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                <div className="relative min-h-0 flex-1 overflow-hidden">
                    <SqlEditor onExecute={run} readOnly={execution.running || !!review} value={tab.sql} onChange={edit} onMount={mountEditor} onPositionChange={setPosition} fontSize={preferences.fontSize} tabSize={preferences.tabSize} wordWrap={wordWrap}/>
                </div>
                <SqlProblemsPanel findings={diagnostics.findings} checking={diagnostics.checking} enabled={analysisEnabled} onToggle={() => setAnalysisEnabled(v => !v)} onNavigate={item => {
                    const editorInstance = instance.current
                    const model = editorInstance?.getModel()
                    if (!editorInstance || !model || model.getValue() !== tab.sql) return
                    const position = model.getPositionAt(item.start)
                    editorInstance.setPosition(position)
                    editorInstance.revealPositionInCenter(position)
                    editorInstance.focus()
                }}/>
                <SqlOptimizerPanel sql={tab.sql} active={active} disabled={!ready || execution.running || !!review} onNavigate={offset => {
                    const ed = instance.current
                    const model = ed?.getModel()
                    if (!ed || !model || !active || model.getValue() !== tab.sql) return
                    const pos = model.getPositionAt(offset)
                    ed.setPosition(pos)
                    ed.revealPositionInCenter(pos)
                    ed.focus()
                }} onApply={(original, candidate) => {
                    const ed = instance.current
                    const model = ed?.getModel()
                    const state = useTabsStore.getState()
                    const live = state.tabs.find(t => t.id === tab.id)
                    if (!ed || !model || execution.running || decision.current || state.activeTabId !== tab.id || live?.type !== 'query' || live.sql !== original || model.getValue() !== original || ed.getOption(monaco.editor.EditorOption.readOnly)) return false
                    ed.pushUndoStop()
                    const applied = ed.executeEdits('dataforge.optimizer', [{ range: model.getFullModelRange(), text: candidate, forceMoveMarkers: true }])
                    ed.pushUndoStop()
                    ed.focus()
                    return applied
                }}/>
                <SqlHealthPanel sql={tab.sql} active={active} disabled={!ready || execution.running || !!review} onNavigate={offset => {
                    const ed = instance.current
                    const model = ed?.getModel()
                    if (!ed || !model || !active || model.getValue() !== tab.sql) return
                    const pos = model.getPositionAt(offset)
                    ed.setPosition(pos)
                    ed.revealPositionInCenter(pos)
                    ed.focus()
                }} onApply={(original, candidate) => {
                    const validated = resolveSqlQuickFix(tab.sql, original, candidate)
                    if (validated === null) return false

                    const ed = instance.current
                    const model = ed?.getModel()
                    const state = useTabsStore.getState()
                    const live = state.tabs.find(t => t.id === tab.id)
                    if (!ed || !model || execution.running || decision.current || state.activeTabId !== tab.id || live?.type !== 'query' || live.sql !== original || model.getValue() !== original || ed.getOption(monaco.editor.EditorOption.readOnly)) return false
                    ed.pushUndoStop()
                    const applied = ed.executeEdits('dataforge.health', [{ range: model.getFullModelRange(), text: validated, forceMoveMarkers: true }])
                    ed.pushUndoStop()
                    ed.focus()
                    return applied
                }}/>
                <SqlEditorStatusBar position={position} lineCount={tab.sql.split(/\r\n|\r|\n/).length} characterCount={tab.sql.length} tabSize={preferences.tabSize} wordWrap={wordWrap}/>
            </div>
            {!maximized && !collapsed && <div role="separator" aria-label="Resize query results" aria-orientation="horizontal" aria-valuemin={15} aria-valuemax={75} aria-valuenow={Math.round(percent)} tabIndex={0} className="flex h-2 shrink-0 touch-none cursor-row-resize items-center justify-center bg-surface hover:bg-primary/30 focus-visible:bg-primary/30" onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); drag.current = { y: e.clientY, percent }; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={e => { const start = drag.current; const height = body.current?.clientHeight; if (start && height) setPercent(clamp(start.percent + (start.y - e.clientY) / height * 100)) }} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} onLostPointerCapture={() => { drag.current = null }} onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setPercent(v => clamp(v + (e.key === 'ArrowUp' ? 5 : -5))) } }}><div className="h-0.5 w-8 rounded bg-muted"/></div>}
            <div hidden={maximized} className="shrink-0 overflow-hidden" style={{ height: collapsed ? 36 : `${percent}%` }}>
                <SqlResultsPanel execution={execution} collapsed={collapsed} onToggle={() => setCollapsed(v => !v)}/>
            </div>
        </div>
    </div>
}

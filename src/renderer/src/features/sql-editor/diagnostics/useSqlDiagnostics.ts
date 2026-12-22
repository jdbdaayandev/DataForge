import { useEffect, useState } from 'react'
import type { editor } from 'monaco-editor'
import { monaco } from '../config/monaco.config'
import { analyzeSqlDiagnostics } from '@shared/utils/sql-diagnostics.utils'
import type { SqlDiagnostic } from '@shared/types/sql-diagnostic.types'
import { loadSchemaDiagnostics } from './sql-schema.service'

const OWNER = 'dataforge.sql.diagnostics'
export function useSqlDiagnostics(instance: editor.IStandaloneCodeEditor | null, active: boolean, enabled: boolean, source: string, connectionId?: string, epoch?: number, databaseName?: string) {
    const [findings, setFindings] = useState<SqlDiagnostic[]>([])
    const [checking, setChecking] = useState(false)
    useEffect(() => {
        const model = instance?.getModel()
        setFindings([])
        setChecking(false)
        if (!model || model.isDisposed() || !active || !enabled) return
        let disposed = false
        let generation = 0
        let timer: ReturnType<typeof setTimeout> | undefined
        const clear = () => { if (!model.isDisposed()) monaco.editor.setModelMarkers(model, OWNER, []) }
        const schedule = () => {
            const ticket = ++generation
            if (timer !== undefined) clearTimeout(timer)
            clear()
            setFindings([])
            setChecking(true)
            const text = model.getValue()
            const version = model.getVersionId()
            const current = () => !disposed && ticket === generation && !model.isDisposed() && instance?.getModel() === model && model.getVersionId() === version
            const publish = (items: SqlDiagnostic[]) => {
                if (!current()) return
                const valid = items.filter(item => item.start >= 0 && item.end >= item.start && item.end <= text.length).slice(0, 200)
                monaco.editor.setModelMarkers(model, OWNER, valid.map(item => {
                    const start = model.getPositionAt(item.start)
                    const end = model.getPositionAt(Math.min(text.length, Math.max(item.end, item.start + 1)))
                    return { startLineNumber: start.lineNumber, startColumn: start.column, endLineNumber: end.lineNumber, endColumn: end.column, message: item.message, code: item.code, source: 'DataForge', severity: item.severity === 'error' ? monaco.MarkerSeverity.Error : item.severity === 'warning' ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Info }
                }))
                setFindings(valid)
            }
            timer = setTimeout(async () => {
                if (!current()) return
                try {
                    if (text.length > 100000) return
                    const local = analyzeSqlDiagnostics(text).diagnostics
                    publish(local)
                    if (connectionId && epoch && databaseName && !local.some(item => item.severity === 'error')) {
                        const schema = await loadSchemaDiagnostics(text, connectionId, epoch, databaseName, current)
                        publish([...local, ...schema])
                    }
                } catch { /* Analysis is advisory; never interrupt editing. */ }
                finally { if (current()) setChecking(false) }
            }, 400)
        }
        const subscription = model.onDidChangeContent(schedule)
        schedule()
        return () => { disposed = true; if (timer !== undefined) clearTimeout(timer); subscription.dispose(); clear() }
    }, [instance, active, enabled, source, connectionId, epoch, databaseName])
    return { findings, checking }
}

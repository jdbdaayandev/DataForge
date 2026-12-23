import { useEffect, useRef, useState } from 'react'
import { FileSpreadsheet, FileJson, FileCode, FileText, CheckCircle2, XCircle, AlertTriangle, Loader2 } from 'lucide-react'
import Dialog from '@/components/ui/Dialog'
import Button from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import type { TransferFormat, TransferTarget, ExportJobStatus, CsvExportResult } from '@shared/types/data-transfer.types'
import { createExportDraft, EXPORT_STEPS, validateExportFormat } from '../types/export-wizard.types'

import { useTableStructure } from '@/features/tables/hooks/useTableStructure'
import type { TransferFileSelection } from '@shared/types/transfer-file.types'

const formats = [
    { id: 'csv', label: 'CSV', detail: 'Comma-separated values', icon: FileText },
    { id: 'json', label: 'JSON', detail: 'Structured data', icon: FileJson },
    { id: 'sql', label: 'SQL', detail: 'SQL export script', icon: FileCode },
    { id: 'xlsx', label: 'Excel', detail: 'Excel workbook', icon: FileSpreadsheet }
] as const satisfies readonly { id: TransferFormat; label: string; detail: string; icon: typeof FileText }[]

export default function ExportWizard({ target, onClose }: { target: TransferTarget; onClose: () => void }): React.JSX.Element {
    const [draft, setDraft] = useState(() => createExportDraft(target))
    const [step, setStep] = useState(0)
    const session = useConnectionSessionStore(s => s.sessions[target.connectionId])
    const pending = useConnectionSessionStore(s => s.pendingIds.includes(target.connectionId))
    const live = !pending && session?.status === 'connected' && session.connectedAt === target.expectedConnectedAt
    const metadata = useTableStructure(target.connectionId, target.table, live)
    const available = (metadata.structure?.columns ?? []).filter(c => draft.format !== 'sql' || !/\b(?:VIRTUAL|STORED|PERSISTENT) GENERATED\b/i.test(c.mysqlAttributes?.extra ?? ''))
    const selected = available.filter(c => draft.columns === null || draft.columns.includes(c.name))
    const [file, setFile] = useState<TransferFileSelection | null>(null)
    const [choosing, setChoosing] = useState(false)
    const [fileError, setFileError] = useState('')
    const fileRef = useRef<TransferFileSelection | null>(null)
    const mounted = useRef(true)
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; if (fileRef.current) void window.dataforge.transferFile.release(fileRef.current.token).catch(() => undefined) } }, [])
    function clearFile(): void {
        if (fileRef.current) void window.dataforge.transferFile.release(fileRef.current.token).catch(() => undefined)
        fileRef.current = null
        setFile(null)
    }
    async function chooseFile(): Promise<void> {
        if (!draft.format || choosing || !live) return
        setChoosing(true); setFileError('')
        try {
            const result = await window.dataforge.transferFile.selectExport(draft.format, target.table.tableName)
            if (result.status === 'selected') {
                if (!mounted.current) { await window.dataforge.transferFile.release(result.file.token); return }
                clearFile(); fileRef.current = result.file; setFile(result.file)
            } else if (result.status === 'error' && mounted.current) setFileError(result.message)
        } catch { if (mounted.current) setFileError('Unable to select destination.') }
        finally { if (mounted.current) setChoosing(false) }
    }
    const error = validateExportFormat(draft)
    const columnsValid = !metadata.isLoading && !metadata.error && selected.length > 0 && (draft.columns === null || draft.columns.every(name => available.some(c => c.name === name)))
    const scopeValid = draft.scope === 'all' || (/^\d+$/.test(draft.rowLimit) && Number(draft.rowLimit) >= 1 && Number(draft.rowLimit) <= 100000 && available.some(c => c.primaryKey))
    const nextAllowed = live && !error && !choosing && (step === 0 || columnsValid) && (step < 2 || scopeValid) && (step < 4 || file?.format === draft.format)

    const [running, setRunning] = useState(false)
    const [progress, setProgress] = useState<ExportJobStatus | null>(null)
    const [result, setResult] = useState<CsvExportResult | null>(null)
    const [cancelling, setCancelling] = useState(false)
    const active = useRef(false)
    useEffect(() => {
        if (!running) return
        let disposed = false
        const poll = () => { void window.dataforge.transferFile.exportStatus().then(value => { if (!disposed) setProgress(value) }).catch(() => undefined) }
        poll()
        const timer = setInterval(poll, 250)
        return () => { disposed = true; clearInterval(timer) }
    }, [running])
    async function execute(): Promise<void> {
        if (active.current || !nextAllowed || !file || !draft.format) return
        active.current = true; setRunning(true); setResult(null); setProgress(null); setCancelling(false)
        const api = window.dataforge.transferFile
        const input = { target, fileToken: file.token, columns: selected.map(c => c.name), ...(draft.scope === 'limit' ? { rowLimit: Number(draft.rowLimit) } : {}) }
        try {
            const outcome = await (draft.format === 'csv' ? api.exportCsv({ ...input, options: draft.csv, utf8Bom: draft.utf8Bom }) : draft.format === 'json' ? api.exportJson({ ...input, pretty: draft.prettyJson }) : draft.format === 'sql' ? api.exportSql(input) : api.exportXlsx({ ...input, includeHeader: draft.xlsxHeader }))
            if (mounted.current) { setResult(outcome); if (outcome.status === 'completed') { fileRef.current = null; setFile(null) } }
        } catch { if (mounted.current) setResult({ status: 'error', message: 'Export failed. Check the connection and destination.' }) }
        finally { active.current = false; if (mounted.current) { setRunning(false); setCancelling(false) } }
    }
    async function cancel(): Promise<void> {
        setCancelling(true)
        try { if (!await window.dataforge.transferFile.cancelExport()) setCancelling(false) }
        catch { setCancelling(false) }
    }
    const fieldClass = "rounded border border-border bg-surface px-2 py-1 text-sm"
    return (
        <Dialog open title="Export Wizard" description={`${target.table.databaseName} / ${target.table.tableName}`} onClose={() => { if (!choosing && !active.current) onClose() }} className="max-w-3xl"
            footer={running ? <Button variant="outline" disabled={cancelling || progress?.cancellable === false} onClick={() => void cancel()}>{cancelling ? 'Cancelling…' : 'Cancel export'}</Button> : <><Button variant="outline" disabled={choosing} onClick={onClose}>{step === 5 ? 'Close' : 'Cancel'}</Button><Button variant="outline" disabled={step === 0 || choosing} onClick={() => { setResult(null); setStep(s => s - 1) }}>Back</Button>{step < 5 ? <Button disabled={!nextAllowed} onClick={() => setStep(s => s + 1)}>Next</Button> : <Button disabled={!nextAllowed || result?.status === 'completed'} onClick={() => void execute()}>Export</Button>}</>}>
            <ol className="mb-5 flex flex-wrap gap-2" aria-label="Export steps">
                {EXPORT_STEPS.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined} className={cn('rounded border px-2 py-1 text-xs', index === step ? 'border-primary text-primary' : 'border-border text-muted')}>{index + 1}. {label}</li>)}
            </ol>
            {!live && <p role="alert" className="mb-4 text-sm text-warning">Connection changed. Close the wizard and reconnect before exporting.</p>}
            {step === 0 ? <><h3 className="mb-3 text-sm font-semibold">Choose export format</h3><div role="radiogroup" aria-label="Export format" className="grid grid-cols-2 gap-3">
                {formats.map(({ id, label, detail, icon: Icon }) => <label key={id} className={cn('flex cursor-pointer items-center gap-3 rounded-lg border p-4', draft.format === id ? 'border-primary bg-primary/10' : 'border-border bg-surface')}>
                    <input type="radio" name="export-format" checked={draft.format === id} disabled={!live} onChange={() => { clearFile(); setDraft(old => ({ ...old, format: id, columns: null })) }} />
                    <Icon size={24} className="shrink-0 text-primary"/><span><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted">{detail}</span></span>
                </label>)}
            </div>
            </> : step === 3 ? <>{draft.format && <fieldset disabled={!live} className="mt-4 space-y-3 rounded-lg border border-border p-4 text-sm">
                <legend className="px-2 font-semibold">Format options</legend>
                {draft.format === 'csv' && <>
                    <label className="flex items-center justify-between gap-3">Delimiter
                        <select className={fieldClass} value={draft.csv.delimiter} onChange={e => { const delimiter = e.target.value; if (delimiter === ',' || delimiter === ';' || delimiter === '\t') setDraft(old => ({ ...old, csv: { ...old.csv, delimiter } })) }}>
                            <option value=",">Comma (,)</option><option value=";">Semicolon (;)</option><option value={'\t'}>Tab</option>
                        </select>
                    </label>
                    <label className="flex items-center justify-between gap-3">NULL representation<input className={fieldClass} maxLength={64} value={draft.csv.nullToken} onChange={e => { const nullToken = e.target.value; setDraft(old => ({ ...old, csv: { ...old.csv, nullToken } })) }} /></label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={draft.csv.includeHeader} onChange={e => { const includeHeader = e.target.checked; setDraft(old => ({ ...old, csv: { ...old.csv, includeHeader } })) }} /> Include column headers</label>
                    <label className="flex items-center gap-2"><input type="checkbox" checked={draft.csv.protectFormulas} onChange={e => { const protectFormulas = e.target.checked; setDraft(old => ({ ...old, csv: { ...old.csv, protectFormulas } })) }} /> Protect against spreadsheet formulas</label>
                    {!draft.csv.protectFormulas && <p className="text-warning text-xs">Untrusted values may execute as formulas when opened in spreadsheet software.</p>}
                    <label className="flex items-center gap-2"><input type="checkbox" checked={draft.utf8Bom} onChange={e => { const utf8Bom = e.target.checked; setDraft(old => ({ ...old, utf8Bom })) }} /> UTF-8 BOM (spreadsheet compatibility)</label>
                </>}
                {draft.format === 'json' && <label className="flex items-center gap-2"><input type="checkbox" checked={draft.prettyJson} onChange={e => { const prettyJson = e.target.checked; setDraft(old => ({ ...old, prettyJson })) }} /> Pretty print JSON</label>}
                {draft.format === 'xlsx' && <label className="flex items-center gap-2"><input type="checkbox" checked={draft.xlsxHeader} onChange={e => { const xlsxHeader = e.target.checked; setDraft(old => ({ ...old, xlsxHeader })) }} /> Include column headers</label>}
                {draft.format === 'sql' && <p className="text-muted">Data-only INSERT statements, wrapped in a transaction. Requires an existing compatible table. Generated columns are excluded.</p>}
                <Button variant="outline" onClick={() => setDraft(old => { const defaults = createExportDraft(old.target); return { ...old, ...(old.format === 'csv' ? { csv: defaults.csv, utf8Bom: defaults.utf8Bom } : old.format === 'json' ? { prettyJson: defaults.prettyJson } : old.format === 'xlsx' ? { xlsxHeader: defaults.xlsxHeader } : {}) } })}>Reset format defaults</Button>
                {error && <p role="alert" className="text-warning text-xs">{error}</p>}
            </fieldset>}</> : step === 1 ? <section className="space-y-3">
                <h3 className="font-semibold text-sm">Select columns ({selected.length}/{available.length})</h3>
                {metadata.isLoading && <p>Loading table metadata…</p>}
                {metadata.error && <p role="alert" className="text-danger">{metadata.error}</p>}
                <div className="flex gap-2"><Button variant="outline" onClick={() => setDraft(old => ({ ...old, columns: null }))}>Select all</Button><Button variant="outline" onClick={() => setDraft(old => ({ ...old, columns: [] }))}>Clear</Button><Button variant="outline" onClick={metadata.refresh}>Refresh</Button></div>
                <div className="max-h-64 overflow-auto rounded border border-border divide-y divide-border">{available.map(c => <label key={c.name} className="flex items-center gap-3 p-2 text-sm"><input type="checkbox" checked={selected.some(x => x.name === c.name)} onChange={e => { const checked = e.target.checked; setDraft(old => ({ ...old, columns: checked ? [...selected.map(x => x.name), c.name] : selected.filter(x => x.name !== c.name).map(x => x.name) })) }}/><span className="flex-1">{c.name}</span><span className="text-muted">{c.columnType}{c.primaryKey ? ' · PK' : ''}</span></label>)}</div>
                {draft.format === 'sql' && <p className="text-xs text-muted">Generated columns are excluded. Partial SQL exports may require defaults on omitted columns.</p>}
                {!columnsValid && !metadata.isLoading && <p className="text-warning text-xs">Select at least one valid column.</p>}
            </section> : step === 2 ? <section className="space-y-3 text-sm">
                <h3 className="font-semibold">Export scope</h3>
                <label className="flex gap-2"><input type="radio" name="scope" checked={draft.scope === 'all'} onChange={() => setDraft(old => ({ ...old, scope: 'all' }))}/>Entire table (up to 100,000 rows)</label>
                <label className="flex gap-2"><input type="radio" name="scope" checked={draft.scope === 'limit'} disabled={!available.some(c => c.primaryKey)} onChange={() => setDraft(old => ({ ...old, scope: 'limit' }))}/>First N rows (primary key order)</label>
                {draft.scope === 'limit' && <label className="flex gap-2 items-center">Row limit<input className={fieldClass} type="number" min={1} max={100000} value={draft.rowLimit} onChange={e => setDraft(old => ({ ...old, rowLimit: e.target.value }))}/></label>}
                {!scopeValid && <p className="text-warning">Enter a row limit from 1 to 100,000 and select a table with a primary key.</p>}
                <p className="text-xs text-muted">Current page, selected rows and grid filters are not connected yet. Exports will use committed data only.</p>
            </section> : step === 4 ? <section className="space-y-3 text-sm">
                <h3 className="font-semibold">File destination</h3><Button variant="outline" loading={choosing} disabled={!live} onClick={() => void chooseFile()}>Choose destination…</Button>
                <p>{file?.name ?? 'No destination selected'}</p>{fileError && <p role="alert" className="text-danger">{fileError}</p>}
                <p className="text-xs text-muted">The file selection is temporary. No file is written at this step.</p>
            </section> : <section className="space-y-3 text-sm">
                <h3 className="font-semibold">Review export configuration</h3>
                <dl className="grid grid-cols-[auto_1fr] gap-2 rounded border border-border p-3"><dt>Table</dt><dd>{target.table.databaseName}.{target.table.tableName}</dd><dt>Format</dt><dd>{draft.format?.toUpperCase()}</dd><dt>Columns</dt><dd className="break-all">{selected.map(c => c.name).join(', ')}</dd><dt>Scope</dt><dd>{draft.scope === 'all' ? 'Entire table' : `First ${draft.rowLimit} rows by primary key`}</dd><dt>Destination</dt><dd className="break-all">{file?.name}</dd><dt>Settings</dt><dd>{draft.format === 'csv' ? `Delimiter: ${draft.csv.delimiter === '\t' ? 'Tab' : draft.csv.delimiter}; headers: ${draft.csv.includeHeader}; formula protection: ${draft.csv.protectFormulas}; BOM: ${draft.utf8Bom}; NULL: ${JSON.stringify(draft.csv.nullToken)}` : draft.format === 'json' ? `Pretty print: ${draft.prettyJson}` : draft.format === 'xlsx' ? `Headers: ${draft.xlsxHeader}` : 'Transactional INSERT statements'}</dd></dl>
                {running && <div role="status" className="space-y-2 rounded border border-primary/30 bg-primary/5 p-3 text-primary"><p className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" aria-hidden="true"/>{cancelling ? 'Cancellation requested…' : progress?.stage ?? 'Starting export…'}</p><progress className="w-full accent-primary" max={Math.max(1, progress?.totalRows ?? 1)} value={progress?.totalRows === undefined ? undefined : progress.processedRows}/><p>{progress?.processedRows ?? 0} / {progress?.totalRows ?? '…'} rows</p></div>}
                {result && <div role={result.status === 'error' ? 'alert' : 'status'} className={cn('flex items-start gap-2 rounded border p-3', result.status === 'completed' ? 'border-success/30 bg-success/10 text-success' : result.status === 'cancelled' ? 'border-warning/30 bg-warning/10 text-warning' : 'border-danger/30 bg-danger/10 text-danger')}>
                    {result.status === 'completed' ? <CheckCircle2 size={18} className="shrink-0" aria-hidden="true"/> : result.status === 'cancelled' ? <AlertTriangle size={18} className="shrink-0" aria-hidden="true"/> : <XCircle size={18} className="shrink-0" aria-hidden="true"/>}
                    <div className="min-w-0 break-words"><p className="font-semibold">{result.status === 'completed' ? 'Export successful' : result.status === 'cancelled' ? 'Export cancelled' : 'Export failed'}</p><p className="mt-1">{result.status === 'completed' ? `${result.rows} rows, ${result.bytes} bytes exported.` : result.status === 'cancelled' ? 'No new file was published.' : result.message}</p></div>
                </div>}
            </section>}
            <p className="mt-4 text-xs text-muted">Exports committed database records only. Existing destination files are replaced only when export succeeds.</p>
        </Dialog>
    )
}

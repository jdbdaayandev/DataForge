import { useState } from 'react'
import { FileSpreadsheet, FileJson, FileCode, FileText } from 'lucide-react'
import Dialog from '@/components/ui/Dialog'
import Button from '@/components/ui/Button'
import { cn } from '@/lib/utils'
import { useConnectionSessionStore } from '@/features/connections/stores/connection-session.store'
import type { TransferFormat, TransferTarget } from '@shared/types/data-transfer.types'
import { createExportDraft, EXPORT_STEPS, validateExportFormat } from '../types/export-wizard.types'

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
    const error = validateExportFormat(draft)
    const fieldClass = "rounded border border-border bg-surface px-2 py-1 text-sm"
    return (
        <Dialog open title="Export Wizard" description={`${target.table.databaseName} / ${target.table.tableName}`} onClose={onClose} className="max-w-3xl"
            footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant="outline" disabled={step === 0} onClick={() => setStep(0)}>Back</Button><Button disabled={!live || !!error || step !== 0} onClick={() => setStep(1)}>Next</Button></>}>
            <ol className="mb-5 flex flex-wrap gap-2" aria-label="Export steps">
                {EXPORT_STEPS.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined} className={cn('rounded border px-2 py-1 text-xs', index === step ? 'border-primary text-primary' : 'border-border text-muted')}>{index + 1}. {label}</li>)}
            </ol>
            {!live && <p role="alert" className="mb-4 text-sm text-warning">Connection changed. Close the wizard and reconnect before exporting.</p>}
            {step === 0 ? <><h3 className="mb-3 text-sm font-semibold">Choose export format</h3><div role="radiogroup" aria-label="Export format" className="grid grid-cols-2 gap-3">
                {formats.map(({ id, label, detail, icon: Icon }) => <label key={id} className={cn('flex cursor-pointer items-center gap-3 rounded-lg border p-4', draft.format === id ? 'border-primary bg-primary/10' : 'border-border bg-surface')}>
                    <input type="radio" name="export-format" checked={draft.format === id} disabled={!live} onChange={() => setDraft(old => ({ ...old, format: id }))} />
                    <Icon size={24} className="shrink-0 text-primary"/><span><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted">{detail}</span></span>
                </label>)}
            </div>
            {draft.format && <fieldset disabled={!live} className="mt-4 space-y-3 rounded-lg border border-border p-4 text-sm">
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
            </fieldset>}</> : <div className="rounded-lg border border-border bg-surface p-5"><h3 className="text-sm font-semibold">Column selection</h3><p className="mt-2 text-xs text-muted">Format selected: {draft.format?.toUpperCase()}. Column selection and subsequent steps will be connected in the next phases. No file has been created.</p></div>}
            <p className="mt-4 text-xs text-muted">Exports will use committed database records. This architecture preview does not execute an export.</p>
        </Dialog>
    )
}

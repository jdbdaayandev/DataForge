import Select from '@/components/ui/Select'
import { useState } from 'react'
import { Filter, Plus, X } from 'lucide-react'
import type { TableFilter, TableFilterCondition, TableFilterOperator } from '@shared/types/table-filter.types'

interface Props {
    onClose?: () => void
    columns: readonly { name: string }[]
    filter: TableFilter
    disabled: boolean
    onChange: (filter: TableFilter) => void
}

const operators: { value: TableFilterOperator; label: string }[] = [
    { value: 'eq', label: 'Equals' }, { value: 'ne', label: 'Not equals' },
    { value: 'gt', label: 'Greater than' }, { value: 'gte', label: 'Greater than or equal' },
    { value: 'lt', label: 'Less than' }, { value: 'lte', label: 'Less than or equal' },
    { value: 'contains', label: 'Contains' }, { value: 'startsWith', label: 'Starts with' },
    { value: 'endsWith', label: 'Ends with' }, { value: 'isNull', label: 'Is NULL' },
    { value: 'isNotNull', label: 'Is not NULL' }
]
const isNullOperator = (operator: TableFilterOperator): boolean => operator === 'isNull' || operator === 'isNotNull'
const fieldClass = 'min-w-0 rounded border border-border bg-surface px-2 py-1 disabled:opacity-40'
const buttonClass = 'rounded px-2 py-1 hover:bg-secondary disabled:opacity-40'
type DraftCondition = TableFilterCondition & { id: string }

export default function DataGridFilterBar({ columns, filter, disabled, onChange, onClose }: Props) {
    const [open, setOpen] = useState(Boolean(onClose))
    const [match, setMatch] = useState<TableFilter['match']>(filter.match)
    const [conditions, setConditions] = useState<DraftCondition[]>(() => filter.conditions.map(item => ({ ...item, id: crypto.randomUUID() })))
    const valid = conditions.every(item => columns.some(column => column.name === item.columnName) &&
        (isNullOperator(item.operator) || (typeof item.value === 'string' && item.value.length <= 4096)))

    function close(): void {
        if (onClose) onClose()
        else setOpen(false)
    }
    function start(): void {
        setMatch(filter.match)
        setConditions(filter.conditions.map(item => ({ ...item, id: crypto.randomUUID() })))
        setOpen(true)
    }
    function update(id: string, patch: Partial<TableFilterCondition>): void {
        setConditions(previous => previous.map(item => item.id === id ? { ...item, ...patch } : item))
    }
    function apply(): void {
        if (disabled || !valid) return
        onChange({ match: conditions.length ? match : 'all', conditions: conditions.map(item =>
            isNullOperator(item.operator) ? { columnName: item.columnName, operator: item.operator } :
                { columnName: item.columnName, operator: item.operator, value: item.value ?? '' }) })
        close()
    }
    return (
        <div className="shrink-0 border-b border-border text-xs">
            <div className="flex items-center gap-2 px-3 py-2">
                <Filter size={14} />
                {!onClose && <button type="button" className={buttonClass} disabled={disabled} aria-expanded={open}
                    onClick={() => open ? setOpen(false) : start()}>Filter ({filter.conditions.length})</button>}
                {onClose && <span className="font-medium">Filter conditions</span>}
                {filter.conditions.length > 0 && <button type="button" className={buttonClass} disabled={disabled}
                    onClick={() => { onChange({ match: 'all', conditions: [] }); close() }}>Clear filter</button>}
            </div>
            {open && <fieldset disabled={disabled} className="max-h-64 space-y-2 overflow-auto px-3 pb-3">
                <div className="w-44 min-w-0 shrink-0"><Select aria-label="Match conditions" value={match}
                    onChange={event => setMatch(event.target.value === 'any' ? 'any' : 'all')} disabled={disabled} options={[{ value: 'all', label: 'Match all (AND)' }, { value: 'any', label: 'Match any (OR)' }]} /></div>
                {conditions.map(item => <div key={item.id} className="flex flex-wrap items-center gap-2">
                    <div className="w-44 min-w-0 shrink-0"><Select aria-label="Filter column" value={item.columnName}
                        onChange={event => update(item.id, { columnName: event.target.value })} disabled={disabled} searchable options={[...(!columns.some(column => column.name === item.columnName) ? [{ value: item.columnName, label: `${item.columnName} (unavailable)` }] : []), ...columns.map(column => ({ value: column.name, label: column.name }))]} /></div>
                    <div className="w-48 min-w-0 shrink-0"><Select aria-label="Filter operator" value={item.operator}
                        onChange={event => { const operator = event.target.value as TableFilterOperator; update(item.id, { operator, value: isNullOperator(operator) ? undefined : item.value ?? '' }) }} disabled={disabled} options={operators} /></div>
                    {!isNullOperator(item.operator) && <input aria-label="Filter value" className={fieldClass + ' flex-1'} value={item.value ?? ''} maxLength={4096}
                        onChange={event => update(item.id, { value: event.target.value })} />}
                    <button type="button" className={buttonClass} aria-label="Remove condition" onClick={() => setConditions(previous => previous.filter(condition => condition.id !== item.id))}><X size={14}/></button>
                </div>)}
                <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className={buttonClass + ' flex items-center gap-1'} disabled={columns.length === 0 || conditions.length >= 32}
                        onClick={() => { const column = columns[0]; if (column && conditions.length < 32) setConditions(previous => [...previous, { id: crypto.randomUUID(), columnName: column.name, operator: 'eq', value: '' }]) }}><Plus size={14}/> Add condition</button>
                    <div className="flex-1" />
                    <button type="button" className={buttonClass} onClick={() => { setConditions([]); setMatch('all') }}>Reset draft</button>
                    <button type="button" className={buttonClass} onClick={close}>Cancel</button>
                    <button type="button" disabled={!valid} className="rounded bg-primary px-3 py-1 text-white disabled:opacity-40" onClick={apply}>Apply filter</button>
                </div>
            </fieldset>}
        </div>
    )
}

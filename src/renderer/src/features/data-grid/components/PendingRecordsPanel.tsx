import {
    ChevronDown,
    ChevronRight,
    PlusCircle,
    Trash2,
    Undo2,
    X
} from 'lucide-react'

import { useState } from 'react'

import type {
    InsertedRecord,
    DeletedRecord
} from '../types/record-mutation.types'

import {
    formatCellValue
} from '../utils/data-grid.utils'

interface PendingRecordsPanelProps {
    inserted: InsertedRecord[]
    deleted: DeletedRecord[]

    rowOffset: number

    onRemoveInserted: (
        id: string
    ) => void

    onRestoreDeleted: (
        id: string
    ) => void
}

export default function PendingRecordsPanel({
    inserted,
    deleted,
    rowOffset,
    onRemoveInserted,
    onRestoreDeleted
}: PendingRecordsPanelProps): React.JSX.Element | null {
    const [collapsedCount, setCollapsedCount] =
        useState<number | null>(null)

    const total =
        inserted.length +
        deleted.length

    const expanded = collapsedCount !== total

    if (total === 0) {
        return null
    }

    return (
        <div className="shrink-0 border-t border-border bg-surface">

            <button
                type="button"
                aria-expanded={expanded}
                onClick={() =>
                    setCollapsedCount(expanded ? total : null)
                }
                className="flex h-9 w-full items-center gap-2 px-3 text-xs hover:bg-secondary"
            >
                {expanded
                    ? <ChevronDown size={14}/>
                    : <ChevronRight size={14}/>}

                <span className="font-semibold">
                    Pending records
                </span>

                <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px]">
                    {total}
                </span>

                <div className="ml-auto flex items-center gap-3">
                    <span className="text-success">
                        +{inserted.length} inserted
                    </span>

                    <span className="text-danger">
                        −{deleted.length} deleted
                    </span>
                </div>
            </button>

            {expanded && (
                <div className="max-h-48 overflow-auto border-t border-border">

                    {inserted.map((record, index) => (
                        <div
                            key={record.id}
                            className="flex items-center gap-3 border-b border-border bg-success/5 px-3 py-2"
                        >
                            <PlusCircle
                                size={15}
                                className="shrink-0 text-success"
                            />

                            <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium text-success">
                                    New record {index + 1}
                                </div>

                                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                                    {Object.entries(record.values).map(
                                        ([column, value]) => (
                                            <span
                                                key={column}
                                                title={formatCellValue(value).slice(0, 2000)}
                                                className="max-w-60 truncate font-mono text-[11px] text-muted"
                                            >
                                                {column}: {formatCellValue(value)}
                                            </span>
                                        )
                                    )}

                                    {record.omittedColumns.map(
                                        column => (
                                            <span
                                                key={column}
                                                className="font-mono text-[10px] italic text-muted"
                                            >
                                                {column}: DEFAULT
                                            </span>
                                        )
                                    )}
                                </div>
                            </div>

                            <button
                                type="button"
                                title="Remove pending insertion"
                                aria-label="Remove pending insertion"
                                onClick={() =>
                                    onRemoveInserted(record.id)
                                }
                                className="shrink-0 rounded p-1.5 text-muted hover:bg-secondary hover:text-danger"
                            >
                                <X size={15}/>
                            </button>
                        </div>
                    ))}

                    {deleted.map(record => (
                        <div
                            key={record.id}
                            className="flex items-center gap-3 border-b border-border bg-danger/5 px-3 py-2"
                        >
                            <Trash2
                                size={15}
                                className="shrink-0 text-danger"
                            />

                            <div className="min-w-0 flex-1">
                                <div className="text-xs font-medium text-danger">
                                    Delete row {
                                        (
                                            rowOffset +
                                            record.rowIndex +
                                            1
                                        ).toLocaleString()
                                    }
                                </div>

                                <div className="mt-1 flex flex-wrap gap-3">
                                    {record.primaryKeys.map(key => (
                                        <span
                                            key={key.columnName}
                                            className="font-mono text-[11px] text-muted"
                                        >
                                            {key.columnName} = {
                                                formatCellValue(key.value)
                                            }
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <button
                                type="button"
                                title="Restore record"
                                onClick={() =>
                                    onRestoreDeleted(record.id)
                                }
                                className="flex shrink-0 items-center gap-1.5 rounded border border-border px-2 py-1 text-[11px] hover:bg-secondary"
                            >
                                <Undo2 size={12}/>

                                Restore
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
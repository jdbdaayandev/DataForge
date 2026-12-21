import {
    RefreshCw,
    Plus,
    Trash2,
    Save,
    Filter,
    Lock,
    Pencil,
    Undo2
} from 'lucide-react'

import { cn } from '@/lib/utils'

interface DataGridToolbarProps {
    isLoading: boolean
    isConnected: boolean
    isPending: boolean
    pageSize: number

    editable?: boolean
    hasChanges?: boolean
    changeCount?: number
    modifiedRowCount?: number
    isEditing?: boolean

    insertCount?: number
    deleteCount?: number

    canInsert?: boolean
    canDelete?: boolean

    selectedRowDeleted?: boolean

    readOnlyReason?: string

    onRefresh: () => void
    onDiscard?: () => void
    onInsert?: () => void
    onDelete?: () => void
}

export default function DataGridToolbar({
    isLoading,
    isConnected,
    isPending,
    pageSize,

    editable = false,
    hasChanges = false,
    changeCount = 0,
    modifiedRowCount = 0,
    isEditing = false,

    insertCount = 0,
    deleteCount = 0,

    canInsert = false,
    canDelete = false,

    selectedRowDeleted = false,

    readOnlyReason,

    onRefresh,
    onDiscard,
    onInsert,
    onDelete
}: DataGridToolbarProps): React.JSX.Element {
    const busy =
        isLoading ||
        isPending ||
        !isConnected ||
        isEditing

    const buttonClass =
        'flex h-7 shrink-0 items-center gap-1.5 rounded border border-border px-2 text-xs hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40'

    return (
        <div className="flex h-10 shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border bg-surface px-3">

            <button
                type="button"
                title="Refresh records"
                disabled={busy || hasChanges}
                onClick={onRefresh}
                className={buttonClass}
            >
                <RefreshCw
                    size={13}
                    className={cn(
                        isLoading && 'animate-spin'
                    )}
                />

                Refresh
            </button>

            <div className="mx-1 h-5 w-px shrink-0 bg-border"/>

            <button
                type="button"
                title="Insert new record"
                disabled={busy || !canInsert}
                onClick={onInsert}
                className={cn(
                    buttonClass,
                    'text-success'
                )}
            >
                <Plus size={15}/>

                Insert
            </button>

            <button
                type="button"
                title={
                    selectedRowDeleted
                        ? 'Restore selected record'
                        : 'Delete selected record'
                }
                disabled={busy || !canDelete}
                onClick={onDelete}
                className={cn(
                    buttonClass,

                    selectedRowDeleted
                        ? 'text-success'
                        : 'text-danger'
                )}
            >
                {selectedRowDeleted
                    ? <Undo2 size={14}/>
                    : <Trash2 size={14}/>}

                {selectedRowDeleted
                    ? 'Restore'
                    : 'Delete'}
            </button>

            <button
                type="button"
                disabled
                title="Database save — Phase 4.5"
                className={cn(
                    buttonClass,
                    'text-success'
                )}
            >
                <Save size={14}/>

                Save
            </button>

            <button
                type="button"
                title="Discard all pending changes"
                disabled={
                    !hasChanges &&
                    !isEditing
                }
                onClick={onDiscard}
                className={buttonClass}
            >
                <Undo2 size={14}/>

                Discard
            </button>

            <div className="mx-1 h-5 w-px shrink-0 bg-border"/>

            <button
                type="button"
                disabled
                title="Filter records — coming soon"
                className="rounded p-1.5 opacity-40"
            >
                <Filter size={15}/>
            </button>

            {insertCount > 0 && (
                <span className="shrink-0 text-xs font-medium text-success">
                    +{insertCount} inserted
                </span>
            )}

            {changeCount > 0 && (
                <span className="shrink-0 text-xs font-medium text-warning">
                    {changeCount} edits · {modifiedRowCount} rows
                </span>
            )}

            {deleteCount > 0 && (
                <span className="shrink-0 text-xs font-medium text-danger">
                    −{deleteCount} deleted
                </span>
            )}

            <div className="ml-auto flex shrink-0 items-center gap-3 text-[11px] text-muted">
                <span>
                    Limit: {pageSize.toLocaleString()}
                </span>

                {editable || canInsert || canDelete ? (
                    <div className="flex items-center gap-1 text-success">
                        <Pencil size={12}/>

                        Local editing
                    </div>
                ) : (
                    <div
                        title={readOnlyReason}
                        className="flex items-center gap-1"
                    >
                        <Lock size={12}/>

                        Read-only
                    </div>
                )}
            </div>
        </div>
    )
}
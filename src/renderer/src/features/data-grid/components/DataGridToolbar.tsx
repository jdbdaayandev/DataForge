import {
    RefreshCw,
    Plus,
    Trash2,
    Save,
    Filter,
    Lock
} from 'lucide-react'

import { cn } from '@/lib/utils'

interface DataGridToolbarProps {
    isLoading: boolean
    isConnected: boolean
    isPending: boolean
    pageSize: number
    onRefresh: () => void
}

export default function DataGridToolbar({
    isLoading,
    isConnected,
    isPending,
    pageSize,
    onRefresh
}: DataGridToolbarProps): React.JSX.Element {
    return (
        <div className="flex h-10 shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border bg-surface px-3">
            <button
                type="button"
                title="Refresh records"
                disabled={
                    !isConnected ||
                    isLoading ||
                    isPending
                }
                onClick={onRefresh}
                className="flex h-7 shrink-0 items-center gap-2 rounded border border-border bg-background px-2.5 text-xs hover:bg-secondary disabled:opacity-40"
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
                disabled
                title="Insert record — coming soon"
                className="rounded p-1.5 text-success opacity-40"
            >
                <Plus size={16}/>
            </button>

            <button
                type="button"
                disabled
                title="Delete record — coming soon"
                className="rounded p-1.5 text-danger opacity-40"
            >
                <Trash2 size={15}/>
            </button>

            <button
                type="button"
                disabled
                title="Save changes — coming soon"
                className="rounded p-1.5 opacity-40"
            >
                <Save size={15}/>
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

            <div className="ml-auto flex shrink-0 items-center gap-3 text-[11px] text-muted">
                <span>
                    Limit: {pageSize.toLocaleString()}
                </span>

                <div className="flex items-center gap-1">
                    <Lock size={12}/>
                    Read-only
                </div>
            </div>
        </div>
    )
}
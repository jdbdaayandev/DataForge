import {
    Rows3,
    Columns3,
    Clock3
} from 'lucide-react'

import type {
    TableDataResult
} from '@shared/types/database.types'

interface DataGridStatusBarProps {
    result: TableDataResult | null
    isLoading: boolean
    selectedRow: number | null
}

export default function DataGridStatusBar({
    result,
    isLoading,
    selectedRow
}: DataGridStatusBarProps): React.JSX.Element {
    const rowCount =
        result?.rows.length ?? 0

    const columnCount =
        result?.columns.length ?? 0

    return (
        <div className="flex h-8 shrink-0 items-center gap-3 overflow-x-auto border-t border-border bg-surface px-3 text-[11px] text-muted">
            <div className="flex shrink-0 items-center gap-1.5">
                <Rows3 size={13}/>

                {isLoading
                    ? 'Loading records...'
                    : `${rowCount.toLocaleString()} loaded records`}
            </div>

            <div className="h-4 w-px shrink-0 bg-border"/>

            <div className="flex shrink-0 items-center gap-1.5">
                <Columns3 size={13}/>

                {columnCount.toLocaleString()} columns
            </div>

            {selectedRow !== null && result && (
                <>
                    <div className="h-4 w-px shrink-0 bg-border"/>

                    <span className="shrink-0">
                        Row {
                            (
                                (result.page - 1) *
                                result.pageSize +
                                selectedRow +
                                1
                            ).toLocaleString()
                        } selected
                    </span>
                </>
            )}

            {result && (
                <>
                    <span className="ml-auto shrink-0">
                        Page {result.page}
                    </span>

                    {result.hasNextPage && (
                        <span className="shrink-0 text-primary">
                            More records available
                        </span>
                    )}

                    <div className="flex shrink-0 items-center gap-1.5">
                        <Clock3 size={12}/>

                        {result.duration.toLocaleString()} ms
                    </div>
                </>
            )}
        </div>
    )
}
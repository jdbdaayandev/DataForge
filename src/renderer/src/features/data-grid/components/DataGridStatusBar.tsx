import {
    Rows3,
    Columns3,
    Clock3,
    MousePointer2,
    AlertTriangle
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

    const selectedRowNumber =
        result && selectedRow !== null
            ? (
                (result.page - 1) *
                result.pageSize +
                selectedRow +
                1
            )
            : null

    return (
        <div className="flex h-7 shrink-0 items-center gap-3 overflow-x-auto border-t border-border bg-surface px-3 text-[11px] text-muted">

            <div className="flex shrink-0 items-center gap-1.5">
                <Rows3 size={12}/>

                {isLoading
                    ? 'Loading records...'
                    : `${rowCount.toLocaleString()} loaded records`}
            </div>

            <div className="h-3.5 w-px shrink-0 bg-border"/>

            <div className="flex shrink-0 items-center gap-1.5">
                <Columns3 size={12}/>

                {columnCount.toLocaleString()} columns
            </div>

            {selectedRowNumber !== null && (
                <>
                    <div className="h-3.5 w-px shrink-0 bg-border"/>

                    <div className="flex shrink-0 items-center gap-1.5">
                        <MousePointer2 size={12}/>

                        Row {selectedRowNumber.toLocaleString()} selected
                    </div>
                </>
            )}

            {result?.totalRows !== undefined && (
                <>
                    <div className="h-3.5 w-px shrink-0 bg-border"/>

                    <span className="shrink-0">
                        {result.totalRows.toLocaleString()} total records
                    </span>
                </>
            )}

            {result && (
                <>
                    <span className="ml-auto shrink-0">
                        {result.hasNextPage
                            ? 'More records available'
                            : rowCount > 0
                                ? 'End of results'
                                : 'No records on this page'}
                    </span>

                    {result.warnings.length > 0 && (
                        <div
                            title={result.warnings.join('\n')}
                            className="flex shrink-0 items-center gap-1 text-warning"
                        >
                            <AlertTriangle size={12}/>

                            {result.warnings.length} warnings
                        </div>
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
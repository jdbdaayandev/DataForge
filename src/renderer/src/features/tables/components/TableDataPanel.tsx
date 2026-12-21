import { useState } from 'react'

import {
    LoaderCircle,
    AlertCircle,
    Unplug,
    Table2
} from 'lucide-react'

import type {
    ExplorerNode
} from '@/features/explorer/types/explorer.types'

import {
    requestConnection
} from '@/features/connections/services/connection-actions'

import {
    usePreferencesStore
} from '@/features/preferences/stores/preferences.store'

import {
    useTableData
} from '@/features/data-grid/hooks/useTableData'

import DataGrid
    from '@/features/data-grid/components/DataGrid'

import DataGridToolbar
    from '@/features/data-grid/components/DataGridToolbar'

import DataGridStatusBar
    from '@/features/data-grid/components/DataGridStatusBar'

interface TableDataPanelProps {
    node: ExplorerNode
}

interface RowSelection {
    requestKey: string
    index: number
}

export default function TableDataPanel({
    node
}: TableDataPanelProps): React.JSX.Element {
    const {
        result,
        isLoading,
        error,
        isConnected,
        isPending,
        pageSize,
        requestKey,
        refresh
    } = useTableData(node)

    const density = usePreferencesStore(
        state => state.preferences.dataGrid.rowDensity
    )

    const showRowNumbers = usePreferencesStore(
        state => state.preferences.dataGrid.showRowNumbers
    )

    const [selection, setSelection] =
        useState<RowSelection | null>(null)

    const selectedRow =
        result &&
        selection?.requestKey === requestKey &&
        selection.index < result.rows.length
            ? selection.index
            : null

    function handleRefresh(): void {
        setSelection(null)
        refresh()
    }

    function handleRowSelect(
        index: number
    ): void {
        setSelection({
            requestKey,
            index
        })
    }

    return (
        <section className="flex h-full min-h-0 flex-col">
            {/* Toolbar */}

            <DataGridToolbar
                isLoading={isLoading}
                isConnected={isConnected}
                isPending={isPending}
                pageSize={pageSize}
                onRefresh={handleRefresh}
            />

            {/* Main Content */}

            <div className="min-h-0 flex-1 overflow-hidden">
                {isPending ? (
                    <div className="flex h-full items-center justify-center gap-2 text-sm text-muted">
                        <LoaderCircle
                            size={18}
                            className="animate-spin text-primary"
                        />

                        Connection operation in progress...
                    </div>
                ) : !isConnected ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">
                        <Unplug
                            size={36}
                            className="text-muted"
                        />

                        <h3 className="font-semibold">
                            Database disconnected
                        </h3>

                        <p className="text-center text-xs text-muted">
                            Connect to the database to browse records.
                        </p>

                        {node.connectionId && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (node.connectionId) {
                                        void requestConnection(
                                            node.connectionId
                                        )
                                    }
                                }}
                                className="rounded bg-primary px-4 py-2 text-xs font-medium text-white hover:bg-primary-hover"
                            >
                                Connect
                            </button>
                        )}
                    </div>
                ) : isLoading ? (
                    <div className="flex h-full items-center justify-center gap-3 text-sm text-muted">
                        <LoaderCircle
                            size={20}
                            className="animate-spin text-primary"
                        />

                        Loading table records...
                    </div>
                ) : error ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 p-6">
                        <AlertCircle
                            size={32}
                            className="text-danger"
                        />

                        <h3 className="font-semibold">
                            Unable to retrieve records
                        </h3>

                        <p className="max-w-md break-words text-center text-xs text-muted">
                            {error}
                        </p>

                        <button
                            type="button"
                            onClick={handleRefresh}
                            className="rounded border border-border px-4 py-2 text-xs hover:bg-secondary"
                        >
                            Retry
                        </button>
                    </div>
                ) : result ? (
                    <DataGrid
                        key={requestKey}
                        columns={result.columns}
                        rows={result.rows}
                        density={density}
                        showRowNumbers={showRowNumbers}
                        rowOffset={
                            (result.page - 1) *
                            result.pageSize
                        }
                        selectedRow={selectedRow}
                        onRowSelect={handleRowSelect}
                    />
                ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-3 text-muted">
                        <Table2 size={32}/>

                        No table data available.
                    </div>
                )}
            </div>

            {/* Grid Status */}

            <DataGridStatusBar
                result={result}
                isLoading={isLoading}
                selectedRow={selectedRow}
            />
        </section>
    )
}
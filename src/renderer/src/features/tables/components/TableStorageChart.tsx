import {
    HardDrive
} from 'lucide-react'

import type {
    TableInfo
} from '@shared/types/database.types'

import {
    formatBytes,
    getStorageDistribution
} from '../utils/table-properties.utils'

interface TableStorageChartProps {

    table: TableInfo
}

export default function TableStorageChart({

    table

}: TableStorageChartProps): React.JSX.Element {

    const storage =
        getStorageDistribution(table)

    return (

        <section className="rounded-lg border border-border bg-surface p-4">

            <div className="mb-4 flex items-center gap-2">

                <HardDrive
                    size={16}
                    className="text-primary"
                />

                <h3 className="text-sm font-semibold">
                    Storage distribution
                </h3>

            </div>

            {!storage ? (

                <div className="py-6 text-center text-xs text-muted">

                    Storage information is unavailable
                    for this object.

                </div>

            ) : (

                <>

                    <div className="mb-4">

                        <p className="text-xs text-muted">
                            Total reported storage
                        </p>

                        <p className="mt-1 text-2xl font-semibold">

                            {formatBytes(
                                storage.totalSize
                            )}

                        </p>

                    </div>

                    {/* Distribution Bar */}

                    <div
                        role="img"
                        aria-label={
                            `Data ${storage.dataPercentage.toFixed(1)} percent, indexes ${storage.indexPercentage.toFixed(1)} percent`
                        }
                        className="flex h-4 w-full overflow-hidden rounded-md bg-secondary"
                    >

                        {storage.totalSize > 0 && (

                            <>

                                <div
                                    title={
                                        `Data: ${formatBytes(storage.dataSize)}`
                                    }
                                    style={{
                                        width:
                                            `${storage.dataPercentage}%`
                                    }}
                                    className="h-full bg-blue-600"
                                />

                                <div
                                    title={
                                        `Indexes: ${formatBytes(storage.indexSize)}`
                                    }
                                    style={{
                                        width:
                                            `${storage.indexPercentage}%`
                                    }}
                                    className="h-full bg-teal-600"
                                />

                            </>

                        )}

                    </div>

                    {/* Legend */}

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">

                        <div>

                            <div className="flex items-center gap-2 text-xs text-muted">

                                <span className="size-2.5 rounded-sm bg-blue-600"/>

                                Table data

                            </div>

                            <p className="mt-1 font-semibold">

                                {formatBytes(
                                    storage.dataSize
                                )}

                            </p>

                            <p className="text-xs text-muted">

                                {storage.dataPercentage.toFixed(1)}%

                            </p>

                        </div>

                        <div>

                            <div className="flex items-center gap-2 text-xs text-muted">

                                <span className="size-2.5 rounded-sm bg-teal-600"/>

                                Index data

                            </div>

                            <p className="mt-1 font-semibold">

                                {formatBytes(
                                    storage.indexSize
                                )}

                            </p>

                            <p className="text-xs text-muted">

                                {storage.indexPercentage.toFixed(1)}%

                            </p>

                        </div>

                    </div>

                </>

            )}

        </section>
    )
}
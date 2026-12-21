import {
    KeyRound,
    Fingerprint,
    ListTree,
    Layers
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    IndexInfo
} from '@shared/types/database.types'

import {
    getIndexLabel,
    formatIndexColumns,
    sortIndexes
} from '../utils/index.utils'

interface TableIndexesGridProps {
    indexes: IndexInfo[]
}

const headers = [
    '#',
    'Index Name',
    'Columns',
    'Category',
    'Method',
    'Unique',
    'Composite'
]

export default function TableIndexesGrid({

    indexes

}: TableIndexesGridProps): React.JSX.Element {

    const sorted = sortIndexes(indexes)

    if (sorted.length === 0) {

        return (

            <div className="flex h-full flex-col items-center justify-center gap-3 p-6">

                <ListTree
                    size={36}
                    className="text-muted"
                />

                <h3 className="font-medium">
                    No indexes found
                </h3>

                <p className="text-center text-xs text-muted">
                    This table has no visible indexes.
                </p>

            </div>
        )
    }

    return (

        <div className="h-full min-h-0 overflow-auto">

            <table className="w-full min-w-max border-separate border-spacing-0 text-left text-xs">

                <thead className="sticky top-0 z-10 bg-surface">

                    <tr>

                        {headers.map(header => (

                            <th
                                key={header}
                                className="whitespace-nowrap border-b border-r border-border px-3 py-2.5 font-semibold text-muted"
                            >
                                {header}
                            </th>

                        ))}

                    </tr>

                </thead>

                <tbody>

                    {sorted.map((index, position) => {

                        const Icon = index.primary

                            ? KeyRound

                            : index.unique

                                ? Fingerprint

                                : ListTree

                        const composite =
                            index.columns.length > 1

                        return (

                            <tr
                                key={index.name}
                                className={cn(

                                    'hover:bg-selection',

                                    position % 2 === 1 &&
                                    'bg-secondary/30'
                                )}
                            >

                                <td className="border-b border-r border-border px-3 py-2 text-muted">
                                    {position + 1}
                                </td>

                                <td className="min-w-48 border-b border-r border-border px-3 py-2">

                                    <div className="flex items-center gap-2">

                                        <Icon
                                            size={15}
                                            className={cn(

                                                'shrink-0',

                                                index.primary

                                                    ? 'text-warning'

                                                    : index.unique

                                                        ? 'text-primary'

                                                        : 'text-muted'
                                            )}
                                        />

                                        <span className="font-medium">
                                            {index.name}
                                        </span>

                                    </div>

                                </td>

                                <td
                                    title={formatIndexColumns(index)}
                                    className="max-w-96 truncate border-b border-r border-border px-3 py-2 font-mono"
                                >
                                    {formatIndexColumns(index)}
                                </td>

                                <td className="border-b border-r border-border px-3 py-2">

                                    <span
                                        className={cn(

                                            'rounded px-1.5 py-0.5 font-medium',

                                            index.primary

                                                ? 'bg-warning/10 text-warning'

                                                : index.unique

                                                    ? 'bg-primary/10 text-primary'

                                                    : 'bg-secondary text-muted'
                                        )}
                                    >
                                        {getIndexLabel(index)}
                                    </span>

                                </td>

                                <td className="border-b border-r border-border px-3 py-2 font-mono text-muted">
                                    {index.type ?? '—'}
                                </td>

                                <td className="border-b border-r border-border px-3 py-2">

                                    <span
                                        className={
                                            index.unique
                                                ? 'text-success'
                                                : 'text-muted'
                                        }
                                    >
                                        {index.unique
                                            ? 'YES'
                                            : 'NO'}
                                    </span>

                                </td>

                                <td className="border-b border-border px-3 py-2">

                                    {composite ? (

                                        <div className="flex items-center gap-1.5 text-primary">

                                            <Layers size={13}/>

                                            {index.columns.length} columns

                                        </div>

                                    ) : (

                                        <span className="text-muted">
                                            —
                                        </span>

                                    )}

                                </td>

                            </tr>
                        )
                    })}

                </tbody>

            </table>

        </div>
    )
}
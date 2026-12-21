import {
    KeyRound,
    Columns3,
    Check,
    Minus
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    ColumnInfo
} from '@shared/types/database.types'

import {
    formatDefaultValue
} from '../utils/table.utils'

interface TableStructureGridProps {

    columns: ColumnInfo[]
}

const headers = [

    '#',

    'Name',

    'Data Type',

    'Nullable',

    'Primary Key',

    'Auto Increment',

    'Default',

    'Comment'
]

export default function TableStructureGrid({

    columns

}: TableStructureGridProps): React.JSX.Element {

    const sortedColumns = [...columns].sort(

        (a, b) =>
            a.ordinalPosition -
            b.ordinalPosition
    )

    if (sortedColumns.length === 0) {

        return (

            <div className="flex h-full items-center justify-center text-sm text-muted">

                No columns found.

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

                    {sortedColumns.map((column, index) => (

                        <tr
                            key={column.name}
                            className={cn(

                                'group hover:bg-selection',

                                index % 2 === 1 &&
                                'bg-secondary/30'
                            )}
                        >

                            <td className="border-b border-r border-border px-3 py-2 text-muted">

                                {index + 1}

                            </td>

                            <td className="min-w-40 border-b border-r border-border px-3 py-2">

                                <div className="flex items-center gap-2">

                                    {column.primaryKey ? (

                                        <KeyRound
                                            size={14}
                                            className="shrink-0 text-warning"
                                        />

                                    ) : (

                                        <Columns3
                                            size={14}
                                            className="shrink-0 text-muted"
                                        />

                                    )}

                                    <span className="font-medium">

                                        {column.name}

                                    </span>

                                </div>

                            </td>

                            <td className="min-w-40 whitespace-nowrap border-b border-r border-border px-3 py-2 font-mono text-primary">

                                {column.columnType}

                            </td>

                            <td className="border-b border-r border-border px-3 py-2">

                                <span
                                    className={cn(

                                        'rounded px-1.5 py-0.5',

                                        column.nullable

                                            ? 'bg-success/10 text-success'

                                            : 'bg-secondary text-muted'
                                    )}
                                >

                                    {column.nullable
                                        ? 'YES'
                                        : 'NO'
                                    }

                                </span>

                            </td>

                            <td className="border-b border-r border-border px-3 py-2">

                                {column.primaryKey ? (

                                    <span className="rounded bg-warning/10 px-1.5 py-0.5 font-medium text-warning">

                                        PRI

                                    </span>

                                ) : (

                                    <Minus
                                        size={13}
                                        className="text-muted"
                                    />

                                )}

                            </td>

                            <td className="border-b border-r border-border px-3 py-2">

                                {column.autoIncrement ? (

                                    <Check
                                        size={15}
                                        className="text-success"
                                        aria-label="Auto increment enabled"
                                    />

                                ) : (

                                    <Minus
                                        size={13}
                                        className="text-muted"
                                    />

                                )}

                            </td>

                            <td
                                title={formatDefaultValue(
                                    column.defaultValue
                                )}
                                className={cn(

                                    'max-w-60 truncate border-b border-r border-border px-3 py-2 font-mono',

                                    column.defaultValue === null &&
                                    'italic text-muted'
                                )}
                            >

                                {formatDefaultValue(
                                    column.defaultValue
                                )}

                            </td>

                            <td
                                title={column.comment}
                                className="max-w-80 truncate border-b border-border px-3 py-2 text-muted"
                            >

                                {column.comment || '—'}

                            </td>

                        </tr>

                    ))}

                </tbody>

            </table>

        </div>
    )
}
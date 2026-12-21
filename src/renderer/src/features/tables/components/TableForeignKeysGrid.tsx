import {
    Link2,
    ArrowRight,
    Table2
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    ForeignKeyInfo
} from '@shared/types/database.types'

import {
    sortForeignKeys,
    formatReferencedTable,
    formatForeignKeyColumns,
    formatReferentialAction,
    getReferentialActionColor,
    getForeignKeyMappings
} from '../utils/foreign-key.utils'

interface TableForeignKeysGridProps {
    foreignKeys: ForeignKeyInfo[]
}

const headers = [
    '#',
    'Constraint Name',
    'Columns',
    'Referenced Table',
    'Referenced Columns',
    'On Update',
    'On Delete'
]

export default function TableForeignKeysGrid({

    foreignKeys

}: TableForeignKeysGridProps): React.JSX.Element {

    const sorted = sortForeignKeys(foreignKeys)

    if (sorted.length === 0) {

        return (

            <div className="flex h-full flex-col items-center justify-center gap-3 p-6">

                <Link2
                    size={36}
                    className="text-muted"
                />

                <h3 className="font-medium">
                    No foreign keys found
                </h3>

                <p className="max-w-sm text-center text-xs text-muted">
                    This table has no visible outgoing
                    foreign key constraints.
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

                    {sorted.map((foreignKey, position) => {

                        const referencedTable =
                            formatReferencedTable(
                                foreignKey
                            )

                        const mappings =
                            getForeignKeyMappings(
                                foreignKey
                            )

                        const mappingTitle =
                            mappings.map(mapping =>

                                `${mapping.column} → ${mapping.referencedColumn}`

                            ).join('\n')

                        return (

                            <tr
                                key={foreignKey.name}
                                title={mappingTitle}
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

                                        <Link2
                                            size={15}
                                            className="shrink-0 text-success"
                                        />

                                        <span className="font-medium">
                                            {foreignKey.name}
                                        </span>

                                    </div>

                                </td>

                                <td className="whitespace-nowrap border-b border-r border-border px-3 py-2 font-mono">

                                    {formatForeignKeyColumns(
                                        foreignKey.columns
                                    )}

                                </td>

                                <td className="whitespace-nowrap border-b border-r border-border px-3 py-2">

                                    <div className="flex items-center gap-2 text-primary">

                                        <ArrowRight size={13}/>

                                        <Table2 size={14}/>

                                        <span className="font-mono">
                                            {referencedTable}
                                        </span>

                                    </div>

                                </td>

                                <td className="whitespace-nowrap border-b border-r border-border px-3 py-2 font-mono">

                                    {formatForeignKeyColumns(
                                        foreignKey.referencedColumns
                                    )}

                                </td>

                                <td className="whitespace-nowrap border-b border-r border-border px-3 py-2">

                                    <span
                                        className={cn(

                                            'rounded px-1.5 py-0.5 font-medium',

                                            getReferentialActionColor(
                                                foreignKey.onUpdate
                                            )
                                        )}
                                    >

                                        {formatReferentialAction(
                                            foreignKey.onUpdate
                                        )}

                                    </span>

                                </td>

                                <td className="whitespace-nowrap border-b border-border px-3 py-2">

                                    <span
                                        className={cn(

                                            'rounded px-1.5 py-0.5 font-medium',

                                            getReferentialActionColor(
                                                foreignKey.onDelete
                                            )
                                        )}
                                    >

                                        {formatReferentialAction(
                                            foreignKey.onDelete
                                        )}

                                    </span>

                                </td>

                            </tr>
                        )
                    })}

                </tbody>

            </table>

        </div>
    )
}
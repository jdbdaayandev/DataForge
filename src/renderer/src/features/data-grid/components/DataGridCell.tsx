import { cn } from '@/lib/utils'

import type {
    DatabaseValue
} from '@shared/types/database.types'

import {
    formatCellValue,
    isBinaryValue
} from '../utils/data-grid.utils'

interface DataGridCellProps {
    value: DatabaseValue | undefined
}

export default function DataGridCell({
    value
}: DataGridCellProps): React.JSX.Element {
    const isNull =
        value === null ||
        value === undefined

    const isBinary =
        value !== undefined &&
        isBinaryValue(value)

    const isEmpty = value === ''

    const isNumber =
        typeof value === 'number'

    const isBoolean =
        typeof value === 'boolean'

    const displayValue =
        formatCellValue(value)

    return (
        <div
            title={
                isEmpty
                    ? 'Empty string'
                    : displayValue.slice(0, 2000)
            }
            className={cn(
                'flex h-full w-full min-w-0 items-center overflow-hidden px-2.5 font-mono text-xs',

                isNull && 'italic text-muted',

                isBinary && 'text-primary',

                isNumber && 'justify-end',

                isBoolean && 'text-primary',

                isEmpty && 'italic text-muted'
            )}
        >
            <span className="truncate">
                {isEmpty
                    ? '(empty)'
                    : displayValue}
            </span>
        </div>
    )
}
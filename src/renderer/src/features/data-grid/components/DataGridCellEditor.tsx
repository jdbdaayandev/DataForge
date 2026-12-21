import {
    useEffect,
    useRef,
    useState
} from 'react'

import {
    Check,
    X
} from 'lucide-react'

import type {
    ColumnInfo,
    DatabaseValue
} from '@shared/types/database.types'

import {
    toEditorValue,
    validateCellValue
} from '../utils/data-edit.utils'

import { cn } from '@/lib/utils'

interface DataGridCellEditorProps {
    value: DatabaseValue
    column: ColumnInfo

    onCommit: (
        value: DatabaseValue
    ) => void

    onCancel: () => void
}

export default function DataGridCellEditor({
    value,
    column,
    onCommit,
    onCancel
}: DataGridCellEditorProps): React.JSX.Element {
    const inputRef =
        useRef<HTMLInputElement>(null)

    const [input, setInput] =
        useState(
            () => toEditorValue(value)
        )

    const [isNull, setIsNull] =
        useState(value === null)

    const [error, setError] =
        useState<string | null>(null)

    useEffect(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
    }, [])

    function commit(): void {
        const validation =
            validateCellValue(
                input,
                column,
                value,
                isNull
            )

        if (
            !validation.valid ||
            validation.value === undefined
        ) {
            setError(
                validation.error ??
                'Invalid value.'
            )

            return
        }

        onCommit(validation.value)
    }

    return (
        <div
            className="relative flex h-full w-full items-center bg-background"
            onClick={event =>
                event.stopPropagation()
            }
            onDoubleClick={event =>
                event.stopPropagation()
            }
            onKeyDown={event => {
                if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()

                    onCancel()
                }

                if (
                    event.key === 'Enter' &&
                    event.target === inputRef.current
                ) {
                    event.preventDefault()
                    event.stopPropagation()

                    commit()
                }
            }}
        >
            <input
                ref={inputRef}
                type="text"
                aria-label={`Edit ${column.name}`}
                aria-invalid={Boolean(error)}
                title={error ?? column.name}
                value={isNull ? '' : input}
                placeholder={
                    isNull ? 'NULL' : undefined
                }
                onChange={event => {
                    setInput(event.target.value)
                    setIsNull(false)
                    setError(null)
                }}
                className={cn(
                    'h-full min-w-0 flex-1 border bg-background px-2 font-mono text-xs outline-none',

                    error
                        ? 'border-danger'
                        : 'border-primary',

                    isNull && 'italic text-muted'
                )}
            />

            {column.nullable && (
                <button
                    type="button"
                    title="Toggle SQL NULL"
                    aria-pressed={isNull}
                    onClick={() => {
                        setIsNull(previous => !previous)
                        setError(null)
                    }}
                    className={cn(
                        'h-full shrink-0 border-r border-border px-1 text-[9px] font-semibold',

                        isNull
                            ? 'bg-selection text-primary'
                            : 'text-muted hover:bg-secondary'
                    )}
                >
                    NULL
                </button>
            )}

            <button
                type="button"
                title="Accept change"
                aria-label="Accept change"
                onClick={commit}
                className="flex h-full shrink-0 items-center px-1 text-success hover:bg-secondary"
            >
                <Check size={13}/>
            </button>

            <button
                type="button"
                title="Cancel editing"
                aria-label="Cancel editing"
                onClick={onCancel}
                className="flex h-full shrink-0 items-center px-1 text-danger hover:bg-secondary"
            >
                <X size={13}/>
            </button>
        </div>
    )
}
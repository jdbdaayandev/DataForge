import {
    useId,
    useState
} from 'react'

import {
    AlertCircle,
    Database,
    KeyRound,
    Plus,
    X
} from 'lucide-react'

import type {
    FormEvent
} from 'react'

import type {
    DatabaseValue
} from '@shared/types/database.types'

import type {
    InsertColumnMetadata,
    InsertField,
    InsertFields,
    InsertFieldMode,
    InsertedRecord
} from '../types/record-mutation.types'

import {
    validateCellValue
} from '../utils/data-edit.utils'

import { cn } from '@/lib/utils'

interface InsertRecordDialogProps {
    tableName: string

    columns: InsertColumnMetadata[]

    onSubmit: (
        record: InsertedRecord
    ) => void

    onClose: () => void
}

const SUPPORTED_TYPES = new Set([
    'tinyint',
    'smallint',
    'mediumint',
    'int',
    'integer',
    'bigint',
    'decimal',
    'numeric',
    'float',
    'double',
    'real',
    'char',
    'varchar',
    'tinytext',
    'text',
    'mediumtext',
    'longtext'
])

function isSupported(
    metadata: InsertColumnMetadata
): boolean {
    return SUPPORTED_TYPES.has(
        metadata.column.dataType.toLowerCase()
    )
}

function isAutomatic(
    metadata: InsertColumnMetadata
): boolean {
    return (
        metadata.generated ||
        metadata.column.autoIncrement
    )
}

function canUseDefault(
    metadata: InsertColumnMetadata
): boolean {
    return (
        isAutomatic(metadata) ||
        metadata.hasDefault ||
        metadata.column.nullable
    )
}

function createInitialFields(
    columns: InsertColumnMetadata[]
): InsertFields {
    return Object.fromEntries(
        columns.map(metadata => {
            const column = metadata.column

            let mode: InsertFieldMode = 'value'

            if (canUseDefault(metadata)) {
                mode = 'default'
            }

            return [
                column.name,
                {
                    mode,
                    input: ''
                }
            ]
        })
    )
}

export default function InsertRecordDialog({
    tableName,
    columns,
    onSubmit,
    onClose
}: InsertRecordDialogProps): React.JSX.Element {
    const titleId = useId()

    const [fields, setFields] =
        useState<InsertFields>(
            () => createInitialFields(columns)
        )

    const [errors, setErrors] =
        useState<Record<string, string>>({})

    function updateField(
        columnName: string,
        changes: Partial<InsertField>
    ): void {
        setFields(previous => ({
            ...previous,

            [columnName]: {
                ...previous[columnName],
                ...changes
            }
        }))

        setErrors(previous => {
            const next = {
                ...previous
            }

            delete next[columnName]

            return next
        })
    }

    function handleSubmit(
        event: FormEvent<HTMLFormElement>
    ): void {
        event.preventDefault()

        const validationErrors:
            Record<string, string> =
                Object.create(null)

        const values:
            Record<string, DatabaseValue> =
                Object.create(null)

        const omittedColumns: string[] = []

        for (const metadata of columns) {
            const column = metadata.column

            const field =
                fields[column.name]

            if (
                isAutomatic(metadata) ||
                field?.mode === 'default'
            ) {
                if (!canUseDefault(metadata)) {
                    validationErrors[column.name] =
                        'A value is required.'

                    continue
                }

                omittedColumns.push(column.name)

                continue
            }

            if (!metadata.insertable) {
                validationErrors[column.name] =
                    'Insert permission is unavailable.'

                continue
            }

            if (field?.mode === 'null') {
                if (!column.nullable) {
                    validationErrors[column.name] =
                        'This column does not allow NULL.'

                    continue
                }

                values[column.name] = null

                continue
            }

            if (!isSupported(metadata)) {
                validationErrors[column.name] =
                    'This data type is not supported yet.'

                continue
            }

            const validation =
                validateCellValue(
                    field?.input ?? '',
                    column,
                    null,
                    false
                )

            if (
                !validation.valid ||
                validation.value === undefined
            ) {
                validationErrors[column.name] =
                    validation.error ??
                    'Invalid value.'

                continue
            }

            values[column.name] =
                validation.value
        }

        if (
            Object.keys(validationErrors).length > 0
        ) {
            setErrors(validationErrors)

            return
        }

        onSubmit({
            id: crypto.randomUUID(),
            values,
            omittedColumns
        })
    }

    return (
        <div
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 p-6"
            onKeyDown={event => {
                if (event.key === 'Escape') {
                    event.stopPropagation()
                    onClose()
                }
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-background shadow-xl"
            >
                {/* Header */}

                <div className="flex shrink-0 items-center gap-3 border-b border-border px-5 py-4">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-success/10">
                        <Plus
                            size={22}
                            className="text-success"
                        />
                    </div>

                    <div>
                        <h2
                            id={titleId}
                            className="text-sm font-semibold"
                        >
                            Insert record
                        </h2>

                        <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                            <Database size={12}/>

                            {tableName}
                        </div>
                    </div>

                    <button
                        type="button"
                        autoFocus
                        aria-label="Close insert dialog"
                        onClick={onClose}
                        className="ml-auto rounded p-2 text-muted hover:bg-secondary"
                    >
                        <X size={18}/>
                    </button>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {/* Fields */}

                    <div className="min-h-0 flex-1 overflow-y-auto">
                        {columns.map(metadata => {
                            const column =
                                metadata.column

                            const field =
                                fields[column.name]

                            const automatic =
                                isAutomatic(metadata)

                            const supported =
                                isSupported(metadata)

                            const error =
                                errors[column.name]

                            const disabled =
                                automatic ||
                                !metadata.insertable

                            return (
                                <div
                                    key={column.name}
                                    className="grid grid-cols-[minmax(130px,1fr)_minmax(200px,1.5fr)] gap-4 border-b border-border px-5 py-3"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            {column.primaryKey && (
                                                <KeyRound
                                                    size={12}
                                                    className="text-warning"
                                                />
                                            )}

                                            <span className="break-all text-xs font-semibold">
                                                {column.name}
                                            </span>
                                        </div>

                                        <p className="mt-1 break-all font-mono text-[11px] text-muted">
                                            {column.columnType}
                                        </p>

                                        <p className="mt-1 text-[10px] text-muted">
                                            {metadata.generated
                                                ? 'Generated column'
                                                : column.autoIncrement
                                                    ? 'Auto increment'
                                                    : column.nullable
                                                        ? 'Nullable'
                                                        : 'Not nullable'}
                                        </p>
                                    </div>

                                    <div className="min-w-0 space-y-2">
                                        {automatic ? (
                                            <div className="rounded border border-border bg-surface px-3 py-2 text-xs text-muted">
                                                Database generated
                                            </div>
                                        ) : (
                                            <>
                                                <select
                                                    aria-label={`${column.name} input mode`}
                                                    value={field.mode}
                                                    disabled={disabled}
                                                    onChange={event =>
                                                        updateField(
                                                            column.name,
                                                            {
                                                                mode:
                                                                    event.target.value as InsertFieldMode
                                                            }
                                                        )
                                                    }
                                                    className="h-8 w-full rounded border border-border bg-background px-2 text-xs outline-none focus:border-primary disabled:opacity-50"
                                                >
                                                    <option value="value">
                                                        Custom value
                                                    </option>

                                                    {canUseDefault(metadata) && (
                                                        <option value="default">
                                                            Database default
                                                        </option>
                                                    )}

                                                    {column.nullable && (
                                                        <option value="null">
                                                            SQL NULL
                                                        </option>
                                                    )}
                                                </select>

                                                {field.mode === 'value' && (
                                                    <textarea
                                                        rows={2}
                                                        aria-label={column.name}
                                                        aria-invalid={Boolean(error)}
                                                        value={field.input}
                                                        disabled={
                                                            disabled ||
                                                            !supported
                                                        }
                                                        placeholder={
                                                            supported
                                                                ? 'Enter value'
                                                                : 'Unsupported data type'
                                                        }
                                                        onChange={event =>
                                                            updateField(
                                                                column.name,
                                                                {
                                                                    input:
                                                                        event.target.value
                                                                }
                                                            )
                                                        }
                                                        className={cn(
                                                            'w-full resize-y rounded border bg-background px-3 py-2 font-mono text-xs outline-none disabled:opacity-50',

                                                            error
                                                                ? 'border-danger'
                                                                : 'border-border focus:border-primary'
                                                        )}
                                                    />
                                                )}

                                                {field.mode === 'default' && (
                                                    <p className="text-[11px] text-muted">
                                                        Column omitted from INSERT.
                                                    </p>
                                                )}

                                                {field.mode === 'null' && (
                                                    <p className="font-mono text-xs italic text-muted">
                                                        NULL
                                                    </p>
                                                )}

                                                {!metadata.insertable && (
                                                    <p className="text-[11px] text-warning">
                                                        Insert permission unavailable.
                                                    </p>
                                                )}
                                            </>
                                        )}

                                        {error && (
                                            <div
                                                role="alert"
                                                className="flex items-center gap-1.5 text-[11px] text-danger"
                                            >
                                                <AlertCircle size={12}/>

                                                {error}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>

                    {/* Footer */}

                    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-surface px-5 py-4">
                        <span className="text-[11px] text-muted">
                            Records are staged locally until saved.
                        </span>

                        <div className="flex shrink-0 items-center gap-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded border border-border px-4 py-2 text-xs hover:bg-secondary"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="flex items-center gap-1.5 rounded bg-primary px-4 py-2 text-xs font-medium text-white hover:bg-primary-hover"
                            >
                                <Plus size={14}/>

                                Stage record
                            </button>
                        </div>
                    </div>
                </form>
            </section>
        </div>
    )
}
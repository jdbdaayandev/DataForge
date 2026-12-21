import {
    useMemo,
    useState
} from 'react'

import type {
    ColumnInfo,
    DatabaseValue,
    TableDataResult
} from '@shared/types/database.types'

import type {
    CellChanges,
    EditingCell
} from '../types/data-edit.types'

import {
    canEditValue,
    getCellKey,
    getPrimaryKeys,
    isEditableColumn,
    valuesEqual
} from '../utils/data-edit.utils'

interface UseDataEditsOptions {
    result: TableDataResult | null
    metadata: ColumnInfo[]
    writableColumns: ReadonlySet<string>
    enabled: boolean
    requestKey: string
}

interface DraftState {
    requestKey: string
    changes: CellChanges
}

interface ActiveEdit {
    requestKey: string
    cell: EditingCell
}

export function useDataEdits({
    result,
    metadata,
    writableColumns,
    enabled,
    requestKey
}: UseDataEditsOptions) {
    const [draft, setDraft] =
        useState<DraftState>({
            requestKey,
            changes: {}
        })

    const [activeEdit, setActiveEdit] =
        useState<ActiveEdit | null>(null)

    const changes = draft.changes

    const hasChanges =
        Object.keys(changes).length > 0

    const changeCount =
        Object.keys(changes).length

    const staleDraft =
        hasChanges &&
        draft.requestKey !== requestKey

    const editingCell =
        activeEdit?.requestKey === requestKey
            ? activeEdit.cell
            : null

    const modifiedRowCount = useMemo(
        () => new Set(
            Object.values(changes).map(
                change => change.rowIndex
            )
        ).size,
        [changes]
    )

    const hasPrimaryKey = metadata.some(
        column => column.primaryKey
    )

    const metadataMap = useMemo(
        () => new Map(
            metadata.map(
                column => [column.name, column]
            )
        ),
        [metadata]
    )

    function canEditCell(
        rowIndex: number,
        columnIndex: number
    ): boolean {
        if (
            !enabled ||
            !result ||
            !hasPrimaryKey ||
            staleDraft
        ) {
            return false
        }

        const row = result.rows[rowIndex]

        const column =
            result.columns[columnIndex]

        if (!row || !column) {
            return false
        }

        const definition =
            metadataMap.get(column.name)

        if (
            !definition ||
            !isEditableColumn(
                definition,
                writableColumns
            )
        ) {
            return false
        }

        if (!canEditValue(row[columnIndex])) {
            return false
        }

        return getPrimaryKeys(
            row,
            result.columns,
            metadata
        ).length > 0
    }

    function startEdit(
        rowIndex: number,
        columnIndex: number
    ): void {
        if (
            editingCell ||
            !canEditCell(
                rowIndex,
                columnIndex
            )
        ) {
            return
        }

        setActiveEdit({
            requestKey,
            cell: {
                rowIndex,
                columnIndex
            }
        })
    }

    function cancelEdit(): void {
        setActiveEdit(null)
    }

    function commitEdit(
        value: DatabaseValue
    ): void {
        if (!editingCell || !result) {
            return
        }

        const {
            rowIndex,
            columnIndex
        } = editingCell

        if (
            !canEditCell(
                rowIndex,
                columnIndex
            )
        ) {
            return
        }

        const row = result.rows[rowIndex]

        const column =
            result.columns[columnIndex]

        const originalValue =
            row[columnIndex]

        const primaryKeys =
            getPrimaryKeys(
                row,
                result.columns,
                metadata
            )

        const key = getCellKey(
            rowIndex,
            columnIndex
        )

        setDraft(previous => {
            const next =
                previous.requestKey === requestKey
                    ? { ...previous.changes }
                    : {}

            if (
                valuesEqual(
                    originalValue,
                    value
                )
            ) {
                delete next[key]
            } else {
                next[key] = {
                    rowIndex,
                    columnIndex,
                    columnName: column.name,
                    originalValue,
                    newValue: value,
                    primaryKeys
                }
            }

            return {
                requestKey,
                changes: next
            }
        })

        setActiveEdit(null)
    }

    function discardChanges(): void {
        setDraft({
            requestKey,
            changes: {}
        })

        setActiveEdit(null)
    }

    return {
        changes,
        changeCount,
        modifiedRowCount,
        hasChanges,
        hasPrimaryKey,
        staleDraft,
        editingCell,

        canEditCell,
        startEdit,
        commitEdit,
        cancelEdit,
        discardChanges
    }
}
import {
    useState
} from 'react'

import type {
    ColumnInfo,
    TableDataResult
} from '@shared/types/database.types'

import type {
    InsertedRecord,
    RecordMutationState
} from '../types/record-mutation.types'

import {
    getPrimaryKeys
} from '../utils/data-edit.utils'

interface UseRecordMutationsOptions {
    result: TableDataResult | null
    metadata: ColumnInfo[]
    requestKey: string
    canInsert: boolean
    canDelete: boolean
}

export function useRecordMutations({
    result,
    metadata,
    requestKey,
    canInsert,
    canDelete
}: UseRecordMutationsOptions) {
    const [state, setState] =
        useState<RecordMutationState>({
            requestKey,
            inserted: [],
            deleted: []
        })

    const [insertDialogOpen, setInsertDialogOpen] =
        useState(false)

    const inserted = state.inserted
    const deleted = state.deleted

    const insertCount = inserted.length
    const deleteCount = deleted.length

    const hasChanges =
        insertCount > 0 ||
        deleteCount > 0

    const staleDraft =
        hasChanges &&
        state.requestKey !== requestKey

    function isDeleted(
        rowIndex: number
    ): boolean {
        if (staleDraft) {
            return false
        }

        return deleted.some(
            record =>
                record.rowIndex === rowIndex
        )
    }

    function openInsertDialog(): void {
        if (!canInsert || staleDraft) {
            return
        }

        setInsertDialogOpen(true)
    }

    function closeInsertDialog(): void {
        setInsertDialogOpen(false)
    }

    function insertRecord(
        record: InsertedRecord
    ): void {
        if (!canInsert || staleDraft) {
            return
        }

        setState(previous => {
            const current =
                previous.requestKey === requestKey
                    ? previous
                    : {
                        requestKey,
                        inserted: [],
                        deleted: []
                    }

            return {
                ...current,

                inserted: [
                    ...current.inserted,
                    record
                ]
            }
        })

        setInsertDialogOpen(false)
    }

    function removeInsertedRecord(
        id: string
    ): void {
        setState(previous => ({
            ...previous,

            inserted:
                previous.inserted.filter(
                    record => record.id !== id
                )
        }))
    }

    function canDeleteRow(
        rowIndex: number
    ): boolean {
        if (
            !canDelete ||
            !result ||
            staleDraft
        ) {
            return false
        }

        const row =
            result.rows[rowIndex]

        if (!row) {
            return false
        }

        const primaryKeys =
            getPrimaryKeys(
                row,
                result.columns,
                metadata
            )

        return primaryKeys.length > 0
    }

    function deleteRecord(
        rowIndex: number
    ): void {
        if (
            !result ||
            !canDeleteRow(rowIndex) ||
            isDeleted(rowIndex)
        ) {
            return
        }

        const row =
            result.rows[rowIndex]

        const primaryKeys =
            getPrimaryKeys(
                row,
                result.columns,
                metadata
            )

        const record = {
            id: crypto.randomUUID(),

            rowIndex,

            originalRow:
                structuredClone(row),

            primaryKeys:
                structuredClone(primaryKeys)
        }

        setState(previous => {
            const current =
                previous.requestKey === requestKey
                    ? previous
                    : {
                        requestKey,
                        inserted: [],
                        deleted: []
                    }

            if (
                current.deleted.some(
                    item =>
                        item.rowIndex === rowIndex
                )
            ) {
                return current
            }

            return {
                ...current,

                deleted: [
                    ...current.deleted,
                    record
                ]
            }
        })
    }

    function restoreRecord(
        rowIndex: number
    ): void {
        if (staleDraft) {
            return
        }

        setState(previous => ({
            ...previous,

            deleted:
                previous.deleted.filter(
                    record =>
                        record.rowIndex !== rowIndex
                )
        }))
    }

    function restoreRecordById(
        id: string
    ): void {
        setState(previous => ({
            ...previous,

            deleted:
                previous.deleted.filter(
                    record =>
                        record.id !== id
                )
        }))
    }

    function toggleDeleteRecord(
        rowIndex: number
    ): void {
        if (isDeleted(rowIndex)) {
            restoreRecord(rowIndex)

            return
        }

        deleteRecord(rowIndex)
    }

    function discardMutations(): void {
        setState({
            requestKey,
            inserted: [],
            deleted: []
        })

        setInsertDialogOpen(false)
    }

    return {
        inserted,
        deleted,

        insertCount,
        deleteCount,

        hasChanges,
        staleDraft,

        insertDialogOpen,

        isDeleted,
        canDeleteRow,

        openInsertDialog,
        closeInsertDialog,

        insertRecord,
        removeInsertedRecord,

        deleteRecord,
        restoreRecord,
        restoreRecordById,
        toggleDeleteRecord,

        discardMutations
    }
}
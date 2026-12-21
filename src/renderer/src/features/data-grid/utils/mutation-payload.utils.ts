import type {
    DatabaseValue
} from '@shared/types/database.types'

import type {
    MutationValue,
    MutationColumnValue,
    MutationColumnChange,
    MutationRequest,
    RecordMutation,
    InsertMutation,
    UpdateMutation,
    DeleteMutation
} from '@shared/types/mutation.types'

import type {
    CellChange,
    PrimaryKeyValue
} from '../types/data-edit.types'

import type {
    InsertedRecord,
    DeletedRecord
} from '../types/record-mutation.types'

import type {
    MutationPayloadInput,
    PendingMutationSummary
} from '../types/mutation-payload.types'

const MAX_OPERATIONS = 1000

// -----------------------------------------
// Convert database value
// -----------------------------------------

export function toMutationValue(
    value: DatabaseValue
): MutationValue {

    if (value === null) {
        return null
    }

    if (
        typeof value === 'string' ||
        typeof value === 'boolean'
    ) {
        return value
    }

    if (typeof value === 'number') {

        if (!Number.isFinite(value)) {
            throw new Error(
                'Invalid numeric mutation value.'
            )
        }

        if (
            Number.isInteger(value) &&
            !Number.isSafeInteger(value)
        ) {
            throw new Error(
                'Unsafe integer mutation value.'
            )
        }

        return value
    }

    throw new Error(
        'Binary and complex values are not supported by record mutations.'
    )
}

// -----------------------------------------
// Convert primary keys
// -----------------------------------------

function convertPrimaryKeys(
    primaryKeys: PrimaryKeyValue[]
): MutationColumnValue[] {

    if (primaryKeys.length === 0) {
        throw new Error(
            'A primary key is required to modify an existing record.'
        )
    }

    const names = new Set<string>()

    return primaryKeys.map(primaryKey => {

        const name =
            primaryKey.columnName.toLowerCase()

        if (names.has(name)) {
            throw new Error(
                'Duplicate primary key column.'
            )
        }

        names.add(name)

        const value = toMutationValue(
            primaryKey.value
        )

        if (value === null) {
            throw new Error(
                'Primary key values cannot be NULL.'
            )
        }

        return {
            columnName: primaryKey.columnName,
            value
        }
    })
}

// -----------------------------------------
// Primary key identity
// -----------------------------------------

function getPrimaryKeyIdentity(
    primaryKeys: MutationColumnValue[]
): string {

    return JSON.stringify(

        [...primaryKeys]

            .sort((a, b) =>
                a.columnName.localeCompare(
                    b.columnName
                )
            )

            .map(primaryKey => [
                primaryKey.columnName,
                primaryKey.value
            ])
    )
}

// -----------------------------------------
// Build insert mutation
// -----------------------------------------

function buildInsertMutation(
    record: InsertedRecord
): InsertMutation {

    const omitted = new Set(
        record.omittedColumns
    )

    const values: MutationColumnValue[] =
        Object.entries(record.values)

            .filter(([columnName]) =>
                !omitted.has(columnName)
            )

            .map(([columnName, value]) => ({

                columnName,

                value: toMutationValue(value)
            }))

    return {
        id: record.id,

        type: 'insert',

        values
    }
}

// -----------------------------------------
// Group cell changes by row
// -----------------------------------------

function groupCellChanges(
    changes: CellChange[]
): Map<number, CellChange[]> {

    const groups =
        new Map<number, CellChange[]>()

    for (const change of changes) {

        if (
            !Number.isSafeInteger(change.rowIndex) ||
            change.rowIndex < 0
        ) {
            throw new Error(
                'Invalid modified row index.'
            )
        }

        const existing = groups.get(
            change.rowIndex
        )

        if (existing) {

            existing.push(change)

        } else {

            groups.set(
                change.rowIndex,
                [change]
            )
        }
    }

    return groups
}

// -----------------------------------------
// Build update mutation
// -----------------------------------------

function buildUpdateMutation(
    rowIndex: number,
    changes: CellChange[]
): UpdateMutation {

    const first = changes[0]

    if (!first) {
        throw new Error(
            'An update must contain at least one change.'
        )
    }

    const primaryKeys =
        convertPrimaryKeys(
            first.primaryKeys
        )

    const identity =
        getPrimaryKeyIdentity(primaryKeys)

    const columnNames = new Set<string>()

    const columnChanges: MutationColumnChange[] =
        changes.map(change => {

            const currentIdentity =
                getPrimaryKeyIdentity(
                    convertPrimaryKeys(
                        change.primaryKeys
                    )
                )

            if (currentIdentity !== identity) {
                throw new Error(
                    'Inconsistent primary keys in modified record.'
                )
            }

            const name =
                change.columnName.toLowerCase()

            if (columnNames.has(name)) {
                throw new Error(
                    'Duplicate modified column.'
                )
            }

            columnNames.add(name)

            return {
                columnName: change.columnName,

                originalValue: toMutationValue(
                    change.originalValue
                ),

                newValue: toMutationValue(
                    change.newValue
                )
            }
        })

    return {
        id: `update:${rowIndex}`,

        type: 'update',

        primaryKeys,

        changes: columnChanges
    }
}

// -----------------------------------------
// Build delete mutation
// -----------------------------------------

function buildDeleteMutation(
    record: DeletedRecord,
    input: MutationPayloadInput
): DeleteMutation {

    const columns = input.result.columns

    if (
        record.originalRow.length !== columns.length
    ) {
        throw new Error(
            'The original record does not match the table columns.'
        )
    }

    const originalValues: MutationColumnValue[] =
        columns.map((column, index) => ({

            columnName: column.name,

            value: toMutationValue(
                record.originalRow[index]
            )
        }))

    return {
        id: record.id,

        type: 'delete',

        primaryKeys: convertPrimaryKeys(
            record.primaryKeys
        ),

        originalValues
    }
}

// -----------------------------------------
// Verify original row snapshot
// -----------------------------------------

function validatePrimaryKeySnapshot(
    primaryKeys: PrimaryKeyValue[],
    row: DatabaseValue[],
    input: MutationPayloadInput
): void {

    convertPrimaryKeys(primaryKeys)

    for (const primaryKey of primaryKeys) {

        const index =
            input.result.columns.findIndex(
                column =>
                    column.name ===
                    primaryKey.columnName
            )

        if (
            index < 0 ||
            !Object.is(
                row[index],
                primaryKey.value
            )
        ) {
            throw new Error(
                'The record primary key no longer matches its original snapshot.'
            )
        }
    }
}

function validateCellSnapshot(
    change: CellChange,
    input: MutationPayloadInput
): void {

    const row =
        input.result.rows[change.rowIndex]

    const column =
        input.result.columns[change.columnIndex]

    if (
        !row ||
        !column ||
        column.name !== change.columnName
    ) {
        throw new Error(
            'The modified cell no longer matches the table snapshot.'
        )
    }

    if (
        !Object.is(
            row[change.columnIndex],
            change.originalValue
        )
    ) {
        throw new Error(
            'The original cell value has changed.'
        )
    }

    validatePrimaryKeySnapshot(
        change.primaryKeys,
        row,
        input
    )
}

function validateDeleteSnapshot(
    record: DeletedRecord,
    input: MutationPayloadInput
): void {

    const row =
        input.result.rows[record.rowIndex]

    if (
        !row ||
        row.length !== record.originalRow.length
    ) {
        throw new Error(
            'The deleted record no longer matches the table snapshot.'
        )
    }

    for (let index = 0; index < row.length; index++) {

        if (
            !Object.is(
                toMutationValue(row[index]),
                toMutationValue(
                    record.originalRow[index]
                )
            )
        ) {
            throw new Error(
                'The original deleted record has changed.'
            )
        }
    }

    validatePrimaryKeySnapshot(
        record.primaryKeys,
        row,
        input
    )
}

// -----------------------------------------
// Validate duplicate operations
// -----------------------------------------

function validateOperations(
    operations: RecordMutation[]
): void {

    const operationIds = new Set<string>()

    const recordIdentities = new Set<string>()

    for (const operation of operations) {

        if (operationIds.has(operation.id)) {
            throw new Error(
                'Duplicate mutation operation.'
            )
        }

        operationIds.add(operation.id)

        if (operation.type === 'insert') {
            continue
        }

        const identity =
            getPrimaryKeyIdentity(
                operation.primaryKeys
            )

        if (recordIdentities.has(identity)) {
            throw new Error(
                'Multiple mutations target the same record.'
            )
        }

        recordIdentities.add(identity)
    }
}

// -----------------------------------------
// Build complete mutation request
// -----------------------------------------

export function buildMutationRequest(
    input: MutationPayloadInput
): MutationRequest {

    const changes =
        Object.values(input.changes)

    const deletedRows = new Set<number>()

    for (const record of input.deleted) {

        if (deletedRows.has(record.rowIndex)) {
            throw new Error(
                'The same record cannot be deleted twice.'
            )
        }

        validateDeleteSnapshot(
            record,
            input
        )

        deletedRows.add(record.rowIndex)
    }

    for (const change of changes) {

        if (deletedRows.has(change.rowIndex)) {
            throw new Error(
                'A record cannot be updated and deleted in the same request.'
            )
        }

        validateCellSnapshot(
            change,
            input
        )
    }

    const groupedChanges =
        groupCellChanges(changes)

    const operationCount =
        input.inserted.length +
        groupedChanges.size +
        input.deleted.length

    if (operationCount === 0) {
        throw new Error(
            'There are no pending changes to save.'
        )
    }

    if (operationCount > MAX_OPERATIONS) {
        throw new Error(
            `A maximum of ${MAX_OPERATIONS} operations can be saved at once.`
        )
    }

    const operations: RecordMutation[] = []

    // Delete existing records.

    for (const record of input.deleted) {

        operations.push(
            buildDeleteMutation(
                record,
                input
            )
        )
    }

    // Update existing records.

    for (
        const [rowIndex, rowChanges]
        of groupedChanges
    ) {

        operations.push(
            buildUpdateMutation(
                rowIndex,
                rowChanges
            )
        )
    }

    // Insert new records.

    for (const record of input.inserted) {

        operations.push(
            buildInsertMutation(record)
        )
    }

    validateOperations(operations)

    return {
        table: {
            ...input.table
        },

        operations
    }
}

// -----------------------------------------
// Build mutation summary
// -----------------------------------------

export function getMutationSummary(
    request: MutationRequest
): PendingMutationSummary {

    const summary: PendingMutationSummary = {

        inserted: 0,

        updated: 0,

        deleted: 0,

        total: request.operations.length
    }

    for (const operation of request.operations) {

        switch (operation.type) {

            case 'insert':

                summary.inserted++

                break

            case 'update':

                summary.updated++

                break

            case 'delete':

                summary.deleted++

                break
        }
    }

    return summary
}
import type {
    Connection,
    RowDataPacket
} from 'mysql2/promise'

import type {
    MutationRequest,
    MutationValue,
    RecordMutation
} from '../../../shared/types/mutation.types'

import type {
    MutationTableMetadata
} from './mutation.metadata'

import {
    qualifyMutationTable,
    quoteMutationIdentifier
} from './mutation.metadata'

import {
    MutationError
} from './mutation.error'

// =========================================
// Types
// =========================================

type ExistingRecordMutation = Exclude<
    RecordMutation,
    { type: 'insert' }
>

interface LockedRecord {

    operationId: string

    identity: string
}

export interface MutationConflictReport {

    verified: true

    lockedRecords: number
}

// =========================================
// Normalize database values
// =========================================

function normalizeValue(
    value: unknown
): MutationValue {

    if (
        value === null ||
        typeof value === 'string' ||
        typeof value === 'boolean'
    ) {

        return value
    }

    if (typeof value === 'number') {

        if (
            !Number.isFinite(value) ||
            (
                Number.isInteger(value) &&
                !Number.isSafeInteger(value)
            )
        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Unsupported numeric record value.'
            )
        }

        return value
    }

    if (typeof value === 'bigint') {

        return value.toString()
    }

    throw new MutationError(
        'UNSUPPORTED_TABLE',
        'Binary or complex record values cannot be verified.'
    )
}

// =========================================
// Collect expected record values
// =========================================

function getExpectedValues(
    operation: ExistingRecordMutation
): Map<string, MutationValue> {

    const values =
        new Map<string, MutationValue>()

    for (const key of operation.primaryKeys) {

        values.set(
            key.columnName,
            key.value
        )
    }

    const originals =
        operation.type === 'update'

            ? operation.changes.map(change => ({
                columnName: change.columnName,
                value: change.originalValue
            }))

            : operation.originalValues

    for (const original of originals) {

        if (
            values.has(original.columnName) &&
            values.get(original.columnName) !==
                original.value
        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Conflicting original record values.',
                operation.id
            )
        }

        values.set(
            original.columnName,
            original.value
        )
    }

    return values
}

// =========================================
// Create requested record identity
// =========================================

function getRequestedIdentity(

    operation: ExistingRecordMutation,

    metadata: MutationTableMetadata

): string {

    if (
        metadata.primaryKeys.length === 0 ||
        operation.primaryKeys.length !==
            metadata.primaryKeys.length
    ) {

        throw new MutationError(
            'INVALID_PRIMARY_KEY',
            'The complete primary key is required.',
            operation.id
        )
    }

    const identity =
        metadata.primaryKeys.map(columnName => {

            const key =
                operation.primaryKeys.find(
                    item =>
                        item.columnName === columnName
                )

            if (!key || key.value === null) {

                throw new MutationError(
                    'INVALID_PRIMARY_KEY',
                    `Missing primary key: ${columnName}`,
                    operation.id
                )
            }

            return [
                columnName,
                key.value
            ]
        })

    return JSON.stringify(identity)
}

// =========================================
// Sort existing record mutations
// =========================================

function sortOperations(

    operations: ExistingRecordMutation[],

    metadata: MutationTableMetadata

): ExistingRecordMutation[] {

    return operations

        .map(operation => ({

            operation,

            identity: getRequestedIdentity(
                operation,
                metadata
            )
        }))

        .sort((first, second) => {

            if (first.identity < second.identity) {
                return -1
            }

            if (first.identity > second.identity) {
                return 1
            }

            return 0
        })

        .map(item => item.operation)
}

// =========================================
// Lock and verify an existing record
// =========================================

async function lockRecord(

    connection: Connection,

    request: MutationRequest,

    metadata: MutationTableMetadata,

    operation: ExistingRecordMutation

): Promise<LockedRecord> {

    const expectedValues =
        getExpectedValues(operation)

    const columns =
        [...expectedValues.keys()]

    const qualifiedTable =
        qualifyMutationTable(request.table)

    const selectColumns =
        columns.map((name, index) =>

            `${quoteMutationIdentifier(name)} AS value_${index}`
        )

    const conditions =
        operation.primaryKeys.map(key =>

            `${quoteMutationIdentifier(key.columnName)} <=> ?`
        )

    const parameters =
        operation.primaryKeys.map(
            key => key.value
        )

    const [rows] =
        await connection.execute<RowDataPacket[]>(

            `
                SELECT
                    ${selectColumns.join(', ')}

                FROM
                    ${qualifiedTable}

                WHERE
                    ${conditions.join(' AND ')}

                LIMIT 2

                FOR UPDATE
            `,

            parameters
        )

    if (rows.length !== 1) {

        throw new MutationError(
            'RECORD_CONFLICT',
            'The original record no longer exists or cannot be uniquely identified.',
            operation.id
        )
    }

    const actualValues =
        new Map<string, MutationValue>()

    const row = rows[0]

    for (
        let index = 0;
        index < columns.length;
        index++
    ) {

        const columnName =
            columns[index]

        const actual =
            normalizeValue(
                row[`value_${index}`]
            )

        const expected =
            expectedValues.get(columnName)

        if (actual !== expected) {

            throw new MutationError(
                'RECORD_CONFLICT',
                `The original value of "${columnName}" has changed.`,
                operation.id
            )
        }

        actualValues.set(
            columnName,
            actual
        )
    }

    // Use the primary key returned by the
    // database rather than the submitted key.

    const identity =
        metadata.primaryKeys.map(columnName => {

            const value =
                actualValues.get(columnName)

            if (
                value === undefined ||
                value === null
            ) {

                throw new MutationError(
                    'INVALID_PRIMARY_KEY',
                    'The database returned an invalid primary key.',
                    operation.id
                )
            }

            return [
                columnName,
                value
            ]
        })

    return {

        operationId:
            operation.id,

        identity:
            JSON.stringify(identity)
    }
}

// =========================================
// Validate and lock mutation batch
// =========================================

export async function lockMutationRecords(

    connection: Connection,

    request: MutationRequest,

    metadata: MutationTableMetadata

): Promise<MutationConflictReport> {

    const existingOperations =
        request.operations.filter(

            (
                operation
            ): operation is ExistingRecordMutation =>

                operation.type !== 'insert'
        )

    const sortedOperations =
        sortOperations(
            existingOperations,
            metadata
        )

    const lockedRecords =
        new Map<string, string>()

    for (const operation of sortedOperations) {

        const record =
            await lockRecord(

                connection,

                request,

                metadata,

                operation
            )

        if (
            lockedRecords.has(record.identity)
        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Multiple operations target the same database record.',
                operation.id
            )
        }

        lockedRecords.set(

            record.identity,

            record.operationId
        )
    }

    return {

        verified: true,

        lockedRecords:
            lockedRecords.size
    }
}
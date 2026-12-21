import type {
    Connection,
    RowDataPacket,
    ResultSetHeader
} from 'mysql2/promise'

import type {
    MutationRequest,
    MutationResult,
    MutationValue,
    MutationSummary,
    MutationColumnValue,
    MutationOperationResult,
    RecordMutation
} from '../../../shared/types/mutation.types'

import {
    validateMutationRequest
} from './mutation.validator'

import {
    buildMutationStatement
} from './mutation.builder'

import {
    loadMutationMetadata,
    validateMutationMetadata,
    qualifyMutationTable,
    quoteMutationIdentifier
} from './mutation.metadata'

import type {
    MutationTableMetadata
} from './mutation.metadata'

import {
    validateMutationSafety
} from './mutation-safety'

import {
    MutationError,
    normalizeMutationError
} from './mutation.error'

// =========================================
// Constants
// =========================================

const MAX_BATCH_BYTES = 16 * 1024 * 1024

const MAX_BATCH_OPERATIONS = 1000

const LOCK_WAIT_TIMEOUT = 15

// =========================================
// Types
// =========================================

interface SqlModeRow extends RowDataPacket {
    sqlMode: string
}

// =========================================
// Mutation summary
// =========================================

function createSummary(
    operations: RecordMutation[]
): MutationSummary {

    const summary: MutationSummary = {

        inserted: 0,

        updated: 0,

        deleted: 0,

        total: operations.length
    }

    for (const operation of operations) {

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

// =========================================
// Validate batch size
// =========================================

function validateBatchSize(
    request: MutationRequest
): void {

    if (
        request.operations.length === 0 ||
        request.operations.length > MAX_BATCH_OPERATIONS
    ) {

        throw new MutationError(

            'INVALID_MUTATION',

            `A mutation batch must contain between 1 and ${MAX_BATCH_OPERATIONS} operations.`
        )
    }

    const serialized =
        JSON.stringify(request)

    const size = Buffer.byteLength(
        serialized,
        'utf8'
    )

    if (size > MAX_BATCH_BYTES) {

        throw new MutationError(

            'INVALID_MUTATION',

            'The mutation batch exceeds the maximum supported size of 16 MB.'
        )
    }
}

// =========================================
// Normalize original database values
// =========================================

function normalizeOriginalValue(
    value: unknown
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

        if (
            !Number.isFinite(value) ||
            (
                Number.isInteger(value) &&
                !Number.isSafeInteger(value)
            )
        ) {

            throw new MutationError(

                'INVALID_MUTATION',

                'The database returned an unsupported numeric value.'
            )
        }

        return value
    }

    if (typeof value === 'bigint') {

        return value.toString()
    }

    throw new MutationError(

        'UNSUPPORTED_TABLE',

        'Binary or complex record values cannot currently be verified.'
    )
}

// =========================================
// Compare original values
// =========================================

function valuesMatch(

    actual: unknown,

    expected: MutationValue

): boolean {

    const normalized =
        normalizeOriginalValue(actual)

    return normalized === expected
}

// =========================================
// Collect original record values
// =========================================

function getOriginalValues(
    operation: RecordMutation
): MutationColumnValue[] {

    switch (operation.type) {

        case 'insert':

            return []

        case 'update':

            return operation.changes.map(
                change => ({

                    columnName:
                        change.columnName,

                    value:
                        change.originalValue
                })
            )

        case 'delete':

            return operation.originalValues
    }
}

// =========================================
// Configure transaction session
// =========================================

async function enableStrictMode(
    connection: Connection
): Promise<void> {

    const [rows] =
        await connection.query<SqlModeRow[]>(

            `
                SELECT
                    @@SESSION.sql_mode AS sqlMode
            `
        )

    if (
        rows.length !== 1 ||
        typeof rows[0].sqlMode !== 'string'
    ) {

        throw new MutationError(

            'TRANSACTION_FAILED',

            'Unable to verify the current SQL mode.'
        )
    }

    const modes = new Set(

        rows[0].sqlMode

            .split(',')

            .map(mode =>
                mode.trim().toUpperCase()
            )

            .filter(Boolean)
    )

    modes.add('STRICT_ALL_TABLES')

    const sqlMode =
        [...modes].join(',')

    await connection.execute(

        'SET SESSION sql_mode = ?',

        [sqlMode]
    )

    // Foreign key constraints must remain enabled.

    await connection.query(

        'SET SESSION foreign_key_checks = 1'
    )

    // Unique constraints must remain enabled.

    await connection.query(

        'SET SESSION unique_checks = 1'
    )

    // Limit row lock waiting time.

    await connection.query(

        `SET SESSION innodb_lock_wait_timeout = ${LOCK_WAIT_TIMEOUT}`
    )

    // Limit metadata lock waiting time.

    await connection.query(

        `SET SESSION lock_wait_timeout = ${LOCK_WAIT_TIMEOUT}`
    )
}

// =========================================
// Validate duplicate record operations
// =========================================

function validateDuplicateRecords(

    metadata: MutationTableMetadata,

    operations: RecordMutation[]

): void {

    const records = new Set<string>()

    for (const operation of operations) {

        // Inserts do not necessarily have a
        // primary key before execution.

        if (operation.type === 'insert') {

            continue
        }

        const identity = metadata.primaryKeys.map(
            columnName => {

                const key =
                    operation.primaryKeys.find(
                        item =>
                            item.columnName === columnName
                    )

                if (!key || key.value === null) {

                    throw new MutationError(

                        'INVALID_PRIMARY_KEY',

                        'The complete primary key is required.',

                        operation.id
                    )
                }

                return [

                    columnName,

                    String(key.value)
                ]
            }
        )

        const recordKey =
            JSON.stringify(identity)

        if (records.has(recordKey)) {

            throw new MutationError(

                'INVALID_MUTATION',

                'Multiple mutations target the same record.',

                operation.id
            )
        }

        records.add(recordKey)
    }
}

// =========================================
// Lock and verify original record
// =========================================

async function lockAndValidateRecord(

    connection: Connection,

    request: MutationRequest,

    operation: RecordMutation

): Promise<void> {

    if (operation.type === 'insert') {

        return
    }

    const qualifiedTable =
        qualifyMutationTable(request.table)

    const originalValues =
        getOriginalValues(operation)

    const expectedValues =
        new Map<string, MutationValue>()

    // Include all primary key values.

    for (const key of operation.primaryKeys) {

        expectedValues.set(

            key.columnName,

            key.value
        )
    }

    // Include original column values.

    for (const original of originalValues) {

        if (
            expectedValues.has(original.columnName) &&
            expectedValues.get(original.columnName) !==
                original.value
        ) {

            throw new MutationError(

                'INVALID_MUTATION',

                'Conflicting original record values.',

                operation.id
            )
        }

        expectedValues.set(

            original.columnName,

            original.value
        )
    }

    const columns =
        [...expectedValues.keys()]

    if (columns.length === 0) {

        throw new MutationError(

            'INVALID_MUTATION',

            'No original record values are available.',

            operation.id
        )
    }

    const selectColumns = columns.map(

        (columnName, index) =>

            `${quoteMutationIdentifier(columnName)} AS value_${index}`
    )

    const conditions =
        operation.primaryKeys.map(

            key =>

                `${quoteMutationIdentifier(key.columnName)} <=> ?`
        )

    if (conditions.length === 0) {

        throw new MutationError(

            'INVALID_PRIMARY_KEY',

            'Record locking requires a primary key.',

            operation.id
        )
    }

    const parameters =
        operation.primaryKeys.map(
            key => key.value
        )

    const sql = `

        SELECT

            ${selectColumns.join(', ')}

        FROM

            ${qualifiedTable}

        WHERE

            ${conditions.join(' AND ')}

        LIMIT 2

        FOR UPDATE
    `

    const [rows] =
        await connection.execute<RowDataPacket[]>(

            sql,

            parameters
        )

    // The original record must still exist
    // and identify exactly one database row.

    if (rows.length !== 1) {

        throw new MutationError(

            'RECORD_CONFLICT',

            'The original record no longer exists or could not be uniquely identified.',

            operation.id
        )
    }

    const row = rows[0]

    for (
        let index = 0;
        index < columns.length;
        index++
    ) {

        const columnName =
            columns[index]

        const expected =
            expectedValues.get(columnName)

        const actual =
            row[`value_${index}`]

        if (
            expected === undefined ||
            !valuesMatch(actual, expected)
        ) {

            throw new MutationError(

                'RECORD_CONFLICT',

                `The original value of "${columnName}" has changed. Refresh the table before saving.`,

                operation.id
            )
        }
    }
}

// =========================================
// Execute one mutation
// =========================================

async function executeOperation(

    connection: Connection,

    request: MutationRequest,

    operation: RecordMutation

): Promise<MutationOperationResult> {

    try {

        // Lock the target record and compare
        // its current values with the snapshot.

        await lockAndValidateRecord(

            connection,

            request,

            operation
        )

        // Build a parameterized SQL statement.

        const statement =
            buildMutationStatement(

                request.table,

                operation
            )

        const [result] =
            await connection.execute<ResultSetHeader>(

                statement.sql,

                statement.parameters
            )

        // ---------------------------------
        // Validate affected rows
        // ---------------------------------

        if (
            !Number.isSafeInteger(result.affectedRows) ||
            result.affectedRows < 0
        ) {

            throw new MutationError(

                'TRANSACTION_FAILED',

                'The database returned an invalid affected row count.',

                operation.id
            )
        }

        switch (operation.type) {

            case 'insert':

            case 'delete':

                if (result.affectedRows !== 1) {

                    throw new MutationError(

                        'RECORD_CONFLICT',

                        'The operation did not affect exactly one record.',

                        operation.id
                    )
                }

                break

            case 'update':

                if (result.affectedRows > 1) {

                    throw new MutationError(

                        'TRANSACTION_FAILED',

                        'The update affected more than one record.',

                        operation.id
                    )
                }

                // Zero affected rows may represent
                // an update that changes no stored value.

                break
        }

        // ---------------------------------
        // Reject database warnings
        // ---------------------------------

        if (result.warningStatus > 0) {

            throw new MutationError(

                'TRANSACTION_FAILED',

                'The database returned warnings. The transaction will be rolled back.',

                operation.id
            )
        }

        // ---------------------------------
        // Construct operation result
        // ---------------------------------

        const operationResult:
            MutationOperationResult = {

                id: operation.id,

                type: operation.type,

                affectedRows:
                    result.affectedRows
            }

        // Only expose insert IDs that can be
        // represented without numeric precision loss.

        if (
            operation.type === 'insert' &&
            Number.isSafeInteger(result.insertId) &&
            result.insertId > 0
        ) {

            operationResult.insertId =
                String(result.insertId)
        }

        return operationResult

    } catch (error) {

        throw normalizeMutationError(

            error,

            operation.id
        )
    }
}

// =========================================
// Execute mutation transaction
// =========================================

export async function executeMutationTransaction(

    connection: Connection,

    input: MutationRequest

): Promise<MutationResult> {

    const startedAt =
        Date.now()

    let transactionStarted = false

    let commitAttempted = false

    let committed = false

    try {

        // ---------------------------------
        // 1. Validate mutation request
        // ---------------------------------

        const request =
            validateMutationRequest(input)

        validateBatchSize(request)

        // ---------------------------------
        // 2. Configure dedicated connection
        // ---------------------------------

        await enableStrictMode(connection)

        // ---------------------------------
        // 3. Begin transaction
        // ---------------------------------

        await connection.beginTransaction()

        transactionStarted = true

        // ---------------------------------
        // 4. Load and verify table metadata
        // ---------------------------------

        const metadata =
            await loadMutationMetadata(

                connection,

                request.table
            )

        // ---------------------------------
        // 5. Validate mutation operations
        // ---------------------------------

        for (const operation of request.operations) {

            validateMutationMetadata(

                metadata,

                operation
            )
        }

        // ---------------------------------
        // 6. Reject duplicate record targets
        // ---------------------------------

        validateDuplicateRecords(

            metadata,

            request.operations
        )

        // ---------------------------------
        // 7. Trigger and foreign key safety
        // ---------------------------------

        await validateMutationSafety(

            connection,

            request
        )

        // ---------------------------------
        // 8. Execute mutation operations
        // ---------------------------------

        const results:
            MutationOperationResult[] = []

        for (const operation of request.operations) {

            const result =
                await executeOperation(

                    connection,

                    request,

                    operation
                )

            results.push(result)
        }

        // ---------------------------------
        // 9. Prepare successful result
        // ---------------------------------

        const summary =
            createSummary(request.operations)

        // ---------------------------------
        // 10. Commit transaction
        // ---------------------------------

        commitAttempted = true

        await connection.commit()

        committed = true

        transactionStarted = false

        // ---------------------------------
        // 11. Return transaction result
        // ---------------------------------

        return {

            committed: true,

            operations: results,

            summary,

            duration:
                Date.now() - startedAt
        }

    } catch (error) {

        // ---------------------------------
        // Unknown commit outcome
        // ---------------------------------

        if (
            commitAttempted &&
            !committed
        ) {

            throw new MutationError(

                'COMMIT_UNKNOWN',

                'The database commit outcome could not be confirmed. Verify the affected records before attempting another save.'
            )
        }

        // ---------------------------------
        // Rollback uncommitted transaction
        // ---------------------------------

        if (
            transactionStarted &&
            !committed
        ) {

            try {

                await connection.rollback()

                transactionStarted = false

            } catch {

                throw new MutationError(

                    'ROLLBACK_FAILED',

                    'The transaction rollback could not be confirmed. Verify the database before attempting another save.'
                )
            }
        }

        throw normalizeMutationError(error)

    } finally {

        // The executor owns this dedicated
        // connection. Never reuse it after
        // transaction completion or failure.

        try {

            connection.destroy()

        } catch {

            // Cleanup errors must not override
            // a confirmed transaction outcome.
        }
    }
}
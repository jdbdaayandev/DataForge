import type {
    Connection,
    RowDataPacket,
    ResultSetHeader
} from 'mysql2/promise'

import type {
    MutationRequest,
    MutationResult,
    MutationSummary,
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
    validateMutationMetadata
} from './mutation.metadata'

import {
    validateMutationSafety
} from './mutation-safety'

import {
    lockMutationRecords
} from './mutation.conflict'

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
// Create mutation summary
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

    const size =
        Buffer.byteLength(serialized, 'utf8')

    if (size > MAX_BATCH_BYTES) {

        throw new MutationError(
            'INVALID_MUTATION',
            'The mutation batch exceeds the maximum supported size of 16 MB.'
        )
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

    // Enforce foreign key constraints.

    await connection.query(
        'SET SESSION foreign_key_checks = 1'
    )

    // Enforce unique constraints.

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
// Validate mutation result
// =========================================

function validateOperationResult(

    result: ResultSetHeader,

    operation: RecordMutation

): void {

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

    // Every grid mutation must target
    // exactly one database record.

    if (result.affectedRows > 1) {

        throw new MutationError(
            'TRANSACTION_FAILED',
            'The operation affected more than one record.',
            operation.id
        )
    }

    // Reject zero affected rows rather than
    // silently accepting an unverified write.

    if (result.affectedRows === 0) {

        throw new MutationError(
            'RECORD_CONFLICT',
            'The operation did not affect a record. Refresh the table before saving.',
            operation.id
        )
    }

    // Reject database warnings to prevent
    // silent truncation or coercion.

    if (
        !Number.isSafeInteger(result.warningStatus) ||
        result.warningStatus !== 0
    ) {

        throw new MutationError(
            'TRANSACTION_FAILED',
            'The database returned warnings or an invalid warning count.',
            operation.id
        )
    }
}

// =========================================
// Execute individual mutation
// =========================================

async function executeOperation(

    connection: Connection,

    request: MutationRequest,

    operation: RecordMutation

): Promise<MutationOperationResult> {

    try {

        // Existing records have already been
        // locked and verified during preflight.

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

        validateOperationResult(
            result,
            operation
        )

        const operationResult:
            MutationOperationResult = {

                id: operation.id,

                type: operation.type,

                affectedRows:
                    result.affectedRows
            }

        // Return insert IDs only when their
        // numeric precision can be preserved.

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

    const startedAt = Date.now()

    let transactionStarted = false

    let commitAttempted = false

    let committed = false

    try {

        // ---------------------------------
        // 1. Validate incoming request
        // ---------------------------------

        const request =
            validateMutationRequest(input)

        validateBatchSize(request)

        // ---------------------------------
        // 2. Configure dedicated connection
        // ---------------------------------

        await enableStrictMode(connection)

        // ---------------------------------
        // 3. Begin database transaction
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
        // 5. Validate all mutation operations
        // ---------------------------------

        for (const operation of request.operations) {

            try {

                validateMutationMetadata(
                    metadata,
                    operation
                )

            } catch (error) {

                throw normalizeMutationError(
                    error,
                    operation.id
                )
            }
        }

        // ---------------------------------
        // 6. Verify mutation safety
        // ---------------------------------

        await validateMutationSafety(
            connection,
            request
        )

        // ---------------------------------
        // 7. Lock and verify existing records
        // ---------------------------------

        const conflictReport =
            await lockMutationRecords(
                connection,
                request,
                metadata
            )

        const expectedLockedRecords =
            request.operations.filter(
                operation =>
                    operation.type !== 'insert'
            ).length

        if (
            conflictReport.verified !== true ||
            conflictReport.lockedRecords !==
                expectedLockedRecords
        ) {

            throw new MutationError(
                'RECORD_CONFLICT',
                'Not all existing records could be verified and locked.'
            )
        }

        // ---------------------------------
        // 8. Execute all mutations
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
        // 9. Verify completed operations
        // ---------------------------------

        if (
            results.length !==
                request.operations.length
        ) {

            throw new MutationError(
                'TRANSACTION_FAILED',
                'Not all mutation operations were completed.'
            )
        }

        const summary =
            createSummary(request.operations)

        // ---------------------------------
        // 10. Commit database transaction
        // ---------------------------------

        commitAttempted = true

        await connection.commit()

        committed = true

        transactionStarted = false

        // ---------------------------------
        // 11. Return confirmed result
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
        // connection. Never reuse it.

        try {

            connection.destroy()

        } catch {

            // Cleanup errors must not override
            // the confirmed transaction outcome.
        }
    }
}
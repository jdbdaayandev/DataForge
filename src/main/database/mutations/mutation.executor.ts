import type {
    Connection,
    RowDataPacket,
    ResultSetHeader
} from 'mysql2/promise'

import type {
    MutationColumnValue,
    MutationOperationResult,
    MutationRequest,
    MutationResult,
    MutationSummary,
    MutationValue,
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

import {
    MutationError,
    normalizeMutationError
} from './mutation.error'

interface SessionModeRow extends RowDataPacket {
    sqlMode: string
}

function createSummary(
    operations: MutationOperationResult[]
): MutationSummary {
    return {
        inserted: operations.filter(
            item => item.type === 'insert'
        ).length,

        updated: operations.filter(
            item => item.type === 'update'
        ).length,

        deleted: operations.filter(
            item => item.type === 'delete'
        ).length,

        total: operations.length
    }
}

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
        if (!Number.isFinite(value)) {
            throw new MutationError(
                'INVALID_MUTATION',
                'Unsupported numeric database value.'
            )
        }

        return value
    }

    if (typeof value === 'bigint') {
        return value.toString()
    }

    throw new MutationError(
        'INVALID_MUTATION',
        'Binary and complex original values are not supported.'
    )
}

function valuesMatch(
    actual: unknown,
    expected: MutationValue
): boolean {
    return (
        normalizeOriginalValue(actual) ===
        expected
    )
}

function getOriginalValues(
    operation: RecordMutation
): MutationColumnValue[] {
    if (operation.type === 'insert') {
        return []
    }

    if (operation.type === 'delete') {
        return operation.originalValues
    }

    return operation.changes.map(change => ({
        columnName: change.columnName,

        value: change.originalValue
    }))
}

async function enableStrictMode(
    connection: Connection
): Promise<void> {
    const [rows] =
        await connection.query<SessionModeRow[]>(
            'SELECT @@SESSION.sql_mode AS sqlMode'
        )

    const modes = new Set(
        (rows[0]?.sqlMode ?? '')
            .split(',')
            .map(mode => mode.trim())
            .filter(Boolean)
    )

    modes.add('STRICT_ALL_TABLES')

    await connection.query(
        'SET SESSION sql_mode = ?',
        [Array.from(modes).join(',')]
    )

    await connection.query(
        'SET SESSION foreign_key_checks = 1'
    )

    await connection.query(
        'SET SESSION unique_checks = 1'
    )

    await connection.query(
        'SET SESSION innodb_lock_wait_timeout = 15'
    )

    await connection.query(
        'SET SESSION lock_wait_timeout = 15'
    )
}

async function lockAndValidateRecord(
    connection: Connection,
    request: MutationRequest,
    operation: RecordMutation
): Promise<void> {
    if (operation.type === 'insert') {
        return
    }

    const tableName =
        qualifyMutationTable(request.table)

    const originalValues =
        getOriginalValues(operation)

    const expectedValues = new Map<
        string,
        MutationValue
    >()

    for (const key of operation.primaryKeys) {
        expectedValues.set(
            key.columnName,
            key.value
        )
    }

    for (const item of originalValues) {
        expectedValues.set(
            item.columnName,
            item.value
        )
    }

    const entries =
        Array.from(expectedValues.entries())

    const selectedColumns = entries.map(
        ([name], index) =>
            `${quoteMutationIdentifier(name)} AS ${quoteMutationIdentifier(`value_${index}`)}`
    )

    const conditions =
        operation.primaryKeys.map(
            key =>
                `${quoteMutationIdentifier(key.columnName)} <=> ?`
        )

    const sql = [
        `SELECT ${selectedColumns.join(', ')}`,
        `FROM ${tableName}`,
        `WHERE ${conditions.join(' AND ')}`,
        'LIMIT 2',
        'FOR UPDATE'
    ].join(' ')

    const parameters =
        operation.primaryKeys.map(
            key => key.value
        )

    const [rows] =
        await connection.execute<RowDataPacket[]>(
            sql,
            parameters
        )

    if (rows.length !== 1) {
        throw new MutationError(
            'RECORD_CONFLICT',
            'The original record no longer exists or is not uniquely identifiable.',
            operation.id
        )
    }

    const row = rows[0]

    for (
        let index = 0;
        index < entries.length;
        index++
    ) {
        const [columnName, expectedValue] =
            entries[index]

        const actualValue =
            row[`value_${index}`]

        if (
            !valuesMatch(
                actualValue,
                expectedValue
            )
        ) {
            throw new MutationError(
                'RECORD_CONFLICT',
                `The original value of ${columnName} has changed.`,
                operation.id
            )
        }
    }
}

async function executeOperation(
    connection: Connection,
    request: MutationRequest,
    operation: RecordMutation
): Promise<MutationOperationResult> {
    await lockAndValidateRecord(
        connection,
        request,
        operation
    )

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

    if (
        operation.type === 'update'
    ) {
        // Zero affected rows can represent a valid
        // no-op update, depending on client flags.
        if (
            result.affectedRows !== 0 &&
            result.affectedRows !== 1
        ) {
            throw new MutationError(
                'TRANSACTION_FAILED',
                'Unexpected number of updated records.',
                operation.id
            )
        }
    } else if (result.affectedRows !== 1) {
        throw new MutationError(
            'RECORD_CONFLICT',
            'The operation did not affect exactly one record.',
            operation.id
        )
    }

    // Conservatively reject statements that generated
    // server warnings, including silent coercion.
    if (result.warningStatus > 0) {
        throw new MutationError(
            'INVALID_MUTATION',
            'The database generated a warning while applying the record.',
            operation.id
        )
    }

    const insertId =
        operation.type === 'insert' &&
        result.insertId &&
        Number.isSafeInteger(result.insertId)
            ? String(result.insertId)
            : undefined

    return {
        id: operation.id,

        type: operation.type,

        affectedRows: result.affectedRows,

        insertId
    }
}

function validateBatchSize(
    request: MutationRequest
): void {
    const maximumBytes =
        16 * 1024 * 1024

    const bytes = Buffer.byteLength(
        JSON.stringify(request),
        'utf8'
    )

    if (bytes > maximumBytes) {
        throw new MutationError(
            'INVALID_MUTATION',
            'The mutation batch exceeds 16 MB.'
        )
    }
}

function validateDuplicateRecords(
    request: MutationRequest,
    primaryKeyOrder: string[]
): void {
    const seen = new Set<string>()

    for (const operation of request.operations) {
        if (operation.type === 'insert') {
            continue
        }

        const identity = JSON.stringify(
            primaryKeyOrder.map(name => {
                const key =
                    operation.primaryKeys.find(
                        item =>
                            item.columnName === name
                    )

                return String(key?.value)
            })
        )

        if (seen.has(identity)) {
            throw new MutationError(
                'INVALID_MUTATION',
                'Multiple operations target the same record.',
                operation.id
            )
        }

        seen.add(identity)
    }
}

/**
 * Executes a mutation batch using an exclusive,
 * newly created MySQL connection.
 *
 * This function owns and destroys the connection.
 * Never pass the application's shared SQL connection.
 */
export async function executeMutationTransaction(
    connection: Connection,
    input: unknown
): Promise<MutationResult> {
    const startedAt = performance.now()

    let transactionStarted = false

    let commitAttempted = false

    let committed = false

    let operationId: string | undefined

    try {
        const request =
            validateMutationRequest(input)

        validateBatchSize(request)

        await enableStrictMode(connection)

        await connection.beginTransaction()

        transactionStarted = true

        const metadata =
            await loadMutationMetadata(
                connection,
                request.table
            )

        // Validate every operation before the
        // first INSERT, UPDATE or DELETE.
        for (const operation of request.operations) {
            operationId = operation.id

            validateMutationMetadata(
                metadata,
                operation
            )
        }

        validateDuplicateRecords(
            request,
            metadata.primaryKeys
        )

        const results:
            MutationOperationResult[] = []

        for (const operation of request.operations) {
            operationId = operation.id

            const result =
                await executeOperation(
                    connection,
                    request,
                    operation
                )

            results.push(result)
        }

        operationId = undefined

        commitAttempted = true

        await connection.commit()

        committed = true

        return {
            committed: true,

            operations: results,

            summary: createSummary(results),

            duration: Math.round(
                performance.now() - startedAt
            )
        }
    } catch (error) {
        // The server may have committed successfully
        // even if the client lost the response.
        if (commitAttempted && !committed) {
            throw new MutationError(
                'COMMIT_UNKNOWN',
                'The commit outcome is uncertain. Refresh and verify the database before retrying.'
            )
        }

        if (transactionStarted && !committed) {
            try {
                await connection.rollback()
            } catch {
                throw new MutationError(
                    'ROLLBACK_FAILED',
                    'Rollback could not be confirmed. Verify the database state before retrying.',
                    operationId
                )
            }
        }

        throw normalizeMutationError(
            error,
            operationId
        )
    } finally {
        // Never reuse a mutation connection.
        connection.destroy()
    }
}
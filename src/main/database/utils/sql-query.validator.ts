import {
    DatabaseError
} from '../errors/database.error'

const MAX_SQL_LENGTH = 1048576

const MIN_TIMEOUT = 1

const MAX_TIMEOUT = 3600

export function validateSQL(
    sql: unknown
): asserts sql is string {

    if (
        typeof sql !== 'string' ||
        !sql.trim()
    ) {

        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'SQL statement is required.'
        )
    }

    if (sql.length > MAX_SQL_LENGTH) {

        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'SQL statement exceeds the maximum length.'
        )
    }

    if (sql.includes('\0')) {

        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'SQL statement contains invalid characters.'
        )
    }
}

export function validateQueryTimeout(
    timeout: unknown
): asserts timeout is number {

    if (
        typeof timeout !== 'number' ||
        !Number.isInteger(timeout) ||
        timeout < MIN_TIMEOUT ||
        timeout > MAX_TIMEOUT
    ) {

        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'Query timeout must be between 1 and 3600 seconds.'
        )
    }
}
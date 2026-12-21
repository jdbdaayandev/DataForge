import type {
    DatabaseErrorInfo
} from '../../../shared/types/database.types'

export type DatabaseErrorCode =
    | 'CONNECTION_FAILED'
    | 'CONNECTION_TIMEOUT'
    | 'CONNECTION_NOT_FOUND'
    | 'NOT_CONNECTED'
    | 'AUTHENTICATION_FAILED'
    | 'ACCESS_DENIED'
    | 'DATABASE_NOT_FOUND'
    | 'TABLE_NOT_FOUND'
    | 'QUERY_FAILED'
    | 'QUERY_TIMEOUT'
    | 'INVALID_CONFIGURATION'
    | 'UNSUPPORTED_ENGINE'
    | 'UNSUPPORTED_OPERATION'
    | 'UNKNOWN_ERROR'

export class DatabaseError extends Error {

    readonly code: DatabaseErrorCode

    readonly retryable: boolean

    constructor(
        code: DatabaseErrorCode,
        message: string,
        retryable = false
    ) {

        super(message)

        this.name = 'DatabaseError'

        this.code = code

        this.retryable = retryable
    }

    toJSON(): DatabaseErrorInfo {

        return {
            code: this.code,
            message: this.message,
            retryable: this.retryable
        }
    }
}

export function normalizeDatabaseError(
    error: unknown
): DatabaseError {

    if (error instanceof DatabaseError) {

        return error
    }

    let code = ''

    if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error
    ) {

        code = String(error.code)
    }

    switch (code) {

        case 'ECONNREFUSED':

            return new DatabaseError(
                'CONNECTION_FAILED',
                'The database server refused the connection.',
                true
            )

        case 'ETIMEDOUT':

            return new DatabaseError(
                'CONNECTION_TIMEOUT',
                'The database connection timed out.',
                true
            )

        case 'ENOTFOUND':

            return new DatabaseError(
                'CONNECTION_FAILED',
                'The database host could not be found.'
            )

        case 'ECONNRESET':
        case 'PROTOCOL_CONNECTION_LOST':

            return new DatabaseError(
                'CONNECTION_FAILED',
                'The database connection was interrupted.',
                true
            )

        case 'ER_ACCESS_DENIED_ERROR':

            return new DatabaseError(
                'AUTHENTICATION_FAILED',
                'Authentication failed. Check your credentials.'
            )

        case 'ER_DBACCESS_DENIED_ERROR':
        case 'ER_TABLEACCESS_DENIED_ERROR':

            return new DatabaseError(
                'ACCESS_DENIED',
                'You do not have permission to access this resource.'
            )

        case 'ER_BAD_DB_ERROR':

            return new DatabaseError(
                'DATABASE_NOT_FOUND',
                'The requested database does not exist.'
            )

        case 'ER_NO_SUCH_TABLE':

            return new DatabaseError(
                'TABLE_NOT_FOUND',
                'The requested table does not exist.'
            )

        case 'PROTOCOL_SEQUENCE_TIMEOUT':

            return new DatabaseError(
                'QUERY_TIMEOUT',
                'The database operation timed out.'
            )

        case 'ER_PARSE_ERROR':

            return new DatabaseError(
                'QUERY_FAILED',
                'The SQL statement contains a syntax error.'
            )

        default:

            return new DatabaseError(
                'UNKNOWN_ERROR',
                'An unexpected database error occurred.'
            )
    }
}
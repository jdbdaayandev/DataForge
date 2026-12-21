import type {
    MutationErrorCode
} from '../../../shared/types/mutation.types'

export class MutationError extends Error {
    public readonly code: MutationErrorCode

    public readonly operationId?: string

    constructor(
        code: MutationErrorCode,
        message: string,
        operationId?: string
    ) {
        super(message)

        this.name = 'MutationError'
        this.code = code
        this.operationId = operationId
    }

    toJSON() {
        return {
            code: this.code,
            message: this.message,
            operationId: this.operationId
        }
    }
}

export function normalizeMutationError(
    error: unknown,
    operationId?: string
): MutationError {
    if (error instanceof MutationError) {
        return error
    }

    const databaseError = error as {
        code?: string
        message?: string
    } | null

    switch (databaseError?.code) {
        case 'ER_DUP_ENTRY':
            return new MutationError(
                'RECORD_CONFLICT',
                'A duplicate primary or unique key exists.',
                operationId
            )

        case 'ER_NO_REFERENCED_ROW_2':
            return new MutationError(
                'TRANSACTION_FAILED',
                'The referenced foreign key record does not exist.',
                operationId
            )

        case 'ER_ROW_IS_REFERENCED_2':
            return new MutationError(
                'TRANSACTION_FAILED',
                'The record is referenced by another table.',
                operationId
            )

        case 'ER_BAD_NULL_ERROR':
            return new MutationError(
                'INVALID_MUTATION',
                'A required column cannot contain NULL.',
                operationId
            )

        case 'ER_NO_DEFAULT_FOR_FIELD':
            return new MutationError(
                'INVALID_MUTATION',
                'A required column has no default value.',
                operationId
            )

        case 'ER_DATA_TOO_LONG':
            return new MutationError(
                'INVALID_MUTATION',
                'A value exceeds the allowed column length.',
                operationId
            )

        case 'ER_WARN_DATA_OUT_OF_RANGE':
        case 'ER_TRUNCATED_WRONG_VALUE':
        case 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD':
            return new MutationError(
                'INVALID_MUTATION',
                'A value is invalid for its database column type.',
                operationId
            )

        case 'ER_TABLEACCESS_DENIED_ERROR':
        case 'ER_COLUMNACCESS_DENIED_ERROR':
        case 'ER_ACCESS_DENIED_ERROR':
            return new MutationError(
                'PERMISSION_DENIED',
                'The database user has insufficient privileges.',
                operationId
            )

        case 'ER_LOCK_DEADLOCK':
        case 'ER_LOCK_WAIT_TIMEOUT':
            return new MutationError(
                'TRANSACTION_FAILED',
                'The transaction encountered a database lock conflict.',
                operationId
            )

        case 'ER_NO_SUCH_TABLE':
            return new MutationError(
                'UNSUPPORTED_TABLE',
                'The selected table no longer exists.',
                operationId
            )

        default:
            return new MutationError(
                'TRANSACTION_FAILED',
                'The database rejected the mutation transaction.',
                operationId
            )
    }
}
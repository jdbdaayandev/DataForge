import {
    DatabaseError
} from '../errors/database.error'

export type SQLParameter =
    | string
    | number
    | boolean
    | null

const MAX_PARAMETERS = 10000

const MAX_STRING_LENGTH = 1048576

export function validateSQLParameters(
    parameters: unknown = []
): SQLParameter[] {

    if (!Array.isArray(parameters)) {

        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'SQL parameters must be an array.'
        )
    }

    if (parameters.length > MAX_PARAMETERS) {

        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'Too many SQL parameters.'
        )
    }

    return parameters.map((value, index) => {

        if (value === null) {

            return null
        }

        if (typeof value === 'boolean') {

            return value
        }

        if (
            typeof value === 'number' &&
            Number.isFinite(value)
        ) {

            return value
        }

        if (
            typeof value === 'string' &&
            value.length <= MAX_STRING_LENGTH
        ) {

            return value
        }

        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            `Invalid SQL parameter at position ${index + 1}.`
        )
    })
}
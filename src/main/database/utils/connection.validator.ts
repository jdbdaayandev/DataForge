import type {
    ConnectionConfig
} from '../../../shared/types/database.types'

import {
    DATABASE_ENGINES,
    DATABASE_TIMEOUT_LIMITS
} from '../../../shared/constants/database.constants'

import {
    DatabaseError
} from '../errors/database.error'

function invalid(message: string): never {

    throw new DatabaseError(
        'INVALID_CONFIGURATION',
        message
    )
}

function isObject(
    value: unknown
): value is Record<string, unknown> {

    return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value)
    )
}

function isNonEmptyString(
    value: unknown
): value is string {

    return (
        typeof value === 'string' &&
        value.trim().length > 0
    )
}

function isIntegerInRange(
    value: unknown,
    min: number,
    max: number
): value is number {

    return (
        typeof value === 'number' &&
        Number.isInteger(value) &&
        value >= min &&
        value <= max
    )
}

export function validateConnectionConfig(
    config: unknown
): asserts config is ConnectionConfig {

    if (!isObject(config)) {

        invalid('Invalid connection configuration.')
    }

    if (!isNonEmptyString(config.id)) {

        invalid('Connection ID is required.')
    }

    if (!isNonEmptyString(config.name)) {

        invalid('Connection name is required.')
    }

    if (config.name.length > 100) {

        invalid('Connection name is too long.')
    }

    if (
        typeof config.engine !== 'string' ||
        !Object.prototype.hasOwnProperty.call(
            DATABASE_ENGINES,
            config.engine
        )
    ) {

        invalid('Invalid database engine.')
    }

    if (config.engine === 'sqlite') {

        if (!isNonEmptyString(config.filePath)) {

            invalid('Database file path is required.')
        }

    } else {

        if (!isNonEmptyString(config.host)) {

            invalid('Database host is required.')
        }

        if (
            !isIntegerInRange(
                config.port,
                1,
                65535
            )
        ) {

            invalid(
                'Port must be between 1 and 65535.'
            )
        }

        if (!isNonEmptyString(config.username)) {

            invalid('Username is required.')
        }
    }

    if (
        typeof config.host !== 'string' ||
        typeof config.username !== 'string' ||
        typeof config.password !== 'string' ||
        typeof config.port !== 'number'
    ) {

        invalid('Invalid connection credentials or address.')
    }

    if (
        config.database !== undefined &&
        typeof config.database !== 'string'
    ) {

        invalid('Invalid database name.')
    }

    if (
        config.filePath !== undefined &&
        typeof config.filePath !== 'string'
    ) {

        invalid('Invalid database file path.')
    }

    if (
        !isIntegerInRange(
            config.connectionTimeout,
            DATABASE_TIMEOUT_LIMITS.connection.min,
            DATABASE_TIMEOUT_LIMITS.connection.max
        )
    ) {

        invalid('Invalid connection timeout.')
    }

    if (
        !isIntegerInRange(
            config.queryTimeout,
            DATABASE_TIMEOUT_LIMITS.query.min,
            DATABASE_TIMEOUT_LIMITS.query.max
        )
    ) {

        invalid('Invalid query timeout.')
    }

    if (!isObject(config.ssl)) {

        invalid('Invalid SSL configuration.')
    }

    if (
        typeof config.ssl.enabled !== 'boolean' ||
        typeof config.ssl.rejectUnauthorized !== 'boolean'
    ) {

        invalid('Invalid SSL options.')
    }

    if (
        config.ssl.enabled &&
        !config.ssl.rejectUnauthorized
    ) {

        invalid(
            'SSL certificate verification must be enabled.'
        )
    }

    for (const key of ['ca', 'cert', 'key']) {

        const value = config.ssl[key]

        if (
            value !== undefined &&
            typeof value !== 'string'
        ) {

            invalid(`Invalid SSL ${key} value.`)
        }
    }
}
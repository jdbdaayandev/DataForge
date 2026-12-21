import type {
    TableReference,
    PaginationOptions,
    QueryOptions,
    SSLConfig
} from '../../shared/types/database.types'

import type {
    CreateConnectionInput,
    UpdateConnectionInput,
    ConnectionCredentials
} from '../../shared/types/connection-profile.types'

import {
    MAX_PAGE_SIZE
} from '../../shared/constants/database.constants'

import {
    DatabaseError
} from '../database/errors/database.error'

type InputRecord = Record<string, unknown>

function invalid(message: string): never {

    throw new DatabaseError(
        'INVALID_CONFIGURATION',
        message
    )
}

function object(
    value: unknown,
    label: string
): InputRecord {

    if (
        typeof value !== 'object' ||
        value === null ||
        Array.isArray(value)
    ) {
        return invalid(`${label} must be an object.`)
    }

    return value as InputRecord
}

function text(
    value: unknown,
    label: string,
    maxLength = 255,
    allowEmpty = false
): string {

    if (
        typeof value !== 'string' ||
        value.length > maxLength ||
        value.includes('\0') ||
        (!allowEmpty && !value.trim())
    ) {
        return invalid(`Invalid ${label}.`)
    }

    return value
}

function optionalText(
    value: unknown,
    label: string,
    maxLength = 255
): string | undefined {

    return value === undefined
        ? undefined
        : text(value, label, maxLength, true)
}

function integer(
    value: unknown,
    label: string,
    min: number,
    max: number
): number {

    if (
        typeof value !== 'number' ||
        !Number.isSafeInteger(value) ||
        value < min ||
        value > max
    ) {
        return invalid(`Invalid ${label}.`)
    }

    return value
}

function boolean(
    value: unknown,
    label: string
): boolean {

    if (typeof value !== 'boolean') {
        return invalid(`Invalid ${label}.`)
    }

    return value
}

function engine(
    value: unknown
): CreateConnectionInput['engine'] {

    if (
        value !== 'mysql' &&
        value !== 'mariadb'
    ) {
        return invalid(
            'Unsupported database engine.'
        )
    }

    return value
}

// -----------------------------------------
// Connection identifiers
// -----------------------------------------

export function validateConnectionId(
    value: unknown
): string {

    return text(
        value,
        'connection ID',
        128
    )
}

export function validateDatabaseName(
    value: unknown
): string {

    return text(
        value,
        'database name'
    )
}

export function validateSchemaName(
    value: unknown
): string | undefined {

    return value === undefined
        ? undefined
        : text(value, 'schema name')
}

// -----------------------------------------
// SSL configuration
// -----------------------------------------

function validateSSL(
    value: unknown
): SSLConfig {

    const input = object(value, 'SSL configuration')

    if (input.rejectUnauthorized === false) {

        return invalid(
            'Disabling certificate verification is not supported.'
        )
    }

    return {

        enabled: boolean(
            input.enabled,
            'SSL enabled'
        ),

        rejectUnauthorized: true,

        ca: optionalText(
            input.ca,
            'SSL certificate authority',
            262144
        ),

        cert: optionalText(
            input.cert,
            'SSL certificate',
            262144
        ),

        key: optionalText(
            input.key,
            'SSL private key',
            262144
        )
    }
}

function validatePartialSSL(
    value: unknown
): Partial<SSLConfig> {

    const input = object(value, 'SSL configuration')

    const result: Partial<SSLConfig> = {}

    if (input.enabled !== undefined) {

        result.enabled = boolean(
            input.enabled,
            'SSL enabled'
        )
    }

    if (input.rejectUnauthorized !== undefined) {

        if (input.rejectUnauthorized !== true) {

            return invalid(
                'Certificate verification must remain enabled.'
            )
        }

        result.rejectUnauthorized = true
    }

    if (input.ca !== undefined) {

        result.ca = text(
            input.ca,
            'SSL certificate authority',
            262144,
            true
        )
    }

    if (input.cert !== undefined) {

        result.cert = text(
            input.cert,
            'SSL certificate',
            262144,
            true
        )
    }

    if (input.key !== undefined) {

        result.key = text(
            input.key,
            'SSL private key',
            262144,
            true
        )
    }

    return result
}

// -----------------------------------------
// Create connection
// -----------------------------------------

export function validateCreateConnection(
    value: unknown
): CreateConnectionInput {

    const input = object(value, 'connection')

    return {

        name: text(input.name, 'connection name', 128),

        engine: engine(input.engine),

        host: text(input.host, 'host'),

        port: integer(input.port, 'port', 1, 65535),

        username: text(input.username, 'username'),

        password: optionalText(
            input.password,
            'password',
            16384
        ),

        savePassword: boolean(
            input.savePassword,
            'save password'
        ),

        database: optionalText(
            input.database,
            'database name'
        ),

        connectionTimeout: integer(
            input.connectionTimeout,
            'connection timeout',
            1,
            300
        ),

        queryTimeout: integer(
            input.queryTimeout,
            'query timeout',
            1,
            3600
        ),

        ssl: validateSSL(input.ssl)
    }
}

// -----------------------------------------
// Update connection
// -----------------------------------------

export function validateUpdateConnection(
    value: unknown
): UpdateConnectionInput {

    const input = object(value, 'connection update')

    const result: UpdateConnectionInput = {}

    if (input.name !== undefined) {
        result.name = text(input.name, 'connection name', 128)
    }

    if (input.engine !== undefined) {
        result.engine = engine(input.engine)
    }

    if (input.host !== undefined) {
        result.host = text(input.host, 'host')
    }

    if (input.port !== undefined) {
        result.port = integer(input.port, 'port', 1, 65535)
    }

    if (input.username !== undefined) {
        result.username = text(input.username, 'username')
    }

    if (input.password !== undefined) {
        result.password = text(
            input.password,
            'password',
            16384,
            true
        )
    }

    if (input.savePassword !== undefined) {
        result.savePassword = boolean(
            input.savePassword,
            'save password'
        )
    }

    if (input.clearPassword !== undefined) {
        result.clearPassword = boolean(
            input.clearPassword,
            'clear password'
        )
    }

    if (input.clearSSLKey !== undefined) {
        result.clearSSLKey = boolean(
            input.clearSSLKey,
            'clear SSL key'
        )
    }

    if (input.database !== undefined) {
        result.database = text(
            input.database,
            'database name',
            255,
            true
        )
    }

    if (input.connectionTimeout !== undefined) {
        result.connectionTimeout = integer(
            input.connectionTimeout,
            'connection timeout',
            1,
            300
        )
    }

    if (input.queryTimeout !== undefined) {
        result.queryTimeout = integer(
            input.queryTimeout,
            'query timeout',
            1,
            3600
        )
    }

    if (input.ssl !== undefined) {
        result.ssl = validatePartialSSL(input.ssl)
    }

    return result
}

// -----------------------------------------
// Credentials
// -----------------------------------------

export function validateCredentials(
    value: unknown
): ConnectionCredentials {

    if (value === undefined) {
        return {}
    }

    const input = object(value, 'credentials')

    return {

        password: optionalText(
            input.password,
            'password',
            16384
        ),

        sslKey: optionalText(
            input.sslKey,
            'SSL private key',
            262144
        )
    }
}

// -----------------------------------------
// Table reference
// -----------------------------------------

export function validateTableReference(
    value: unknown
): TableReference {

    const input = object(value, 'table reference')

    return {

        databaseName: text(
            input.databaseName,
            'database name'
        ),

        tableName: text(
            input.tableName,
            'table name'
        ),

        schemaName: validateSchemaName(
            input.schemaName
        )
    }
}

// -----------------------------------------
// Pagination
// -----------------------------------------

export function validatePagination(
    value: unknown
): PaginationOptions {

    const input = object(value, 'pagination')

    const page = integer(
        input.page,
        'page',
        1,
        Number.MAX_SAFE_INTEGER
    )

    const pageSize = integer(
        input.pageSize,
        'page size',
        1,
        MAX_PAGE_SIZE
    )

    if (!Number.isSafeInteger((page - 1) * pageSize)) {
        return invalid('Pagination offset is too large.')
    }

    return {
        page,
        pageSize
    }
}

// -----------------------------------------
// SQL query
// -----------------------------------------

export function validateSQL(
    value: unknown
): string {

    return text(
        value,
        'SQL statement',
        1048576
    )
}

export function validateQueryOptions(
    value: unknown
): QueryOptions {

    if (value === undefined) {
        return {}
    }

    const input = object(value, 'query options')

    const result: QueryOptions = {}

    if (input.databaseName !== undefined) {

        result.databaseName = validateDatabaseName(
            input.databaseName
        )
    }

    if (input.timeout !== undefined) {

        result.timeout = integer(
            input.timeout,
            'query timeout',
            1,
            3600
        )
    }

    if (input.parameters !== undefined) {

        if (
            !Array.isArray(input.parameters) ||
            input.parameters.length > 10000
        ) {
            return invalid('Invalid query parameters.')
        }

        result.parameters = input.parameters.map(
            (parameter: unknown) => {

                if (parameter === null) {
                    return null
                }

                if (typeof parameter === 'boolean') {
                    return parameter
                }

                if (
                    typeof parameter === 'number' &&
                    Number.isFinite(parameter)
                ) {
                    return parameter
                }

                if (
                    typeof parameter === 'string' &&
                    parameter.length <= 1048576
                ) {
                    return parameter
                }

                return invalid(
                    'Unsupported query parameter type.'
                )
            }
        )
    }

    return result
}
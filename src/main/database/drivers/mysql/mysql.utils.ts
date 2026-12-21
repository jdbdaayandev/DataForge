import mysql from 'mysql2/promise'

import type {
    ConnectionOptions
} from 'mysql2/promise'

import type {
    ConnectionConfig,
    DatabaseValue,
    TableReference
} from '../../../../shared/types/database.types'

import {
    DatabaseError
} from '../../errors/database.error'

export function createConnectionOptions(
    config: ConnectionConfig
): ConnectionOptions {

    return {
        host: config.host,
        port: config.port,

        user: config.username,
        password: config.password,

        database: config.database || undefined,

        connectTimeout:
            config.connectionTimeout * 1000,

        charset: 'utf8mb4',

        multipleStatements: false,

        supportBigNumbers: true,
        bigNumberStrings: true,

        decimalNumbers: false,
        dateStrings: true,

        enableKeepAlive: true,
        keepAliveInitialDelay: 0,

        ssl: config.ssl.enabled
            ? {
                rejectUnauthorized: true,
                verifyIdentity: true,
                ca: config.ssl.ca,
                cert: config.ssl.cert,
                key: config.ssl.key
            }
            : undefined
    }
}

export function quoteMySQLIdentifier(
    identifier: string
): string {

    if (
        typeof identifier !== 'string' ||
        identifier.length === 0 ||
        identifier.includes('\0')
    ) {
        throw new DatabaseError(
            'INVALID_CONFIGURATION',
            'Invalid SQL identifier.'
        )
    }

    return mysql.escapeId(identifier, true)
}

export function qualifyTable(
    table: TableReference
): string {

    const database = quoteMySQLIdentifier(
        table.databaseName
    )

    const name = quoteMySQLIdentifier(
        table.tableName
    )

    return `${database}.${name}`
}

export function normalizeDatabaseValue(
    value: unknown
): DatabaseValue {

    if (value === null || value === undefined) {
        return null
    }

    if (typeof value === 'string') {
        return value
    }

    if (typeof value === 'boolean') {
        return value
    }

    if (typeof value === 'number') {

        return Number.isFinite(value)
            ? value
            : String(value)
    }

    if (typeof value === 'bigint') {
        return value.toString()
    }

    if (value instanceof Date) {
        return value.toISOString()
    }

    if (Buffer.isBuffer(value)) {

        return {
            type: 'binary',
            encoding: 'base64',
            data: value.toString('base64')
        }
    }

    if (Array.isArray(value)) {

        return value.map(
            normalizeDatabaseValue
        )
    }

    if (typeof value === 'object') {

        return Object.fromEntries(

            Object.entries(value).map(
                ([key, item]) => [

                    key,

                    normalizeDatabaseValue(item)
                ]
            )
        )
    }

    return String(value)
}

export function optionalNumber(
    value: unknown
): number | undefined {

    if (value === null || value === undefined) {
        return undefined
    }

    const number = Number(value)

    return Number.isSafeInteger(number)
        ? number
        : undefined
}

export function optionalString(
    value: unknown
): string | undefined {

    return value === null || value === undefined
        ? undefined
        : String(value)
}
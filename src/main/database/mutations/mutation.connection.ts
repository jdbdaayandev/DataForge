import mysql from 'mysql2/promise'

import type {
    ConnectionConfig
} from '../../../shared/types/database.types'

import type {
    MutationRequest,
    MutationResult
} from '../../../shared/types/mutation.types'

import {
    createConnectionOptions
} from '../drivers/mysql/mysql.utils'

import {
    validateMutationRequest
} from './mutation.validator'

import {
    executeMutationTransaction
} from './mutation.executor'

import {
    MutationError,
    normalizeMutationError
} from './mutation.error'

export async function executeDedicatedMutation(
    config: ConnectionConfig,
    input: MutationRequest
): Promise<MutationResult> {
    if (
        config.engine !== 'mysql' &&
        config.engine !== 'mariadb'
    ) {
        throw new MutationError(
            'UNSUPPORTED_TABLE',
            'Record saving is not supported for this database engine.'
        )
    }

    const request =
        validateMutationRequest(input)

    try {
        const connection =
            await mysql.createConnection({
                ...createConnectionOptions(config),

                database:
                    request.table.databaseName,

                multipleStatements: false,

                supportBigNumbers: true,

                bigNumberStrings: true,

                decimalNumbers: false,

                dateStrings: true
            })

        // The executor takes ownership of this
        // connection and destroys it when finished.
        return await executeMutationTransaction(
            connection,
            request
        )
    } catch (error) {
        throw normalizeMutationError(error)
    }
}
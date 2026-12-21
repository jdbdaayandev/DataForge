import type {
    DatabaseErrorInfo,
    TableReference,
    PaginationOptions,
    QueryOptions
} from '@shared/types/database.types'

import type {
    CreateConnectionInput,
    UpdateConnectionInput,
    ConnectionCredentials
} from '@shared/types/connection-profile.types'

import type {
    IPCResult,
    DatabaseSessionInfo
} from '@shared/types/database-api.types'

import {
    mutationService
} from './mutation.service'

export class DatabaseClientError extends Error {

    readonly code: DatabaseErrorInfo['code']

    readonly details: DatabaseErrorInfo

    constructor(error: DatabaseErrorInfo) {

        super(error.message)

        this.name = 'DatabaseClientError'

        this.code = error.code

        this.details = error
    }
}

async function unwrap<T>(
    request: Promise<IPCResult<T>>
): Promise<T> {

    const result = await request

    if (!result.success) {

        throw new DatabaseClientError(
            result.error
        )
    }

    return result.data
}

function getAPI() {

    if (!window.dataforge?.database) {

        throw new Error(
            'The DataForge database API is unavailable.'
        )
    }

    return window.dataforge.database
}

export const databaseService = {

    profiles: {

        list: () => unwrap(
            getAPI().profiles.list()
        ),

        get: (id: string) => unwrap(
            getAPI().profiles.get(id)
        ),

        create: (input: CreateConnectionInput) => unwrap(
            getAPI().profiles.create(input)
        ),

        update: (
            id: string,
            input: UpdateConnectionInput
        ) => unwrap(
            getAPI().profiles.update(id, input)
        ),

        delete: (id: string) => unwrap(
            getAPI().profiles.delete(id)
        )
    },

    credentials: {

        status: () => unwrap(
            getAPI().credentials.status()
        )
    },

    connection: {

        test: (
            id: string,
            credentials?: ConnectionCredentials
        ) => unwrap(
            getAPI().connection.test(id, credentials)
        ),

        testUnsaved: (
            input: CreateConnectionInput
        ) => unwrap(
            getAPI().connection.testUnsaved(input)
        ),

        connect: (
            id: string,
            credentials?: ConnectionCredentials
        ) => unwrap(
            getAPI().connection.connect(id, credentials)
        ),

        disconnect: (id: string) => unwrap(
            getAPI().connection.disconnect(id)
        ),

        list: () => unwrap(
            getAPI().connection.list()
        ),

        ping: (id: string) => unwrap(
            getAPI().connection.ping(id)
        ),

        onStatusChanged: (
            callback: (
                connection: DatabaseSessionInfo
            ) => void
        ) => getAPI().connection.onStatusChanged(callback)
    },

    metadata: {

        version: (id: string) => unwrap(
            getAPI().metadata.version(id)
        ),

        databases: (id: string) => unwrap(
            getAPI().metadata.databases(id)
        ),

        schemas: (
            id: string,
            database: string
        ) => unwrap(
            getAPI().metadata.schemas(id, database)
        ),

        tables: (
            id: string,
            database: string,
            schema?: string
        ) => unwrap(
            getAPI().metadata.tables(id, database, schema)
        ),

        structure: (
            id: string,
            table: TableReference
        ) => unwrap(
            getAPI().metadata.structure(id, table)
        )
    },

    data: {

        table: (
            id: string,
            table: TableReference,
            pagination: PaginationOptions
        ) => unwrap(
            getAPI().data.table(id, table, pagination)
        ),

        save: mutationService.save
    },

    query: {

        execute: (
            id: string,
            sql: string,
            options?: QueryOptions
        ) => unwrap(
            getAPI().query.execute(id, sql, options)
        )
    },

    transaction: {

        begin: (id: string) => unwrap(
            getAPI().transaction.begin(id)
        ),

        commit: (id: string) => unwrap(
            getAPI().transaction.commit(id)
        ),

        rollback: (id: string) => unwrap(
            getAPI().transaction.rollback(id)
        )
    }
}
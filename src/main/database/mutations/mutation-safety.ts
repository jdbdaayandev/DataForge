import type {
    Connection,
    RowDataPacket
} from 'mysql2/promise'

import type {
    MutationRequest
} from '../../../shared/types/mutation.types'

import {
    MutationError
} from './mutation.error'

// =========================================
// Types
// =========================================

type MutationEvent =
    | 'INSERT'
    | 'UPDATE'
    | 'DELETE'

interface TriggerRow extends RowDataPacket {

    TRIGGER_NAME: string

    EVENT_MANIPULATION: string

    ACTION_TIMING: string
}

interface ForeignKeyRow extends RowDataPacket {

    CONSTRAINT_SCHEMA: string

    CONSTRAINT_NAME: string

    TABLE_NAME: string

    UPDATE_RULE: string

    DELETE_RULE: string

    REFERENCED_COLUMN_NAME: string
}

export interface MutationSafetyReport {

    safe: true

    inspectedTriggers: number

    inspectedForeignKeys: number
}

// =========================================
// Constants
// =========================================

const SAFE_REFERENTIAL_RULES = new Set([

    'RESTRICT',

    'NO ACTION'
])

const VALID_TRIGGER_EVENTS = new Set([

    'INSERT',

    'UPDATE',

    'DELETE'
])

// =========================================
// Verify metadata visibility
// =========================================

async function verifyMetadataVisibility(
    connection: Connection
): Promise<void> {

    const [rows] =
        await connection.query<RowDataPacket[]>(
            'SHOW GRANTS'
        )

    const grants = rows.flatMap(row =>

        Object.values(row).filter(

            (value): value is string =>
                typeof value === 'string'
        )
    )

    if (grants.length === 0) {

        throw new MutationError(

            'PERMISSION_DENIED',

            'Database metadata permissions could not be verified.'
        )
    }

    // Reject partial revocations conservatively.

    if (
        grants.some(grant =>
            /^\s*REVOKE\b/i.test(grant)
        )
    ) {

        throw new MutationError(

            'PERMISSION_DENIED',

            'Restricted global privileges prevent complete metadata verification.'
        )
    }

    const globalPrivileges =
        new Set<string>()

    for (const grant of grants) {

        const match = grant.match(
            /^\s*GRANT\s+(.+?)\s+ON\s+\*\.\*\s+TO\s+/i
        )

        if (!match) {
            continue
        }

        const privileges = match[1]
            .split(',')
            .map(value =>
                value.trim().toUpperCase()
            )

        for (const privilege of privileges) {

            globalPrivileges.add(privilege)
        }
    }

    const hasAllPrivileges =

        globalPrivileges.has('ALL') ||

        globalPrivileges.has('ALL PRIVILEGES')

    const hasGlobalSelect =

        hasAllPrivileges ||

        globalPrivileges.has('SELECT')

    const hasGlobalTrigger =

        hasAllPrivileges ||

        globalPrivileges.has('TRIGGER')

    if (
        !hasGlobalSelect ||
        !hasGlobalTrigger
    ) {

        throw new MutationError(

            'PERMISSION_DENIED',

            'Complete trigger and foreign key metadata visibility could not be established.'
        )
    }
}

// =========================================
// Determine requested mutation events
// =========================================

function getMutationEvents(
    request: MutationRequest
): Set<MutationEvent> {

    const events =
        new Set<MutationEvent>()

    for (const operation of request.operations) {

        switch (operation.type) {

            case 'insert':

                events.add('INSERT')

                break

            case 'update':

                events.add('UPDATE')

                break

            case 'delete':

                events.add('DELETE')

                break

            default:

                throw new MutationError(

                    'INVALID_MUTATION',

                    'Unsupported mutation operation.'
                )
        }
    }

    return events
}

// =========================================
// Inspect table triggers
// =========================================

async function inspectTriggers(

    connection: Connection,

    request: MutationRequest

): Promise<TriggerRow[]> {

    const [rows] =
        await connection.execute<TriggerRow[]>(

            `
                SELECT
                    TRIGGER_NAME,
                    EVENT_MANIPULATION,
                    ACTION_TIMING

                FROM information_schema.TRIGGERS

                WHERE
                    CAST(EVENT_OBJECT_SCHEMA AS BINARY)
                        = CAST(? AS BINARY)

                AND
                    CAST(EVENT_OBJECT_TABLE AS BINARY)
                        = CAST(? AS BINARY)

                ORDER BY TRIGGER_NAME
            `,

            [

                request.table.databaseName,

                request.table.tableName
            ]
        )

    return rows
}

// =========================================
// Validate trigger safety
// =========================================

function validateTriggers(

    triggers: TriggerRow[],

    events: Set<MutationEvent>

): void {

    for (const trigger of triggers) {

        const event = String(
            trigger.EVENT_MANIPULATION
        ).toUpperCase()

        if (
            !trigger.TRIGGER_NAME ||

            !VALID_TRIGGER_EVENTS.has(event)
        ) {

            throw new MutationError(

                'UNSUPPORTED_TABLE',

                'Trigger metadata could not be verified.'
            )
        }

        if (
            events.has(event as MutationEvent)
        ) {

            throw new MutationError(

                'UNSUPPORTED_TABLE',

                `Saving is blocked because trigger "${trigger.TRIGGER_NAME}" may execute during ${event}.`
            )
        }
    }
}

// =========================================
// Inspect incoming foreign keys
// =========================================

async function inspectForeignKeys(

    connection: Connection,

    request: MutationRequest

): Promise<ForeignKeyRow[]> {

    const [rows] =
        await connection.execute<ForeignKeyRow[]>(

            `
                SELECT

                    rc.CONSTRAINT_SCHEMA,

                    rc.CONSTRAINT_NAME,

                    rc.TABLE_NAME,

                    rc.UPDATE_RULE,

                    rc.DELETE_RULE,

                    kcu.REFERENCED_COLUMN_NAME

                FROM
                    information_schema.REFERENTIAL_CONSTRAINTS rc

                INNER JOIN
                    information_schema.KEY_COLUMN_USAGE kcu

                    ON
                        CAST(rc.CONSTRAINT_SCHEMA AS BINARY)
                        =
                        CAST(kcu.CONSTRAINT_SCHEMA AS BINARY)

                    AND
                        CAST(rc.CONSTRAINT_NAME AS BINARY)
                        =
                        CAST(kcu.CONSTRAINT_NAME AS BINARY)

                    AND
                        CAST(rc.TABLE_NAME AS BINARY)
                        =
                        CAST(kcu.TABLE_NAME AS BINARY)

                WHERE
                    CAST(kcu.REFERENCED_TABLE_SCHEMA AS BINARY)
                        = CAST(? AS BINARY)

                AND
                    CAST(kcu.REFERENCED_TABLE_NAME AS BINARY)
                        = CAST(? AS BINARY)

                ORDER BY

                    rc.CONSTRAINT_SCHEMA,

                    rc.CONSTRAINT_NAME,

                    kcu.ORDINAL_POSITION
            `,

            [

                request.table.databaseName,

                request.table.tableName
            ]
        )

    return rows
}

// =========================================
// Collect modified column names
// =========================================

function getUpdatedColumns(

    request: MutationRequest

): Set<string> {

    const columns =
        new Set<string>()

    for (const operation of request.operations) {

        if (operation.type !== 'update') {
            continue
        }

        for (const change of operation.changes) {

            columns.add(
                change.columnName.toLowerCase()
            )
        }
    }

    return columns
}

// =========================================
// Validate foreign key safety
// =========================================

function validateForeignKeys(

    foreignKeys: ForeignKeyRow[],

    request: MutationRequest,

    events: Set<MutationEvent>

): void {

    const updatedColumns =
        getUpdatedColumns(request)

    for (const foreignKey of foreignKeys) {

        if (

            !foreignKey.CONSTRAINT_NAME ||

            !foreignKey.TABLE_NAME ||

            !foreignKey.REFERENCED_COLUMN_NAME ||

            !foreignKey.UPDATE_RULE ||

            !foreignKey.DELETE_RULE

        ) {

            throw new MutationError(

                'UNSUPPORTED_TABLE',

                'Foreign key metadata is incomplete.'
            )
        }

        const deleteRule =
            foreignKey.DELETE_RULE
                .trim()
                .toUpperCase()

        const updateRule =
            foreignKey.UPDATE_RULE
                .trim()
                .toUpperCase()

        const referencedColumn =
            foreignKey.REFERENCED_COLUMN_NAME
                .toLowerCase()

        const relatedTable = [

            foreignKey.CONSTRAINT_SCHEMA,

            foreignKey.TABLE_NAME

        ].join('.')

        // ---------------------------------
        // Prevent cascading deletions
        // ---------------------------------

        if (

            events.has('DELETE') &&

            !SAFE_REFERENTIAL_RULES.has(
                deleteRule
            )

        ) {

            throw new MutationError(

                'UNSUPPORTED_TABLE',

                `Deletion is blocked because foreign key "${foreignKey.CONSTRAINT_NAME}" uses ON DELETE ${deleteRule} on "${relatedTable}".`
            )
        }

        // ---------------------------------
        // Prevent cascading updates
        // ---------------------------------

        if (

            events.has('UPDATE') &&

            updatedColumns.has(
                referencedColumn
            ) &&

            !SAFE_REFERENTIAL_RULES.has(
                updateRule
            )

        ) {

            throw new MutationError(

                'UNSUPPORTED_TABLE',

                `Updating "${foreignKey.REFERENCED_COLUMN_NAME}" is blocked because foreign key "${foreignKey.CONSTRAINT_NAME}" uses ON UPDATE ${updateRule}.`
            )
        }
    }
}

// =========================================
// Public mutation safety validator
// =========================================

export async function validateMutationSafety(

    connection: Connection,

    request: MutationRequest

): Promise<MutationSafetyReport> {

    try {

        // Empty metadata results must not be
        // mistaken for proof of safety when
        // database privileges are restricted.

        await verifyMetadataVisibility(
            connection
        )

        const events =
            getMutationEvents(request)

        // ---------------------------------
        // Trigger verification
        // ---------------------------------

        const triggers =
            await inspectTriggers(

                connection,

                request
            )

        validateTriggers(

            triggers,

            events
        )

        // ---------------------------------
        // Foreign key verification
        // ---------------------------------

        const foreignKeys =
            await inspectForeignKeys(

                connection,

                request
            )

        validateForeignKeys(

            foreignKeys,

            request,

            events
        )

        // Count constraints rather than
        // individual foreign key columns.

        const uniqueForeignKeys = new Set(

            foreignKeys.map(foreignKey =>

                JSON.stringify([

                    foreignKey.CONSTRAINT_SCHEMA,

                    foreignKey.TABLE_NAME,

                    foreignKey.CONSTRAINT_NAME
                ])
            )
        )

        return {

            safe: true,

            inspectedTriggers:
                triggers.length,

            inspectedForeignKeys:
                uniqueForeignKeys.size
        }

    } catch (error) {

        if (error instanceof MutationError) {

            throw error
        }

        // Fail closed if inspection fails.

        throw new MutationError(

            'UNSUPPORTED_TABLE',

            'Database mutation safety could not be verified.'
        )
    }
}
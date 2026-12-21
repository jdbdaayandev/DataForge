import type {
    Connection,
    RowDataPacket
} from 'mysql2/promise'

import type {
    TableReference
} from '../../../shared/types/database.types'

import type {
    MutationColumnValue,
    MutationValue,
    RecordMutation
} from '../../../shared/types/mutation.types'

import {
    MutationError
} from './mutation.error'

export interface MutationColumnMetadata {
    name: string
    dataType: string
    columnType: string
    nullable: boolean
    generated: boolean
    autoIncrement: boolean
    hasDefault: boolean
    privileges: Set<string>
}

export interface MutationTableMetadata {
    engine: string
    columns: Map<string, MutationColumnMetadata>
    primaryKeys: string[]
}

interface TableMetadataRow extends RowDataPacket {
    TABLE_TYPE: string
    ENGINE: string | null
}

interface ColumnMetadataRow extends RowDataPacket {
    COLUMN_NAME: string
    DATA_TYPE: string
    COLUMN_TYPE: string
    IS_NULLABLE: string
    COLUMN_DEFAULT: string | null
    EXTRA: string
    PRIVILEGES: string
}

interface PrimaryKeyRow extends RowDataPacket {
    COLUMN_NAME: string
}

const SYSTEM_DATABASES = new Set([
    'mysql',
    'information_schema',
    'performance_schema',
    'sys'
])

const WRITABLE_TYPES = new Set([
    'tinyint',
    'smallint',
    'mediumint',
    'int',
    'integer',
    'bigint',
    'decimal',
    'numeric',
    'float',
    'double',
    'real',
    'char',
    'varchar',
    'tinytext',
    'text',
    'mediumtext',
    'longtext'
])

export function quoteMutationIdentifier(
    identifier: string
): string {
    if (
        !identifier ||
        identifier.includes('\0')
    ) {
        throw new MutationError(
            'INVALID_MUTATION',
            'Invalid SQL identifier.'
        )
    }

    return `\`${identifier.replace(/`/g, '``')}\``
}

export function qualifyMutationTable(
    table: TableReference
): string {
    if (
        table.schemaName &&
        table.schemaName !== table.databaseName
    ) {
        throw new MutationError(
            'UNSUPPORTED_TABLE',
            'Unsupported MySQL schema reference.'
        )
    }

    if (
        SYSTEM_DATABASES.has(
            table.databaseName.toLowerCase()
        )
    ) {
        throw new MutationError(
            'UNSUPPORTED_TABLE',
            'System database mutations are not supported.'
        )
    }

    return [
        quoteMutationIdentifier(table.databaseName),
        quoteMutationIdentifier(table.tableName)
    ].join('.')
}

export async function loadMutationMetadata(
    connection: Connection,
    table: TableReference
): Promise<MutationTableMetadata> {
    const qualifiedTable =
        qualifyMutationTable(table)

    // Acquire a metadata lock within the transaction
    // before inspecting the table structure.
    await connection.query(
        `SELECT 1 FROM ${qualifiedTable} LIMIT 0`
    )

    const [tables] =
        await connection.execute<TableMetadataRow[]>(
            `
                SELECT
                    TABLE_TYPE,
                    ENGINE
                FROM information_schema.TABLES
                WHERE CAST(TABLE_SCHEMA AS BINARY) = CAST(? AS BINARY)
                  AND CAST(TABLE_NAME AS BINARY) = CAST(? AS BINARY)
            `,
            [
                table.databaseName,
                table.tableName
            ]
        )

    // Fail closed if the exact table identity cannot be established.
    if (tables.length !== 1) {
        throw new MutationError(
            'UNSUPPORTED_TABLE',
            'The exact table identity could not be verified.'
        )
    }

    const tableInfo = tables[0]

    if (
        !tableInfo ||
        tableInfo.TABLE_TYPE !== 'BASE TABLE'
    ) {
        throw new MutationError(
            'UNSUPPORTED_TABLE',
            'Only base tables support record mutations.'
        )
    }

    if (
        tableInfo.ENGINE?.toLowerCase() !== 'innodb'
    ) {
        throw new MutationError(
            'UNSUPPORTED_TABLE',
            'Transactional saving currently requires InnoDB.'
        )
    }

    const [columnRows] =
        await connection.execute<ColumnMetadataRow[]>(
            `
                SELECT
                    COLUMN_NAME,
                    DATA_TYPE,
                    COLUMN_TYPE,
                    IS_NULLABLE,
                    COLUMN_DEFAULT,
                    EXTRA,
                    PRIVILEGES
                FROM information_schema.COLUMNS
                WHERE CAST(TABLE_SCHEMA AS BINARY) = CAST(? AS BINARY)
                  AND CAST(TABLE_NAME AS BINARY) = CAST(? AS BINARY)
                ORDER BY ORDINAL_POSITION
            `,
            [
                table.databaseName,
                table.tableName
            ]
        )

    if (columnRows.length === 0) {
        throw new MutationError(
            'UNSUPPORTED_TABLE',
            'Table columns could not be inspected.'
        )
    }

    const columns =
        new Map<string, MutationColumnMetadata>()

    for (const row of columnRows) {
        if (
            typeof row.COLUMN_NAME !== 'string' ||
            !row.COLUMN_NAME ||
            columns.has(row.COLUMN_NAME) ||
            typeof row.DATA_TYPE !== 'string' ||
            !row.DATA_TYPE ||
            typeof row.COLUMN_TYPE !== 'string' ||
            !row.COLUMN_TYPE ||
            !['YES', 'NO'].includes(row.IS_NULLABLE)
        ) {
            throw new MutationError(
                'UNSUPPORTED_TABLE',
                'Table column metadata is inconsistent.'
            )
        }

        const extra = row.EXTRA ?? ''

        columns.set(row.COLUMN_NAME, {
            name: row.COLUMN_NAME,

            dataType:
                row.DATA_TYPE.toLowerCase(),

            columnType:
                row.COLUMN_TYPE,

            nullable:
                row.IS_NULLABLE === 'YES',

            generated:
                /(?:virtual|stored|persistent)\s+generated/i.test(
                    extra
                ),

            autoIncrement:
                /auto_increment/i.test(extra),

            hasDefault:
                row.COLUMN_DEFAULT !== null ||
                /default_generated/i.test(extra),

            privileges: new Set(
                (row.PRIVILEGES ?? '')
                    .toLowerCase()
                    .split(',')
                    .map(value => value.trim())
            )
        })
    }

    const [primaryKeyRows] =
        await connection.execute<PrimaryKeyRow[]>(
            `
                SELECT COLUMN_NAME
                FROM information_schema.KEY_COLUMN_USAGE
                WHERE CAST(TABLE_SCHEMA AS BINARY) = CAST(? AS BINARY)
                  AND CAST(TABLE_NAME AS BINARY) = CAST(? AS BINARY)
                  AND CONSTRAINT_NAME = 'PRIMARY'
                ORDER BY ORDINAL_POSITION
            `,
            [
                table.databaseName,
                table.tableName
            ]
        )

    const primaryKeys = primaryKeyRows.map(
        row => row.COLUMN_NAME
    )

    if (
        new Set(primaryKeys).size !== primaryKeys.length ||
        primaryKeys.some(name => !columns.has(name))
    ) {
        throw new MutationError(
            'UNSUPPORTED_TABLE',
            'Primary key metadata is inconsistent.'
        )
    }

    return {
        engine: tableInfo.ENGINE,

        columns,

        primaryKeys
    }
}

function getColumn(
    metadata: MutationTableMetadata,
    name: string
): MutationColumnMetadata {
    const column = metadata.columns.get(name)

    if (!column) {
        throw new MutationError(
            'INVALID_COLUMN',
            `Unknown column: ${name}`
        )
    }

    return column
}

function validateWritableValue(
    column: MutationColumnMetadata,
    value: MutationValue
): void {
    if (value === null) {
        if (!column.nullable) {
            throw new MutationError(
                'INVALID_MUTATION',
                `${column.name} cannot contain NULL.`
            )
        }

        return
    }

    if (!WRITABLE_TYPES.has(column.dataType)) {
        throw new MutationError(
            'INVALID_MUTATION',
            `Unsupported editable type: ${column.columnType}`
        )
    }

    const integerTypes = new Set([
        'tinyint',
        'smallint',
        'mediumint',
        'int',
        'integer',
        'bigint'
    ])

    if (integerTypes.has(column.dataType)) {
        if (!/^[+-]?\d+$/.test(String(value))) {
            throw new MutationError(
                'INVALID_MUTATION',
                `${column.name} requires an integer.`
            )
        }
    }

    if (
        column.dataType === 'decimal' ||
        column.dataType === 'numeric'
    ) {
        if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(value))) {
            throw new MutationError(
                'INVALID_MUTATION',
                `${column.name} requires a decimal value.`
            )
        }

        const definition =
            column.columnType.match(
                /\((\d+),\s*(\d+)\)/
            )

        if (definition) {
            const precision = Number(definition[1])
            const scale = Number(definition[2])

            const unsignedValue =
                String(value).replace(/^[+-]/, '')

            const [whole = '', fraction = ''] =
                unsignedValue.split('.')

            const wholeDigits =
                whole.replace(/^0+/, '').length

            if (
                wholeDigits > precision - scale ||
                fraction.length > scale
            ) {
                throw new MutationError(
                    'INVALID_MUTATION',
                    `${column.name} exceeds its decimal precision or scale.`
                )
            }
        }
    }

    if (
        ['float', 'double', 'real'].includes(
            column.dataType
        )
    ) {
        const input = String(value)

        if (
            !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(input) ||
            !Number.isFinite(Number(input))
        ) {
            throw new MutationError(
                'INVALID_MUTATION',
                `${column.name} requires a finite number.`
            )
        }
    }

    if (
        /unsigned/i.test(column.columnType) &&
        /^-/.test(String(value))
    ) {
        throw new MutationError(
            'INVALID_MUTATION',
            `${column.name} cannot contain a negative value.`
        )
    }

    if (
        /char|text/.test(column.dataType) &&
        typeof value !== 'string'
    ) {
        throw new MutationError(
            'INVALID_MUTATION',
            `${column.name} requires a string.`
        )
    }
}

function validatePrimaryKeys(
    metadata: MutationTableMetadata,
    primaryKeys: MutationColumnValue[]
): void {
    if (metadata.primaryKeys.length === 0) {
        throw new MutationError(
            'INVALID_PRIMARY_KEY',
            'A primary key is required.'
        )
    }

    if (
        primaryKeys.length !==
        metadata.primaryKeys.length
    ) {
        throw new MutationError(
            'INVALID_PRIMARY_KEY',
            'The complete primary key is required.'
        )
    }

    for (const name of metadata.primaryKeys) {
        const key = primaryKeys.find(
            item => item.columnName === name
        )

        if (!key || key.value === null) {
            throw new MutationError(
                'INVALID_PRIMARY_KEY',
                `Missing primary key: ${name}`
            )
        }

        const column = getColumn(metadata, name)

        validateWritableValue(
            column,
            key.value
        )
    }
}

export function validateMutationMetadata(
    metadata: MutationTableMetadata,
    operation: RecordMutation
): void {
    if (operation.type === 'insert') {
        const suppliedColumns = new Set(
            operation.values.map(
                item => item.columnName
            )
        )

        for (const item of operation.values) {
            const column = getColumn(
                metadata,
                item.columnName
            )

            if (
                column.generated ||
                column.autoIncrement
            ) {
                throw new MutationError(
                    'READ_ONLY_COLUMN',
                    `${column.name} is database generated.`
                )
            }

            if (!column.privileges.has('insert')) {
                throw new MutationError(
                    'PERMISSION_DENIED',
                    `Cannot insert into ${column.name}.`
                )
            }

            validateWritableValue(
                column,
                item.value
            )
        }

        for (const column of metadata.columns.values()) {
            if (
                !suppliedColumns.has(column.name) &&
                !column.nullable &&
                !column.generated &&
                !column.autoIncrement &&
                !column.hasDefault
            ) {
                throw new MutationError(
                    'INVALID_MUTATION',
                    `${column.name} requires a value.`
                )
            }
        }

        return
    }

    validatePrimaryKeys(
        metadata,
        operation.primaryKeys
    )

    if (operation.type === 'update') {
        for (const change of operation.changes) {
            const column = getColumn(
                metadata,
                change.columnName
            )

            if (
                column.generated ||
                column.autoIncrement ||
                metadata.primaryKeys.includes(
                    column.name
                )
            ) {
                throw new MutationError(
                    'READ_ONLY_COLUMN',
                    `${column.name} cannot be modified.`
                )
            }

            if (!column.privileges.has('update')) {
                throw new MutationError(
                    'PERMISSION_DENIED',
                    `Cannot update ${column.name}.`
                )
            }

            validateWritableValue(
                column,
                change.originalValue
            )

            validateWritableValue(
                column,
                change.newValue
            )
        }

        return
    }

    // Deletion requires a complete original snapshot.
    const originalValues = new Map(
        operation.originalValues.map(
            item => [item.columnName, item.value]
        )
    )

    for (const column of metadata.columns.values()) {
        if (!originalValues.has(column.name)) {
            throw new MutationError(
                'INVALID_MUTATION',
                `Missing original value: ${column.name}`
            )
        }
    }

    for (const item of operation.originalValues) {
        getColumn(metadata, item.columnName)
    }

    for (const key of operation.primaryKeys) {
        if (
            originalValues.get(key.columnName) !==
            key.value
        ) {
            throw new MutationError(
                'INVALID_PRIMARY_KEY',
                'Primary key does not match the original record.'
            )
        }
    }
}
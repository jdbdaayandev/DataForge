import type { RowDataPacket } from 'mysql2'

export type MySQLEngine = 'mysql' | 'mariadb'

export interface VersionRow extends RowDataPacket {
    version: string
}

export interface DatabaseRow extends RowDataPacket {
    SCHEMA_NAME: string
    DEFAULT_CHARACTER_SET_NAME: string
    DEFAULT_COLLATION_NAME: string
}

export interface TableRow extends RowDataPacket {
    TABLE_NAME: string
    TABLE_TYPE: string
    ENGINE: string | null
    TABLE_ROWS: number | string | null
    DATA_LENGTH: number | string | null
    INDEX_LENGTH: number | string | null
    TABLE_COMMENT: string | null
    CREATE_TIME: string | null
    UPDATE_TIME: string | null
}

export interface ColumnRow extends RowDataPacket {
    COLUMN_NAME: string
    DATA_TYPE: string
    COLUMN_TYPE: string
    IS_NULLABLE: string
    COLUMN_KEY: string
    COLUMN_DEFAULT: string | null
    ORDINAL_POSITION: number
    EXTRA: string
    COLUMN_COMMENT: string
    CHARACTER_SET_NAME: string | null
    COLLATION_NAME: string | null
    GENERATION_EXPRESSION: string | null
}

export interface IndexRow extends RowDataPacket {
    INDEX_NAME: string
    COLUMN_NAME: string | null
    NON_UNIQUE: number
    SEQ_IN_INDEX: number
    INDEX_TYPE: string
}

export interface ForeignKeyRow extends RowDataPacket {
    CONSTRAINT_NAME: string
    COLUMN_NAME: string
    REFERENCED_TABLE_SCHEMA: string
    REFERENCED_TABLE_NAME: string
    REFERENCED_COLUMN_NAME: string
    ORDINAL_POSITION: number
    UPDATE_RULE: string
    DELETE_RULE: string
}
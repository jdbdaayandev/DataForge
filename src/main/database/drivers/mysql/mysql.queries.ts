export const MYSQL_QUERIES = {

    SERVER_VERSION: `
        SELECT VERSION() AS version
    `,

    DATABASES: `
        SELECT
            SCHEMA_NAME,
            DEFAULT_CHARACTER_SET_NAME,
            DEFAULT_COLLATION_NAME
        FROM information_schema.SCHEMATA
        ORDER BY SCHEMA_NAME
    `,

    TABLES: `
        SELECT
            TABLE_NAME,
            TABLE_TYPE,
            ENGINE,
            TABLE_ROWS,
            DATA_LENGTH,
            INDEX_LENGTH,
            TABLE_COMMENT,
            CREATE_TIME,
            UPDATE_TIME
        FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = ?
        ORDER BY TABLE_NAME
    `,

    COLUMNS: `
        SELECT
            COLUMN_NAME,
            DATA_TYPE,
            COLUMN_TYPE,
            IS_NULLABLE,
            COLUMN_KEY,
            COLUMN_DEFAULT,
            ORDINAL_POSITION,
            EXTRA,
            COLUMN_COMMENT,
            CHARACTER_SET_NAME,
            COLLATION_NAME,
            GENERATION_EXPRESSION
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = ?
          AND TABLE_NAME = ?
        ORDER BY ORDINAL_POSITION
    `,

    COLUMNS_LEGACY: `
        SELECT
            COLUMN_NAME,
            DATA_TYPE,
            COLUMN_TYPE,
            IS_NULLABLE,
            COLUMN_KEY,
            COLUMN_DEFAULT,
            ORDINAL_POSITION,
            EXTRA,
            COLUMN_COMMENT,
            CHARACTER_SET_NAME,
            COLLATION_NAME,
            NULL AS GENERATION_EXPRESSION
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = ?
          AND TABLE_NAME = ?
        ORDER BY ORDINAL_POSITION
    `,

    INDEXES: `
        SELECT
            INDEX_NAME,
            COLUMN_NAME,
            NON_UNIQUE,
            SEQ_IN_INDEX,
            INDEX_TYPE
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = ?
          AND TABLE_NAME = ?
        ORDER BY
            INDEX_NAME,
            SEQ_IN_INDEX
    `,

    FOREIGN_KEYS: `
        SELECT
            k.CONSTRAINT_NAME,
            k.COLUMN_NAME,
            k.REFERENCED_TABLE_SCHEMA,
            k.REFERENCED_TABLE_NAME,
            k.REFERENCED_COLUMN_NAME,
            k.ORDINAL_POSITION,
            r.UPDATE_RULE,
            r.DELETE_RULE
        FROM information_schema.KEY_COLUMN_USAGE k
        INNER JOIN
            information_schema.REFERENTIAL_CONSTRAINTS r
            ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
            AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
            AND r.TABLE_NAME = k.TABLE_NAME
        WHERE k.TABLE_SCHEMA = ?
          AND k.TABLE_NAME = ?
          AND k.REFERENCED_TABLE_NAME IS NOT NULL
        ORDER BY
            k.CONSTRAINT_NAME,
            k.ORDINAL_POSITION
    `

} as const
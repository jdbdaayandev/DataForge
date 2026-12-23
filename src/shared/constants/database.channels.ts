export const DATABASE_CHANNELS = {
    PROFILES: {
        LIST: 'database:profiles:list',
        GET: 'database:profiles:get',
        CREATE: 'database:profiles:create',
        UPDATE: 'database:profiles:update',
        DELETE: 'database:profiles:delete'
    },

    CREDENTIALS: {
        STATUS: 'database:credentials:status'
    },

    CONNECTION: {
        TEST: 'database:connection:test',
        TEST_UNSAVED: 'database:connection:test-unsaved',
        CONNECT: 'database:connection:connect',
        DISCONNECT: 'database:connection:disconnect',
        LIST: 'database:connection:list',
        PING: 'database:connection:ping',
        STATUS_CHANGED: 'database:connection:status-changed'
    },

    METADATA: {
        VERSION: 'database:metadata:version',
        VIEW_METADATA: 'database:metadata:view-metadata',
        PROCEDURE_REPLACEMENT_PREFLIGHT: 'database:metadata:procedure-replacement-preflight',
        PROCEDURE_METADATA: 'database:metadata:procedure-metadata',
        FUNCTION_METADATA: 'database:metadata:function-metadata',
        TRIGGER_METADATA: 'database:metadata:trigger-metadata',
        DDL_DEFINITION: 'database:metadata:ddl-definition',
        EVENT_METADATA: 'database:metadata:event-metadata',
        TABLE_PROPERTIES: 'database:metadata:table-properties',
        PROPERTIES: 'database:metadata:properties',
        CHARSETS: 'database:metadata:charsets',
        DATABASES: 'database:metadata:databases',
        SCHEMAS: 'database:metadata:schemas',
        TABLES: 'database:metadata:tables',
        STRUCTURE: 'database:metadata:structure'
    },

    DATA: {
        TABLE: 'database:data:table',
        SAVE: 'database:data:save'
    },

    QUERY: {
        EXECUTE: 'database:query:execute',
        DROP_PROCEDURE: 'database:query:drop-procedure',
        CALL_PROCEDURE: 'database:query:call-procedure',
        CREATE_FUNCTION: 'database:query:create-function',
        WRITE_EVENT: 'database:query:write-event',
        CREATE_TRIGGER: 'database:query:create-trigger',
        CREATE_PROCEDURE: 'database:query:create-procedure',
        CALL_FUNCTION: 'database:query:call-function',
        DROP_FUNCTION: 'database:query:drop-function',
        DROP_TRIGGER: 'database:query:drop-trigger',
        ALTER_FUNCTION_COMMENT: 'database:query:alter-function-comment',
        ALTER_PROCEDURE_COMMENT: 'database:query:alter-procedure-comment'
    },

    TRANSACTION: {
        BEGIN: 'database:transaction:begin',
        COMMIT: 'database:transaction:commit',
        ROLLBACK: 'database:transaction:rollback'
    }
} as const

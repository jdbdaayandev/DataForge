import type {
    DatabaseEngine,
    SSLConfig
} from '../types/database.types'

export interface DatabaseEngineDefinition {
    id: DatabaseEngine
    name: string
    defaultPort: number
    defaultUsername: string
    description: string
}

export const DATABASE_ENGINES: Record<
    DatabaseEngine,
    DatabaseEngineDefinition
> = {

    mysql: {
        id: 'mysql',
        name: 'MySQL',
        defaultPort: 3306,
        defaultUsername: 'root',
        description: 'MySQL relational database'
    },

    mariadb: {
        id: 'mariadb',
        name: 'MariaDB',
        defaultPort: 3306,
        defaultUsername: 'root',
        description: 'MariaDB relational database'
    },

    postgresql: {
        id: 'postgresql',
        name: 'PostgreSQL',
        defaultPort: 5432,
        defaultUsername: 'postgres',
        description: 'PostgreSQL relational database'
    },

    sqlite: {
        id: 'sqlite',
        name: 'SQLite',
        defaultPort: 0,
        defaultUsername: '',
        description: 'Local file-based database'
    },

    sqlserver: {
        id: 'sqlserver',
        name: 'SQL Server',
        defaultPort: 1433,
        defaultUsername: 'sa',
        description: 'Microsoft SQL Server'
    },

    oracle: {
        id: 'oracle',
        name: 'Oracle',
        defaultPort: 1521,
        defaultUsername: '',
        description: 'Oracle relational database'
    }
}

export const DEFAULT_CONNECTION_TIMEOUT = 10

export const DEFAULT_QUERY_TIMEOUT = 30

export const DEFAULT_PAGE_SIZE = 1000

export const MAX_PAGE_SIZE = 10000

export const DEFAULT_SSL_CONFIG: SSLConfig = {
    enabled: false,
    rejectUnauthorized: true
}

export const MYSQL_SYSTEM_DATABASES = [
    'information_schema',
    'performance_schema',
    'mysql',
    'sys'
] as const

export const DATABASE_TIMEOUT_LIMITS = {
    connection: {
        min: 1,
        max: 300
    },

    query: {
        min: 1,
        max: 3600
    }
} as const
import type {
    SupportedEngine,
    ConnectionFormValues,
    ConnectionFormSection
} from '../types/connection-form.types'

export const CONNECTION_ENGINES = [

    {
        id: 'mysql',
        name: 'MySQL',
        description: 'MySQL Database Server',
        defaultPort: '3306',
        color: '#00758f'
    },

    {
        id: 'mariadb',
        name: 'MariaDB',
        description: 'MariaDB Database Server',
        defaultPort: '3306',
        color: '#c0765a'
    }

] as const

export const CONNECTION_SECTIONS: {
    id: ConnectionFormSection
    label: string
}[] = [

    {
        id: 'general',
        label: 'General'
    },

    {
        id: 'advanced',
        label: 'Advanced'
    },

    {
        id: 'ssl',
        label: 'SSL'
    }
]

export function createDefaultConnectionForm(
    engine: SupportedEngine = 'mysql'
): ConnectionFormValues {

    return {

        engine,

        name: engine === 'mysql'
            ? 'Local MySQL'
            : 'Local MariaDB',

        host: '127.0.0.1',

        port: '3306',

        username: 'root',

        password: '',

        savePassword: false,

        database: '',

        connectionTimeout: '10',

        queryTimeout: '30',

        sslEnabled: false,

        sslCA: '',

        sslCert: '',

        sslKey: ''
    }
}
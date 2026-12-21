export type {
    DatabaseDriver
} from './drivers/database.driver'

export {
    MySQLDriver
} from './drivers/mysql/mysql.driver'

export {
    DatabaseError,
    normalizeDatabaseError
} from './errors/database.error'

export type {
    DatabaseErrorCode
} from './errors/database.error'

export {
    DriverRegistry,
    driverRegistry
} from './registry/driver.registry'

export type {
    DriverFactory
} from './registry/driver.registry'

export {
    validateConnectionConfig
} from './utils/connection.validator'

export {
    registerDatabaseDrivers
} from './register-drivers'

export {
    ConnectionManager,
    connectionManager
} from './managers/connection.manager'

export type {
    ManagedConnection,
    ManagedConnectionInfo,
    ConnectionManagerOptions,
    ConnectionManagerStats,
    ConnectionStatusListener
} from './managers/connection.manager.types'

export {
    CredentialService,
    credentialService
} from './services/credential.service'

export {
    ConnectionRepository,
    connectionRepository
} from './repositories/connection.repository'

export {
    ConnectionProfileService,
    connectionProfileService
} from './services/connection-profile.service'
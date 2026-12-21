import {
    driverRegistry
} from './registry/driver.registry'

import {
    MySQLDriver
} from './drivers/mysql/mysql.driver'

export function registerDatabaseDrivers(): void {

    if (!driverRegistry.has('mysql')) {

        driverRegistry.register(

            'mysql',

            () => new MySQLDriver('mysql')
        )
    }

    if (!driverRegistry.has('mariadb')) {

        driverRegistry.register(

            'mariadb',

            () => new MySQLDriver('mariadb')
        )
    }
}
import type {
    DatabaseEngine
} from '../../../shared/types/database.types'

import type {
    DatabaseDriver
} from '../drivers/database.driver'

import {
    DatabaseError
} from '../errors/database.error'

export type DriverFactory = () => DatabaseDriver

export class DriverRegistry {

    private readonly factories = new Map<
        DatabaseEngine,
        DriverFactory
    >()

    register(
        engine: DatabaseEngine,
        factory: DriverFactory
    ): void {

        if (this.factories.has(engine)) {

            throw new Error(
                `Driver already registered: ${engine}`
            )
        }

        this.factories.set(
            engine,
            factory
        )
    }

    unregister(
        engine: DatabaseEngine
    ): boolean {

        return this.factories.delete(engine)
    }

    has(
        engine: DatabaseEngine
    ): boolean {

        return this.factories.has(engine)
    }

    create(
        engine: DatabaseEngine
    ): DatabaseDriver {

        const factory = this.factories.get(engine)

        if (!factory) {

            throw new DatabaseError(
                'UNSUPPORTED_ENGINE',
                `Database engine is not supported: ${engine}`
            )
        }

        const driver = factory()

        if (driver.engine !== engine) {

            throw new DatabaseError(
                'INVALID_CONFIGURATION',
                'Database driver engine mismatch.'
            )
        }

        return driver
    }

    getSupportedEngines(): DatabaseEngine[] {

        return Array.from(
            this.factories.keys()
        )
    }
}

export const driverRegistry = new DriverRegistry()
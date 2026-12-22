import type { ConnectionEnvironment, ConnectionProtectionPolicy } from '../types/connection-protection.types'

export const CONNECTION_ENVIRONMENTS: readonly ConnectionEnvironment[] = Object.freeze([
    'unclassified', 'development', 'testing', 'staging', 'production'
])

export function isConnectionEnvironment(value: unknown): value is ConnectionEnvironment {
    return CONNECTION_ENVIRONMENTS.some(environment => environment === value)
}

/** Only absent legacy values default to unclassified; malformed values fail closed. */
export function resolveConnectionProtection(value: unknown): ConnectionProtectionPolicy {
    const environment = value === undefined ? 'unclassified' : value
    if (!isConnectionEnvironment(environment)) {
        throw new Error('Invalid connection environment.')
    }
    return {
        environment,
        readOnly: environment === 'production',
        requireEnhancedReview: environment === 'production' || environment === 'staging'
    }
}

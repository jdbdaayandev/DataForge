export type ConnectionEnvironment = 'unclassified' | 'development' | 'testing' | 'staging' | 'production'

/** Classification is independent of credentials and connection names. */
export interface ConnectionProtectionPolicy {
    environment: ConnectionEnvironment
    readOnly: boolean
    requireEnhancedReview: boolean
}

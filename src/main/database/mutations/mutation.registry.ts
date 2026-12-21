import type {
    MutationRequestIdentity,
    MutationTrackingRecord,
    MutationTrackingError
} from '../../../shared/types/mutation-tracking.types'

import type {
    MutationResult
} from '../../../shared/types/mutation.types'

import type {
    MutationRegistryResolution,
    MutationRegistryStats
} from './mutation-registry.types'

import {
    MutationError
} from './mutation.error'

// =========================================
// Configuration
// =========================================

const MAX_TRACKED_REQUESTS = 10000

const REQUEST_ID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

const FINGERPRINT_PATTERN =
    /^[0-9a-f]{64}$/

// =========================================
// Mutation request registry
// =========================================

export class MutationRegistry {

    private readonly records =
        new Map<string, MutationTrackingRecord>()

    // =====================================
    // Validate request identity
    // =====================================

    private validateIdentity(
        identity: MutationRequestIdentity
    ): void {

        if (
            typeof identity.requestId !== 'string' ||
            !REQUEST_ID_PATTERN.test(
                identity.requestId
            )
        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Invalid mutation request identifier.'
            )
        }

        if (
            typeof identity.connectionId !== 'string' ||
            !identity.connectionId.trim() ||
            identity.connectionId.length > 255 ||
            identity.connectionId.includes('\0')
        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Invalid mutation connection identifier.'
            )
        }

        if (
            !Number.isSafeInteger(
                identity.expectedConnectedAt
            ) ||
            identity.expectedConnectedAt <= 0
        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Invalid mutation session identifier.'
            )
        }

        if (
            typeof identity.fingerprint !== 'string' ||
            !FINGERPRINT_PATTERN.test(
                identity.fingerprint
            )
        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Invalid mutation request fingerprint.'
            )
        }
    }

    // =====================================
    // Compare request identities
    // =====================================

    private identitiesMatch(

        existing: MutationRequestIdentity,

        incoming: MutationRequestIdentity

    ): boolean {

        return (

            existing.requestId ===
                incoming.requestId &&

            existing.connectionId ===
                incoming.connectionId &&

            existing.expectedConnectedAt ===
                incoming.expectedConnectedAt &&

            existing.fingerprint ===
                incoming.fingerprint
        )
    }

    // =====================================
    // Require existing record
    // =====================================

    private requireRecord(
        requestId: string
    ): MutationTrackingRecord {

        const record =
            this.records.get(requestId)

        if (!record) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Mutation request is not registered.'
            )
        }

        return record
    }

    // =====================================
    // Register new request
    // =====================================

    register(
        identity: MutationRequestIdentity
    ): MutationTrackingRecord {

        this.validateIdentity(identity)

        if (
            this.records.has(
                identity.requestId
            )
        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Mutation request is already registered.'
            )
        }

        if (
            this.records.size >=
                MAX_TRACKED_REQUESTS
        ) {

            throw new MutationError(
                'TRANSACTION_FAILED',
                'The mutation request registry has reached its capacity.'
            )
        }

        const now = Date.now()

        const record: MutationTrackingRecord = {

            ...identity,

            status: 'pending',

            createdAt: now,

            updatedAt: now,

            result: null,

            error: null
        }

        this.records.set(

            record.requestId,

            record
        )

        return structuredClone(record)
    }

    // =====================================
    // Mark request as executing
    // =====================================

    markExecuting(
        requestId: string
    ): void {

        const record =
            this.requireRecord(requestId)

        if (record.status !== 'pending') {

            throw new MutationError(
                'INVALID_MUTATION',
                'Only pending mutation requests may execute.'
            )
        }

        this.records.set(requestId, {

            ...record,

            status: 'executing',

            updatedAt: Date.now(),

            result: null,

            error: null
        })
    }

    // =====================================
    // Store confirmed transaction result
    // =====================================

    markCommitted(

        requestId: string,

        result: MutationResult

    ): void {

        const record =
            this.requireRecord(requestId)

        if (record.status !== 'executing') {

            throw new MutationError(
                'INVALID_MUTATION',
                'The mutation request is not executing.'
            )
        }

        if (result.committed !== true) {

            throw new MutationError(
                'COMMIT_UNKNOWN',
                'The transaction commit was not confirmed.'
            )
        }

        this.records.set(requestId, {

            ...record,

            status: 'committed',

            updatedAt: Date.now(),

            result: structuredClone(result),

            error: null
        })
    }

    // =====================================
    // Store confirmed transaction failure
    // =====================================

    markFailed(

        requestId: string,

        error: MutationTrackingError

    ): void {

        const record =
            this.requireRecord(requestId)

        if (

            record.status !== 'pending' &&

            record.status !== 'executing'

        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Cannot change a finalized mutation request.'
            )
        }

        if (

            error.requiresVerification ||

            error.code === 'COMMIT_UNKNOWN' ||

            error.code === 'ROLLBACK_FAILED'

        ) {

            this.markVerificationRequired(
                requestId,
                error
            )

            return
        }

        this.records.set(requestId, {

            ...record,

            status: 'failed',

            updatedAt: Date.now(),

            result: null,

            error: structuredClone({

                ...error,

                requiresVerification: false
            })
        })
    }

    // =====================================
    // Store uncertain transaction outcome
    // =====================================

    markVerificationRequired(

        requestId: string,

        error: MutationTrackingError

    ): void {

        const record =
            this.requireRecord(requestId)

        if (

            record.status !== 'pending' &&

            record.status !== 'executing'

        ) {

            throw new MutationError(
                'INVALID_MUTATION',
                'Cannot change a finalized mutation request.'
            )
        }

        this.records.set(requestId, {

            ...record,

            status: 'verification-required',

            updatedAt: Date.now(),

            result: null,

            error: structuredClone({

                ...error,

                requiresVerification: true
            })
        })
    }

    // =====================================
    // Resolve incoming mutation request
    // =====================================

    resolve(
        identity: MutationRequestIdentity
    ): MutationRegistryResolution {

        this.validateIdentity(identity)

        const existing =
            this.records.get(
                identity.requestId
            )

        // ---------------------------------
        // New request
        // ---------------------------------

        if (!existing) {

            return {

                action: 'execute',

                record: this.register(identity)
            }
        }

        // ---------------------------------
        // Request identity mismatch
        // ---------------------------------

        if (
            !this.identitiesMatch(
                existing,
                identity
            )
        ) {

            return {

                action: 'reject',

                error: {

                    code: 'INVALID_MUTATION',

                    message:
                        'The mutation request identifier belongs to a different request.',

                    requiresVerification: false
                }
            }
        }

        // ---------------------------------
        // Resolve existing request
        // ---------------------------------

        switch (existing.status) {

            case 'committed':

                return {

                    action: 'return-result',

                    result: structuredClone(
                        existing.result
                    )
                }

            case 'failed':

                return {

                    action: 'reject',

                    error: structuredClone(
                        existing.error
                    )
                }

            case 'verification-required':

                return {

                    action: 'reject',

                    error: structuredClone(
                        existing.error
                    )
                }

            case 'pending':

            case 'executing':

                return {

                    action: 'reject',

                    error: {

                        code: 'COMMIT_UNKNOWN',

                        message:
                            'This mutation request is already registered or executing. Its outcome must be resolved before retrying.',

                        requiresVerification: true
                    }
                }
        }
    }

    // =====================================
    // Retrieve mutation record
    // =====================================

    get(
        requestId: string
    ): MutationTrackingRecord | null {

        const record =
            this.records.get(requestId)

        return record

            ? structuredClone(record)

            : null
    }

    // =====================================
    // Check request existence
    // =====================================

    has(
        requestId: string
    ): boolean {

        return this.records.has(requestId)
    }

    // =====================================
    // Check active mutations
    // =====================================

    hasActiveRequests(): boolean {

        for (const record of this.records.values()) {

            if (

                record.status === 'pending' ||

                record.status === 'executing'

            ) {
                return true
            }
        }

        return false
    }

    // =====================================
    // Retrieve unresolved requests
    // =====================================

    getUnresolvedRequests():
        MutationTrackingRecord[] {

        return Array.from(
            this.records.values()
        )

            .filter(record =>

                record.status === 'pending' ||

                record.status === 'executing' ||

                record.status ===
                    'verification-required'
            )

            .map(record =>
                structuredClone(record)
            )
    }

    // =====================================
    // Registry statistics
    // =====================================

    getStats(): MutationRegistryStats {

        const stats: MutationRegistryStats = {

            total: this.records.size,

            pending: 0,

            executing: 0,

            committed: 0,

            failed: 0,

            verificationRequired: 0
        }

        for (const record of this.records.values()) {

            switch (record.status) {

                case 'pending':
                    stats.pending++
                    break

                case 'executing':
                    stats.executing++
                    break

                case 'committed':
                    stats.committed++
                    break

                case 'failed':
                    stats.failed++
                    break

                case 'verification-required':
                    stats.verificationRequired++
                    break
            }
        }

        return stats
    }
}

// =========================================
// Singleton registry
// =========================================

export const mutationRegistry =
    new MutationRegistry()
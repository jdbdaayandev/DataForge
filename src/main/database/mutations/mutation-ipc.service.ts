import type {
    MutationResponse
} from '../../../shared/types/mutation-api.types'

import type {
    MutationRequestIdentity,
    MutationTrackingError
} from '../../../shared/types/mutation-tracking.types'

import type {
    MutationResult
} from '../../../shared/types/mutation.types'

import {
    connectionManager
} from '../managers/connection.manager'

import {
    validateMutationArguments
} from './mutation-ipc.validator'

import {
    mutationSuccess,
    mutationFailure
} from './mutation.response'

import {
    mutationGuard
} from './mutation.guard'

import {
    mutationRegistry
} from './mutation.registry'

import {
    createMutationFingerprint
} from './mutation-fingerprint'

// =========================================
// Mutation write protection
// =========================================

// Explicit opt-in for a disposable test database only.
const MUTATION_TEST_DATABASE = process.env.VITE_DATAFORGE_MUTATION_TEST_DATABASE?.trim()

// =========================================
// Create verification failure
// =========================================

function verificationFailure(
    message: string
): MutationTrackingError {

    return {

        code: 'COMMIT_UNKNOWN',

        message,

        requiresVerification: true
    }
}

// =========================================
// Handle mutation save
// =========================================

export async function handleMutationSave(

    connectionId: unknown,

    request: unknown,

    expectedConnectedAt: unknown,

    requestId: unknown

): Promise<MutationResponse> {

    let activeConnectionId:
        string | null = null

    let activeRequestId:
        string | null = null

    let guardToken:
        symbol | null = null

    let requestRegistered = false

    let executionStarted = false

    let committedResult:
        MutationResult | null = null

    try {

        // =================================
        // 1. Validate incoming arguments
        // =================================

        const validated =
            validateMutationArguments(

                connectionId,

                request,

                expectedConnectedAt,

                requestId
            )

        activeConnectionId =
            validated.connectionId

        activeRequestId =
            validated.requestId

        // =================================
        // 2. Generate request fingerprint
        // =================================

        const fingerprint =
            createMutationFingerprint(

                validated.connectionId,

                validated.expectedConnectedAt,

                validated.request
            )

        const identity: MutationRequestIdentity = {

            requestId:
                validated.requestId,

            connectionId:
                validated.connectionId,

            expectedConnectedAt:
                validated.expectedConnectedAt,

            fingerprint
        }

        // =================================
        // 3. Backend write protection
        // =================================

        if (

            (!MUTATION_TEST_DATABASE ||
                validated.request.table.databaseName !== MUTATION_TEST_DATABASE) &&

            !mutationRegistry.has(
                validated.requestId
            )

        ) {

            return {

                success: false,

                error: {

                    code: 'PERMISSION_DENIED',

                    message:
                        'Data Grid writes are restricted to the explicitly configured test database.',

                    requiresVerification: false
                }
            }
        }

        // =================================
        // 4. Resolve request identity
        // =================================

        const resolution =
            mutationRegistry.resolve(identity)

        // ---------------------------------
        // Previously committed request
        // ---------------------------------

        if (
            resolution.action ===
                'return-result'
        ) {

            return mutationSuccess(
                resolution.result
            )
        }

        // ---------------------------------
        // Previously rejected request
        // ---------------------------------

        if (
            resolution.action === 'reject'
        ) {

            return {

                success: false,

                error: resolution.error
            }
        }

        // This invocation owns the newly
        // registered request.

        requestRegistered = true

        // =================================
        // 5. Acquire connection guard
        // =================================

        guardToken =
            mutationGuard.acquire(
                validated.connectionId
            )

        // =================================
        // 6. Mark request as executing
        // =================================

        mutationRegistry.markExecuting(
            validated.requestId
        )

        executionStarted = true

        // =================================
        // 7. Execute database transaction
        // =================================

        const result =
            await connectionManager.saveMutations(

                validated.connectionId,

                validated.request,

                validated.expectedConnectedAt
            )

        // =================================
        // 8. Verify confirmed commit
        // =================================

        if (result.committed !== true) {

            const error =
                verificationFailure(
                    'The database transaction commit could not be confirmed.'
                )

            mutationGuard.block(

                validated.connectionId,

                error.message
            )

            mutationRegistry.markVerificationRequired(

                validated.requestId,

                error
            )

            return {

                success: false,

                error
            }
        }

        committedResult = result

        // =================================
        // 9. Store confirmed result
        // =================================

        mutationRegistry.markCommitted(

            validated.requestId,

            result
        )

        // =================================
        // 10. Return transaction result
        // =================================

        return mutationSuccess(result)

    } catch (error) {

        // =================================
        // Handle post-commit failure
        // =================================

        if (committedResult !== null) {

            const failure =
                verificationFailure(
                    'The transaction committed, but its result could not be safely recorded. Verification is required.'
                )

            if (activeConnectionId) {

                mutationGuard.block(

                    activeConnectionId,

                    failure.message
                )
            }

            if (
                requestRegistered &&
                activeRequestId
            ) {

                const record =
                    mutationRegistry.get(
                        activeRequestId
                    )

                if (
                    record?.status === 'committed'
                ) {

                    return mutationSuccess(
                        record.result
                    )
                }

                if (
                    record?.status === 'pending' ||
                    record?.status === 'executing'
                ) {

                    mutationRegistry.markVerificationRequired(

                        activeRequestId,

                        failure
                    )
                }
            }

            return {

                success: false,

                error: failure
            }
        }

        // =================================
        // Normalize transaction failure
        // =================================

        const response =
            mutationFailure(error)

        if (response.success) {
            return response
        }

        const failure: MutationTrackingError = {

            ...response.error
        }

        // =================================
        // Record failed request
        // =================================

        if (
            requestRegistered &&
            activeRequestId
        ) {

            const record =
                mutationRegistry.get(
                    activeRequestId
                )

            if (
                record?.status === 'pending' ||
                record?.status === 'executing'
            ) {

                if (failure.requiresVerification) {

                    mutationRegistry.markVerificationRequired(

                        activeRequestId,

                        failure
                    )

                } else {

                    mutationRegistry.markFailed(

                        activeRequestId,

                        failure
                    )
                }
            }
        }

        // =================================
        // Block unresolved transactions
        // =================================

        if (

            activeConnectionId &&

            executionStarted &&

            failure.requiresVerification

        ) {

            mutationGuard.block(

                activeConnectionId,

                failure.message
            )
        }

        return {

            success: false,

            error: failure
        }

    } finally {

        // =================================
        // Release owned connection guard
        // =================================

        if (
            activeConnectionId &&
            guardToken !== null
        ) {

            mutationGuard.release(

                activeConnectionId,

                guardToken
            )
        }
    }
}
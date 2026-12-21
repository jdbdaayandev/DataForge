import type {
    MutationResponse
} from '../../../shared/types/mutation-api.types'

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

// =========================================
// Handle mutation save request
// =========================================

export async function handleMutationSave(

    connectionId: unknown,

    request: unknown,

    expectedConnectedAt: unknown

): Promise<MutationResponse> {

    let activeConnectionId: string | null = null

    let lockToken: symbol | null = null

    try {

        // ---------------------------------
        // 1. Validate incoming arguments
        // ---------------------------------

        const validated =
            validateMutationArguments(
                connectionId,
                request,
                expectedConnectedAt
            )

        // ---------------------------------
        // 2. Acquire backend mutation lock
        // ---------------------------------

        activeConnectionId =
            validated.connectionId

        lockToken = mutationGuard.acquire(
            activeConnectionId
        )

        // ---------------------------------
        // 3. Execute mutation transaction
        // ---------------------------------

        const result =
            await connectionManager.saveMutations(
                validated.connectionId,
                validated.request,
                validated.expectedConnectedAt
            )

        // ---------------------------------
        // 4. Return confirmed success
        // ---------------------------------

        return mutationSuccess(result)

    } catch (error) {

        // ---------------------------------
        // 5. Normalize mutation failure
        // ---------------------------------

        const response =
            mutationFailure(error)

        // ---------------------------------
        // 6. Block uncertain transactions
        // ---------------------------------

        if (
            activeConnectionId !== null &&
            lockToken !== null &&
            !response.success &&
            response.error.requiresVerification
        ) {

            mutationGuard.block(
                activeConnectionId,
                response.error.message
            )
        }

        return response

    } finally {

        // ---------------------------------
        // 7. Release backend mutation lock
        // ---------------------------------

        if (
            activeConnectionId !== null &&
            lockToken !== null
        ) {

            mutationGuard.release(
                activeConnectionId,
                lockToken
            )
        }
    }
}
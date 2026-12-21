import type {
    MutationResponse
} from '@shared/types/mutation-api.types'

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

export async function handleMutationSave(
    connectionId: unknown,
    request: unknown,
    expectedConnectedAt: unknown
): Promise<MutationResponse> {

    try {

        const validated =
            validateMutationArguments(
                connectionId,
                request,
                expectedConnectedAt
            )

        const result =
            await connectionManager.saveMutations(
                validated.connectionId,
                validated.request,
                validated.expectedConnectedAt
            )

        return mutationSuccess(result)

    } catch (error) {

        return mutationFailure(error)
    }
}
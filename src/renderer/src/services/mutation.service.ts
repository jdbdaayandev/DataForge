import type {
    MutationRequest,
    MutationResult
} from '@shared/types/mutation.types'

import type {
    MutationResponse
} from '@shared/types/mutation-api.types'

import {
    MutationClientError
} from './mutation-client.error'

async function save(
    connectionId: string,
    request: MutationRequest,
    expectedConnectedAt: number
): Promise<MutationResult> {

    if (
        !Number.isSafeInteger(expectedConnectedAt) ||
        expectedConnectedAt <= 0
    ) {
        throw new MutationClientError({
            code: 'INVALID_MUTATION',

            message:
                'The database session is invalid. Refresh the table before saving.',

            requiresVerification: false
        })
    }

    const api = window.dataforge?.database

    if (!api?.data?.save) {
        throw new MutationClientError({
            code: 'TRANSACTION_FAILED',

            message:
                'The database mutation API is unavailable.',

            requiresVerification: false
        })
    }

    let response: MutationResponse

    try {

        response = await api.data.save(
            connectionId,
            request,
            expectedConnectedAt
        )

    } catch {

        throw new MutationClientError({
            code: 'COMMIT_UNKNOWN',

            message:
                'Communication with the database process was interrupted. Verify the records before retrying.',

            requiresVerification: true
        })
    }

    if (!response.success) {

        throw new MutationClientError(
            response.error
        )
    }

    return response.data
}

export const mutationService = {
    save
}
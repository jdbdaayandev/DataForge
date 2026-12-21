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

import {
    isValidMutationRequestId
} from '../features/data-grid/utils/mutation-request-id.utils'

// =========================================
// Save database mutations
// =========================================

async function save(

    connectionId: string,

    request: MutationRequest,

    expectedConnectedAt: number,

    requestId: string

): Promise<MutationResult> {

    // =====================================
    // Validate session identifier
    // =====================================

    if (

        !Number.isSafeInteger(
            expectedConnectedAt
        ) ||

        expectedConnectedAt <= 0

    ) {

        throw new MutationClientError({

            code: 'INVALID_MUTATION',

            message:
                'Invalid database session identifier.',

            requiresVerification: false
        })
    }

    // =====================================
    // Validate request identifier
    // =====================================

    if (
        !isValidMutationRequestId(
            requestId
        )
    ) {

        throw new MutationClientError({

            code: 'INVALID_MUTATION',

            message:
                'Invalid mutation request identifier.',

            requiresVerification: false
        })
    }

    // =====================================
    // Resolve preload API
    // =====================================

    const api =
        window.dataforge?.database

    if (
        typeof api?.data?.save !== 'function'
    ) {

        throw new MutationClientError({

            code: 'TRANSACTION_FAILED',

            message:
                'The database mutation API is unavailable.',

            requiresVerification: false
        })
    }

    // =====================================
    // Execute mutation request
    // =====================================

    let response: MutationResponse

    try {

        response = await api.data.save(

            connectionId,

            request,

            expectedConnectedAt,

            requestId
        )

    } catch {

        // The request may have reached the
        // main process before IPC failed.

        throw new MutationClientError({

            code: 'COMMIT_UNKNOWN',

            message:
                'Communication with the database process was interrupted. The transaction outcome must be verified.',

            requiresVerification: true
        })
    }

    // =====================================
    // Validate response envelope
    // =====================================

    if (

        !response ||

        typeof response !== 'object' ||

        (
            response.success !== true &&
            response.success !== false
        )

    ) {

        throw new MutationClientError({

            code: 'COMMIT_UNKNOWN',

            message:
                'The database process returned an invalid mutation response.',

            requiresVerification: true
        })
    }

    // =====================================
    // Handle transaction failure
    // =====================================

    if (!response.success) {

        if (

            !response.error ||

            typeof response.error.message !== 'string' ||

            typeof response.error.requiresVerification !== 'boolean'

        ) {

            throw new MutationClientError({

                code: 'COMMIT_UNKNOWN',

                message:
                    'The database process returned an invalid transaction error.',

                requiresVerification: true
            })
        }

        throw new MutationClientError({

            ...response.error,

            requiresVerification:

                response.error.requiresVerification ||

                response.error.code === 'COMMIT_UNKNOWN' ||

                response.error.code === 'ROLLBACK_FAILED'
        })
    }

    // =====================================
    // Verify confirmed transaction commit
    // =====================================

    if (
        response.data?.committed !== true
    ) {

        throw new MutationClientError({

            code: 'COMMIT_UNKNOWN',

            message:
                'The database did not confirm the transaction commit.',

            requiresVerification: true
        })
    }

    return response.data
}

// =========================================
// Export mutation service
// =========================================

export const mutationService = {

    save
}
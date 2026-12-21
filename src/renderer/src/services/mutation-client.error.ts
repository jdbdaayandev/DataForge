import type {
    MutationFailure
} from '@shared/types/mutation-api.types'

import type {
    MutationErrorCode
} from '@shared/types/mutation.types'

export class MutationClientError extends Error {

    readonly code: MutationErrorCode

    readonly operationId?: string

    readonly requiresVerification: boolean

    constructor(error: MutationFailure) {

        super(error.message)

        this.name = 'MutationClientError'

        this.code = error.code

        this.operationId = error.operationId

        this.requiresVerification =
            error.requiresVerification
    }
}
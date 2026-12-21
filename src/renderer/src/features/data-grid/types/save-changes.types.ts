import type {
    MutationRequest,
    MutationResult
} from '@shared/types/mutation.types'

export type SaveChangesStatus =
    | 'idle'
    | 'confirming'
    | 'saving'
    | 'failed'
    | 'verification-required'
    | 'success'

export interface SaveChangesContext {

    connectionId: string

    connectedAt: number

    requestKey: string
}

export interface SaveChangesDraft
    extends SaveChangesContext {

    request: MutationRequest
}

export interface SaveChangesState {

    status: SaveChangesStatus

    draft: SaveChangesDraft | null

    error: string | null

    result: MutationResult | null

    requiresVerification: boolean
}

export interface UseSaveChangesOptions {

    tabId: string

    getCurrentContext:
        () => SaveChangesContext | null

    onSuccess:
        (result: MutationResult) => void
}
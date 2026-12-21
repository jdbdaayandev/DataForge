// =========================================
// Draft generation status
// =========================================

export type DraftGenerationStatus =

    | 'active'

    | 'saving'

    | 'committed'

    | 'reconciled'

    | 'verification-required'

// =========================================
// Draft generation
// =========================================

export interface DraftGeneration {

    readonly id: string

    readonly tabId: string

    readonly requestKey: string

    readonly snapshotId: string

    readonly connectionId: string

    readonly connectedAt: number

    readonly createdAt: number

    status: DraftGenerationStatus

    requestId: string | null

    committedAt: number | null

    reconciledAt: number | null
}

// =========================================
// Draft generation input
// =========================================

export interface CreateDraftGenerationInput {

    tabId: string

    requestKey: string

    snapshotId: string

    connectionId: string

    connectedAt: number
}
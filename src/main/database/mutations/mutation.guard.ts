import {
    MutationError
} from './mutation.error'

interface ActiveMutation {
    token: symbol
    startedAt: number
}

interface BlockedMutation {
    reason: string
    blockedAt: number
}

export class MutationGuard {

    private readonly activeMutations =
        new Map<string, ActiveMutation>()

    private readonly blockedMutations =
        new Map<string, BlockedMutation>()

    // =====================================
    // Acquire mutation lock
    // =====================================

    acquire(connectionId: string): symbol {

        const blocked =
            this.blockedMutations.get(connectionId)

        if (blocked) {

            throw new MutationError(
                'COMMIT_UNKNOWN',
                blocked.reason
            )
        }

        if (this.activeMutations.has(connectionId)) {

            throw new MutationError(
                'TRANSACTION_FAILED',
                'Another save operation is already running on this connection.'
            )
        }

        const token = Symbol(connectionId)

        this.activeMutations.set(connectionId, {
            token,
            startedAt: Date.now()
        })

        return token
    }

    // =====================================
    // Release mutation lock
    // =====================================

    release(
        connectionId: string,
        token: symbol
    ): void {

        const active =
            this.activeMutations.get(connectionId)

        if (!active || active.token !== token) {
            return
        }

        this.activeMutations.delete(connectionId)
    }

    // =====================================
    // Block uncertain transactions
    // =====================================

    block(
        connectionId: string,
        reason: string
    ): void {

        this.blockedMutations.set(connectionId, {
            reason,
            blockedAt: Date.now()
        })
    }

    // =====================================
    // Check active mutation
    // =====================================

    isActive(connectionId: string): boolean {

        return this.activeMutations.has(
            connectionId
        )
    }

    // =====================================
    // Check blocked connection
    // =====================================

    isBlocked(connectionId: string): boolean {

        return this.blockedMutations.has(
            connectionId
        )
    }

    // =====================================
    // Get blocked reason
    // =====================================

    getBlockedReason(
        connectionId: string
    ): string | null {

        return this.blockedMutations.get(
            connectionId
        )?.reason ?? null
    }

    // =====================================
    // Check global mutation activity
    // =====================================

    hasActiveMutations(): boolean {

        return this.activeMutations.size > 0
    }

    // =====================================
    // Get active connections
    // =====================================

    getActiveConnections(): string[] {

        return [...this.activeMutations.keys()]
    }

    // =====================================
    // Get active mutation duration
    // =====================================

    getActiveDuration(
        connectionId: string
    ): number | null {

        const active =
            this.activeMutations.get(connectionId)

        if (!active) {
            return null
        }

        return Date.now() - active.startedAt
    }
}

export const mutationGuard =
    new MutationGuard()
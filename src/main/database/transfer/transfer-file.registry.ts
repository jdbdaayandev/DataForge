import { randomUUID } from 'node:crypto'
import type { TransferDirection, TransferFormat } from '../../../shared/types/data-transfer.types'

export interface TransferFileGrant {
    owner: number
    path: string
    direction: TransferDirection
    format: TransferFormat
    expiresAt: number
}

const grants = new Map<string, TransferFileGrant>()
const TTL = 30 * 60 * 1000
const MAX_PER_OWNER = 32

function prune(): void {
    for (const [token, grant] of grants) {
        if (grant.expiresAt <= Date.now()) grants.delete(token)
    }
}

export function grantTransferFile(grant: Omit<TransferFileGrant, 'expiresAt'>): string {
    prune()
    if ([...grants.values()].filter(item => item.owner === grant.owner).length >= MAX_PER_OWNER) {
        throw new Error('Too many selected files. Release unused selections first.')
    }
    const token = randomUUID()
    grants.set(token, { ...grant, expiresAt: Date.now() + TTL })
    return token
}

// Main-process only. Future engines must revalidate the file at time of use.
export function resolveTransferFile(owner: number, token: string, direction: TransferDirection, format: TransferFormat): TransferFileGrant {
    prune()
    const grant = grants.get(token)
    if (!grant || grant.owner !== owner || grant.direction !== direction || grant.format !== format) {
        throw new Error('Invalid or expired file selection. Select the file again.')
    }
    return { ...grant }
}

export function releaseTransferFile(owner: number, token: string): void {
    if (grants.get(token)?.owner === owner) grants.delete(token)
}

export function releaseOwnerTransferFiles(owner: number): void {
    for (const [token, grant] of grants) {
        if (grant.owner === owner) grants.delete(token)
    }
}

import { app } from 'electron'
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { resolveConnectionProtection } from '@shared/utils/connection-protection.utils'
import type { ConnectionEnvironment, ConnectionProtectionPolicy } from '@shared/types/connection-protection.types'

function load(): Map<string, ConnectionEnvironment> {
    const path = join(app.getPath('userData'), 'connection-protection.json')
    let raw: string
    try { raw = readFileSync(path, 'utf8') }
    catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Map()
        throw error
    }
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) throw new Error('Invalid connection protection storage.')
    const result = new Map<string, ConnectionEnvironment>()
    for (const entry of data) {
        if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== 'string' || entry[1] === undefined || result.has(entry[0])) throw new Error('Invalid connection protection entry.')
        result.set(entry[0], resolveConnectionProtection(entry[1]).environment)
    }
    return result
}

export function getConnectionPolicy(id: string): ConnectionProtectionPolicy {
    return resolveConnectionProtection(load().get(id))
}

export function setConnectionPolicy(id: string, value: unknown): ConnectionProtectionPolicy {
    if (value === undefined) throw new Error('Environment is required.')
    const policy = resolveConnectionProtection(value)
    const data = load()
    data.set(id, policy.environment)
    const directory = app.getPath('userData')
    mkdirSync(directory, { recursive: true })
    const path = join(directory, 'connection-protection.json')
    writeFileSync(`${path}.tmp`, JSON.stringify([...data]), { encoding: 'utf8', mode: 0o600 })
    renameSync(`${path}.tmp`, path)
    return policy
}

export function assertConnectionOperation(id: string, kind: 'query' | 'legacy' | 'mutation' | 'manual' | 'explain' | 'preview', reviewed = false): void {
    const policy = getConnectionPolicy(id)
    if (policy.readOnly) throw new Error('Production protection: SQL execution and mutations are disabled. Use the read-only object explorer and data grid.')
    if (policy.requireEnhancedReview && (kind === 'legacy' || kind === 'mutation' || kind === 'manual' || (kind === 'query' && !reviewed))) {
        throw new Error('Staging protection: explicit Guardian review is required. This operation is unavailable without review.')
    }
}

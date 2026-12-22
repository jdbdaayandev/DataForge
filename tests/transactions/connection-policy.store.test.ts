import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const state = vi.hoisted(() => ({ directory: '' }))
vi.mock('electron', () => ({ app: { getPath: () => state.directory } }))
import { getConnectionPolicy, setConnectionPolicy, assertConnectionOperation } from '../../src/main/database/protection/connection-policy.store'

describe('persistent connection protection', () => {
    beforeEach(() => { state.directory = mkdtempSync(join(tmpdir(), 'dataforge-policy-')) })
    afterEach(() => rmSync(state.directory, { recursive: true, force: true }))
    it('defaults legacy profiles to unclassified', () => expect(getConnectionPolicy('a').environment).toBe('unclassified'))
    it('persists independent policies', () => { setConnectionPolicy('a', 'production'); setConnectionPolicy('b', 'staging'); expect(getConnectionPolicy('a').readOnly).toBe(true); expect(getConnectionPolicy('b').environment).toBe('staging') })
    it.each(['query', 'legacy', 'mutation', 'manual', 'explain', 'preview'] as const)('blocks production %s even when reviewed', kind => { setConnectionPolicy('a', 'production'); expect(() => assertConnectionOperation('a', kind, true)).toThrow() })
    it('requires staging review', () => { setConnectionPolicy('a', 'staging'); expect(() => assertConnectionOperation('a', 'query')).toThrow(); expect(() => assertConnectionOperation('a', 'query', true)).not.toThrow() })
    it.each(['legacy', 'mutation', 'manual'] as const)('blocks staging %s', kind => { setConnectionPolicy('a', 'staging'); expect(() => assertConnectionOperation('a', kind, true)).toThrow() })
    it('rejects malformed storage', () => { writeFileSync(join(state.directory, 'connection-protection.json'), '{'); expect(() => assertConnectionOperation('a', 'query', true)).toThrow() })
    it('rejects invalid updates without replacing policy', () => { setConnectionPolicy('a', 'production'); expect(() => setConnectionPolicy('a', null)).toThrow(); expect(getConnectionPolicy('a').readOnly).toBe(true) })
})

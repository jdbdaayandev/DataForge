// Hex encoding avoids dependence on NO_BACKSLASH_ESCAPES or quote modes.
export function sqlLiteral(value: unknown): string {
    if (value === null) return 'NULL'
    if (Buffer.isBuffer(value)) return `X'${value.toString('hex')}'`
    if (typeof value === 'boolean') return value ? '1' : '0'
    if (typeof value === 'bigint') return value.toString()
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
    if (typeof value === 'string') return `CONVERT(X'${Buffer.from(value, 'utf8').toString('hex')}' USING utf8mb4)`
    throw new Error('Unsupported SQL export value type.')
}

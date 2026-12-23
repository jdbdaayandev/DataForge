/** Excel cells are plain values, never formula objects. Reject rather than truncate. */
export function xlsxCell(value: unknown): string | number | boolean | null {
    if (value == null) return null
    if (typeof value === 'boolean') return value
    if (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) < 1e15 && Number(value.toPrecision(15)) === value) return value
    const text = Buffer.isBuffer(value) ? `base64:${value.toString('base64')}`
        : value instanceof Date ? value.toISOString()
        : typeof value === 'object' ? JSON.stringify(value) : String(value)
    if (text.length > 32767) throw new Error('A value exceeds Excel’s 32,767 character cell limit.')
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(text)) throw new Error('A value contains characters unsupported by Excel XML.')
    return text
}

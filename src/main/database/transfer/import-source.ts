import { open } from 'node:fs/promises'
import { resolveTransferFile } from './transfer-file.registry'
import type { ImportSource } from '../../../shared/types/import.types'

export const IMPORT_LIMITS = { bytes: 100 * 1024 * 1024, previewRows: 100, rows: 100_000, columns: 1024 } as const

export function validateImportSource(source: ImportSource): void {
    if (!source || typeof source.fileToken !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(source.fileToken) || !['csv', 'json', 'xlsx'].includes(source.format)) {
        throw new Error('Invalid import source.')
    }
}

// Read only an owner-authorized file, using the same handle for size check and reading.
// Parsers must separately enforce decoded row, column and expansion limits.
export async function readImportSource(owner: number, source: ImportSource): Promise<Buffer> {
    validateImportSource(source)
    const grant = resolveTransferFile(owner, source.fileToken, 'import', source.format)
    const handle = await open(grant.path, 'r')
    try {
        const info = await handle.stat()
        if (!info.isFile() || info.size > IMPORT_LIMITS.bytes) throw new Error('Invalid import file or file exceeds 100 MiB.')
        const data = Buffer.alloc(info.size)
        let offset = 0
        while (offset < data.length) {
            const { bytesRead } = await handle.read(data, offset, data.length - offset, offset)
            if (!bytesRead) throw new Error('Import file changed during reading.')
            offset += bytesRead
        }
        const extra = Buffer.alloc(1)
        if ((await handle.read(extra, 0, 1, offset)).bytesRead || (await handle.stat()).mtimeMs !== info.mtimeMs) throw new Error('Import file changed during reading.')
        return data
    } finally { await handle.close() }
}

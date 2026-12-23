import { inflateRawSync } from 'node:zlib'
import { Workbook } from 'exceljs'
import type { ImportPreview } from '../../../shared/types/import.types'
import { validateCell } from './import-parser'
// Reject ZIP64, encrypted archives and excessive declared expansion before ExcelJS loads.
export function checkXlsxArchive(data: Buffer): void {
    let end = -1
    for (let i = data.length - 22; i >= Math.max(0, data.length - 65557); i--) if (data.readUInt32LE(i) === 0x06054b50 && i + 22 + data.readUInt16LE(i+20) === data.length) { end = i; break }
    if (end < 0 || data.readUInt16LE(end+4) || data.readUInt16LE(end+6)) throw new Error('Invalid Excel archive.')
    const count = data.readUInt16LE(end+10), size = data.readUInt32LE(end+12), start = data.readUInt32LE(end+16)
    if (count > 2000 || start + size !== end) throw new Error('Unsupported Excel archive.')
    let p = start, total = 0
    for (let i=0;i<count;i++) {
        if (p+46>end || data.readUInt32LE(p)!==0x02014b50 || data.readUInt16LE(p+8)&1) throw new Error('Invalid Excel entry.')
        const declared = data.readUInt32LE(p+24), compressed = data.readUInt32LE(p+20), offset = data.readUInt32LE(p+42), method = data.readUInt16LE(p+10)
        if (offset+30>start || data.readUInt32LE(offset)!==0x04034b50 || ![0,8].includes(method)) throw new Error('Invalid Excel entry header.')
        const body=offset+30+data.readUInt16LE(offset+26)+data.readUInt16LE(offset+28)
        if(body+compressed>start || declared>100*1024*1024-total) throw new Error('Excel expansion limit exceeded.')
        const actual=method===0?compressed:inflateRawSync(data.subarray(body,body+compressed),{maxOutputLength:Math.max(1,declared)}).length
        if(actual!==declared) throw new Error('Invalid Excel entry size.')
        total += declared
        if (total > 100*1024*1024) throw new Error('Excel expansion limit exceeded.')
        p += 46 + data.readUInt16LE(p+28)+data.readUInt16LE(p+30)+data.readUInt16LE(p+32)
    }
    if (p!==end) throw new Error('Invalid Excel directory.')
}
export async function parseXlsxImport(data: Buffer): Promise<ImportPreview> {
    checkXlsxArchive(data)
    const workbook = new Workbook()
    await workbook.xlsx.load(data as Parameters<typeof workbook.xlsx.load>[0])
    const sheet = workbook.worksheets[0]
    if (!sheet || sheet.rowCount > 100001 || sheet.columnCount > 1024 || sheet.rowCount * sheet.columnCount > 2000000) throw new Error('Excel sheet exceeds limits or is missing.')
    const width = sheet.columnCount
    const columns = Array.from({length:width},(_,i)=>sheet.getRow(1).getCell(i+1).value).map(v=>typeof v==='string'?v.trim():'')
    if (!columns.length || columns.some(c=>!c) || new Set(columns).size!==columns.length) throw new Error('Excel requires unique text headers.')
    const rows = []
    for(let r=2;r<=sheet.rowCount;r++) rows.push(Array.from({length:width},(_,i)=>{const v=sheet.getRow(r).getCell(i+1).value; return validateCell(v instanceof Date ? v.toISOString() : v ?? null)}))
    return {columns,rows,truncated:false}
}

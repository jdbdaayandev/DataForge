import type { DatabaseCharsetInfo } from '../types/database-charset.types'
export const DATABASE_CHARSETS = {
    utf8mb4: ['utf8mb4_unicode_ci', 'utf8mb4_general_ci', 'utf8mb4_bin'],
    latin1: ['latin1_swedish_ci', 'latin1_general_ci', 'latin1_bin']
} as const
export type DatabaseCharset = keyof typeof DATABASE_CHARSETS
export type DatabaseAction = 'create' | 'alter' | 'drop'
export function generateDatabaseDDL(action: DatabaseAction, name: string, charset: string = 'utf8mb4', collation = 'utf8mb4_unicode_ci', catalog?: readonly DatabaseCharsetInfo[]): string {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) throw new Error('Use 1–64 letters, digits or underscores, starting with a letter or underscore.')
    if (['mysql','information_schema','performance_schema','sys','ndbinfo'].includes(name.toLowerCase())) throw new Error('System databases are protected.')
    if (action === 'drop') return `DROP DATABASE \`${name}\`;`
    if (action !== 'create' && action !== 'alter') throw new Error('Unsupported database action.')
    if (!/^[A-Za-z0-9_]+$/.test(charset) || !/^[A-Za-z0-9_]+$/.test(collation) || !(catalog ? catalog.some(c => c.name === charset && c.collations.includes(collation)) : Object.prototype.hasOwnProperty.call(DATABASE_CHARSETS, charset) && (DATABASE_CHARSETS[charset as DatabaseCharset] as readonly string[]).includes(collation))) throw new Error('Invalid character set or collation.')
    return `${action === 'create' ? 'CREATE' : 'ALTER'} DATABASE \`${name}\` CHARACTER SET ${charset} COLLATE ${collation};`
}

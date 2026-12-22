export function generateTableTruncateDDL(database: string, table: string): string {
    for (const name of [database, table]) {
        if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) throw new Error('Use 1–64 letters, digits or underscores, starting with a letter or underscore.')
    }
    if (['mysql', 'information_schema', 'performance_schema', 'sys', 'ndbinfo'].includes(database.toLowerCase())) throw new Error('System databases are protected.')
    return `TRUNCATE TABLE \`${database}\`.\`${table}\`;`
}

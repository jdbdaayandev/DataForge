export function generateTableRenameDDL(database: string, source: string, destination: string): string {
    for (const name of [database, source, destination]) {
        if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) throw new Error('Use 1–64 letters, digits or underscores, starting with a letter or underscore.')
    }
    if (['mysql', 'information_schema', 'performance_schema', 'sys', 'ndbinfo'].includes(database.toLowerCase())) throw new Error('System databases are protected.')
    if (source.toLowerCase() === destination.toLowerCase()) throw new Error('Choose a different table name. Case-only renames are not supported.')
    return `RENAME TABLE \`${database}\`.\`${source}\` TO \`${database}\`.\`${destination}\`;`
}

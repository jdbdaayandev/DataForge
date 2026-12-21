import type {
    ForeignKeyInfo
} from '@shared/types/database.types'

export function sortForeignKeys(
    foreignKeys: ForeignKeyInfo[]
): ForeignKeyInfo[] {

    return [...foreignKeys].sort(
        (a, b) => a.name.localeCompare(b.name)
    )
}

export function formatReferencedTable(
    foreignKey: ForeignKeyInfo
): string {

    return [

        foreignKey.referencedDatabase,

        foreignKey.referencedSchema,

        foreignKey.referencedTable

    ]
        .filter(Boolean)
        .join('.')
}

export function formatForeignKeyColumns(
    columns: string[]
): string {

    return columns.length > 0

        ? columns.join(', ')

        : '—'
}

export function formatReferentialAction(
    action?: string
): string {

    return action
        ?.trim()
        .toUpperCase() || '—'
}

export function getReferentialActionColor(
    action?: string
): string {

    switch (formatReferentialAction(action)) {

        case 'CASCADE':
            return 'bg-warning/10 text-warning'

        case 'SET NULL':
            return 'bg-primary/10 text-primary'

        case 'SET DEFAULT':
            return 'bg-primary/10 text-primary'

        case 'RESTRICT':
        case 'NO ACTION':
            return 'bg-secondary text-muted'

        default:
            return 'text-muted'
    }
}

export interface ForeignKeyColumnMapping {
    column: string
    referencedColumn: string
}

export function getForeignKeyMappings(
    foreignKey: ForeignKeyInfo
): ForeignKeyColumnMapping[] {

    return foreignKey.columns.map(
        (column, index) => ({

            column,

            referencedColumn:
                foreignKey.referencedColumns[index]
                ?? '—'
        })
    )
}
import type {
    IndexInfo
} from '@shared/types/database.types'

export type IndexCategory =
    | 'primary'
    | 'unique'
    | 'normal'

export function getIndexCategory(
    index: IndexInfo
): IndexCategory {

    if (index.primary) {
        return 'primary'
    }

    if (index.unique) {
        return 'unique'
    }

    return 'normal'
}

export function getIndexLabel(
    index: IndexInfo
): string {

    switch (getIndexCategory(index)) {

        case 'primary':
            return 'PRIMARY'

        case 'unique':
            return 'UNIQUE'

        default:
            return 'NORMAL'
    }
}

export function formatIndexColumns(
    index: IndexInfo
): string {

    return index.columns.length > 0

        ? index.columns.join(', ')

        : '—'
}

export function sortIndexes(
    indexes: IndexInfo[]
): IndexInfo[] {

    const priority: Record<
        IndexCategory,
        number
    > = {
        primary: 0,
        unique: 1,
        normal: 2
    }

    return [...indexes].sort((a, b) => {

        const difference =
            priority[getIndexCategory(a)] -
            priority[getIndexCategory(b)]

        if (difference !== 0) {
            return difference
        }

        return a.name.localeCompare(b.name)
    })
}
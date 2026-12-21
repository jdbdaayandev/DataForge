import type {
    TableInfo
} from '@shared/types/database.types'

export function formatBytes(
    bytes?: number
): string {

    if (
        bytes === undefined ||
        !Number.isFinite(bytes) ||
        bytes < 0
    ) {

        return '—'
    }

    if (bytes === 0) {
        return '0 B'
    }

    const units = [
        'B',
        'KB',
        'MB',
        'GB',
        'TB',
        'PB'
    ]

    const index = Math.min(

        Math.max(
            0,
            Math.floor(
                Math.log(bytes) /
                Math.log(1024)
            )
        ),

        units.length - 1
    )

    const value =
        bytes / Math.pow(1024, index)

    return `${value.toFixed(
        index === 0 ? 0 : 2
    )} ${units[index]}`
}

export function formatNumber(
    value?: number
): string {

    if (
        value === undefined ||
        !Number.isFinite(value) ||
        value < 0
    ) {

        return '—'
    }

    return new Intl.NumberFormat(
        'en-US'
    ).format(value)
}

export function formatTableDate(
    value?: string
): string {

    if (!value) {
        return '—'
    }

    // Preserve the database-reported time.
    // Do not assume that it is UTC.

    return value
        .replace('T', ' ')
        .trim()
}

export function getTotalStorage(
    table: TableInfo
): number | undefined {

    if (
        table.dataSize === undefined ||
        table.indexSize === undefined
    ) {

        return undefined
    }

    const total =
        table.dataSize +
        table.indexSize

    return Number.isFinite(total) &&
        total >= 0

        ? total

        : undefined
}

export interface StorageDistribution {

    dataSize: number

    indexSize: number

    totalSize: number

    dataPercentage: number

    indexPercentage: number
}

export function getStorageDistribution(
    table: TableInfo
): StorageDistribution | null {

    const dataSize = table.dataSize

    const indexSize = table.indexSize

    if (
        dataSize === undefined ||
        indexSize === undefined ||
        !Number.isFinite(dataSize) ||
        !Number.isFinite(indexSize) ||
        dataSize < 0 ||
        indexSize < 0
    ) {

        return null
    }

    const totalSize =
        dataSize + indexSize

    if (!Number.isFinite(totalSize)) {
        return null
    }

    return {

        dataSize,

        indexSize,

        totalSize,

        dataPercentage:

            totalSize > 0

                ? (dataSize / totalSize) * 100

                : 0,

        indexPercentage:

            totalSize > 0

                ? (indexSize / totalSize) * 100

                : 0
    }
}
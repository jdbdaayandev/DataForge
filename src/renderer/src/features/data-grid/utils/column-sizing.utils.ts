import type {
    DatabaseValue,
    QueryColumn
} from '@shared/types/database.types'

import {
    formatCellValue
} from './data-grid.utils'

export const MIN_COLUMN_WIDTH = 80

export const MAX_COLUMN_WIDTH = 1200

export const MAX_AUTO_FIT_WIDTH = 600

export const AUTO_FIT_SAMPLE_SIZE = 500

export function clampColumnWidth(
    width: number
): number {
    if (!Number.isFinite(width)) {
        return MIN_COLUMN_WIDTH
    }

    return Math.min(
        MAX_COLUMN_WIDTH,
        Math.max(
            MIN_COLUMN_WIDTH,
            Math.round(width)
        )
    )
}

export function getColumnAutoFitWidth(
    column: QueryColumn,
    columnIndex: number,
    rows: DatabaseValue[][],
    hasPrimaryKey = false
): number {
    const canvas =
        document.createElement('canvas')

    const context =
        canvas.getContext('2d')

    if (!context) {
        return 160
    }

    context.font =
        '600 12px Inter, Segoe UI, sans-serif'

    let maximumWidth =
        context.measureText(
            column.name
        ).width + 36

    if (hasPrimaryKey) {
        maximumWidth += 18
    }

    context.font =
        '12px JetBrains Mono, Consolas, monospace'

    const sampleCount = Math.min(
        rows.length,
        AUTO_FIT_SAMPLE_SIZE
    )

    for (
        let index = 0;
        index < sampleCount;
        index++
    ) {
        const rowIndex =
            sampleCount > 1
                ? Math.floor(
                    index *
                    (rows.length - 1) /
                    (sampleCount - 1)
                )
                : 0

        const value =
            rows[rowIndex]?.[columnIndex]

        const text =
            value === ''
                ? '(empty)'
                : formatCellValue(value)

        const lines = text
            .slice(0, 2000)
            .split(/\r?\n/)

        for (const line of lines) {
            const width =
                context.measureText(line).width + 28

            maximumWidth = Math.max(
                maximumWidth,
                width
            )
        }

        if (
            maximumWidth >= MAX_AUTO_FIT_WIDTH
        ) {
            return MAX_AUTO_FIT_WIDTH
        }
    }

    return Math.min(
        MAX_AUTO_FIT_WIDTH,
        clampColumnWidth(maximumWidth)
    )
}
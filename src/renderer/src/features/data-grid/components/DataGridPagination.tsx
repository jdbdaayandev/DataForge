import { useState } from 'react'

import {
    ChevronsLeft,
    ChevronLeft,
    ChevronRight,
    ArrowRight,
    LoaderCircle
} from 'lucide-react'

import type {
    FormEvent
} from 'react'

import type {
    TableDataResult
} from '@shared/types/database.types'

import { cn } from '@/lib/utils'

interface DataGridPaginationProps {
    result: TableDataResult | null
    page: number
    pageSize: number
    isLoading: boolean
    isConnected: boolean
    isPending: boolean
    canGoPrevious: boolean
    canGoNext: boolean

    onFirstPage: () => void
    onPreviousPage: () => void
    onNextPage: () => void
    onGoToPage: (page: number) => void
    onPageSizeChange: (size: number) => void
}

const PAGE_SIZES = [
    50,
    100,
    250,
    500,
    1000,
    2500,
    5000,
    10000
]

const buttonClass = cn(
    'flex size-7 shrink-0 items-center justify-center',
    'rounded border border-border bg-background',
    'hover:bg-secondary',
    'disabled:cursor-not-allowed disabled:opacity-40'
)

export default function DataGridPagination({
    result,
    page,
    pageSize,
    isLoading,
    isConnected,
    isPending,
    canGoPrevious,
    canGoNext,
    onFirstPage,
    onPreviousPage,
    onNextPage,
    onGoToPage,
    onPageSizeChange
}: DataGridPaginationProps): React.JSX.Element {
    const [jumpValue, setJumpValue] =
        useState<string | null>(null)

    const [validationError, setValidationError] =
        useState<string | null>(null)

    const disabled =
        isLoading ||
        !isConnected ||
        isPending

    const rowCount =
        result?.rows.length ?? 0

    const offset =
        (page - 1) * pageSize

    const start =
        rowCount > 0
            ? offset + 1
            : 0

    const end =
        rowCount > 0
            ? offset + rowCount
            : 0

    const pageSizes = Array.from(
        new Set([
            ...PAGE_SIZES,
            pageSize
        ])
    ).sort((a, b) => a - b)

    function handleJump(
        event: FormEvent<HTMLFormElement>
    ): void {
        event.preventDefault()

        if (disabled) {
            return
        }

        const target = Number(
            jumpValue ?? page
        )

        if (
            !Number.isSafeInteger(target) ||
            target < 1 ||
            !Number.isSafeInteger(
                (target - 1) * pageSize
            )
        ) {
            setValidationError(
                'Enter a valid page number.'
            )

            return
        }

        setValidationError(null)
        setJumpValue(null)

        onGoToPage(target)
    }

    function handlePageSizeChange(
        value: number
    ): void {
        setJumpValue(null)
        setValidationError(null)

        onPageSizeChange(value)
    }

    return (
        <div className="flex min-h-10 shrink-0 items-center gap-2 overflow-x-auto border-t border-border bg-surface px-3 py-1.5">

            {/* Navigation Buttons */}

            <button
                type="button"
                title="First page"
                aria-label="First page"
                disabled={
                    disabled ||
                    !canGoPrevious
                }
                onClick={onFirstPage}
                className={buttonClass}
            >
                <ChevronsLeft size={15}/>
            </button>

            <button
                type="button"
                title="Previous page"
                aria-label="Previous page"
                disabled={
                    disabled ||
                    !canGoPrevious
                }
                onClick={onPreviousPage}
                className={buttonClass}
            >
                <ChevronLeft size={15}/>
            </button>

            <div className="flex shrink-0 items-center gap-2 px-1 text-xs">
                <span className="text-muted">
                    Page
                </span>

                <span className="min-w-5 text-center font-semibold tabular-nums">
                    {page.toLocaleString()}
                </span>
            </div>

            <button
                type="button"
                title="Next page"
                aria-label="Next page"
                disabled={
                    disabled ||
                    !canGoNext
                }
                onClick={onNextPage}
                className={buttonClass}
            >
                <ChevronRight size={15}/>
            </button>

            <div className="mx-1 h-5 w-px shrink-0 bg-border"/>

            {/* Jump to Page */}

            <form
                onSubmit={handleJump}
                className="flex shrink-0 items-center gap-1.5"
            >
                <label
                    htmlFor="grid-page-jump"
                    className="text-xs text-muted"
                >
                    Go to
                </label>

                <input
                    id="grid-page-jump"
                    type="number"
                    min={1}
                    step={1}
                    value={jumpValue ?? page}
                    disabled={disabled}
                    aria-invalid={Boolean(validationError)}
                    title={
                        validationError ??
                        'Enter page number'
                    }
                    onChange={event => {
                        setJumpValue(
                            event.target.value
                        )

                        setValidationError(null)
                    }}
                    className={cn(
                        'h-7 w-20 rounded border bg-background px-2 text-xs tabular-nums outline-none',
                        validationError
                            ? 'border-danger'
                            : 'border-border focus:border-primary'
                    )}
                />

                <button
                    type="submit"
                    title="Go to page"
                    aria-label="Go to page"
                    disabled={disabled}
                    className={buttonClass}
                >
                    <ArrowRight size={13}/>
                </button>

                {validationError && (
                    <span
                        role="alert"
                        className="text-[11px] text-danger"
                    >
                        {validationError}
                    </span>
                )}
            </form>

            <div className="mx-1 h-5 w-px shrink-0 bg-border"/>

            {/* Record Range */}

            <div className="flex shrink-0 items-center gap-2 text-xs text-muted">
                {isLoading ? (
                    <>
                        <LoaderCircle
                            size={13}
                            className="animate-spin text-primary"
                        />

                        Loading...
                    </>
                ) : result ? (
                    rowCount > 0
                        ? (
                            <span className="tabular-nums">
                                Records {start.toLocaleString()}
                                {' – '}
                                {end.toLocaleString()}
                            </span>
                        )
                        : 'No records on this page'
                ) : (
                    'No records loaded'
                )}
            </div>

            {/* Page Size */}

            <div className="ml-auto flex shrink-0 items-center gap-2">
                <span className="text-xs text-muted">
                    Rows per page
                </span>

                <select
                    aria-label="Rows per page"
                    value={pageSize}
                    disabled={disabled}
                    onChange={event =>
                        handlePageSizeChange(
                            Number(event.target.value)
                        )
                    }
                    className="h-7 rounded border border-border bg-background px-2 text-xs outline-none focus:border-primary disabled:opacity-40"
                >
                    {pageSizes.map(size => (
                        <option
                            key={size}
                            value={size}
                        >
                            {size.toLocaleString()}
                        </option>
                    ))}
                </select>
            </div>
        </div>
    )
}
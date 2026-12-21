import { useState } from 'react'

import {
    Table2,
    MessageSquare,
    ChevronDown,
    ChevronUp,
    Terminal
} from 'lucide-react'

type ResultSection = 'results' | 'messages'

export default function SqlResultsPanel():
    React.JSX.Element {

    const [section, setSection] =
        useState<ResultSection>('results')

    const [collapsed, setCollapsed] =
        useState(false)

    function changeSection(next: ResultSection): void {
        setSection(next)
        setCollapsed(false)
    }

    return (
        <section
            className={`
                flex shrink-0 flex-col
                border-t border-border
                ${collapsed ? 'h-9' : 'h-48'}
            `}
        >
            <div
                className="
                    flex h-9 shrink-0 items-center
                    gap-1 border-b border-border
                    bg-surface px-2
                "
            >
                <button
                    type="button"
                    aria-pressed={section === 'results'}
                    onClick={() => changeSection('results')}
                    className={`
                        flex h-full items-center gap-2
                        border-b-2 px-3 text-xs
                        ${section === 'results'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted'}
                    `}
                >
                    <Table2 size={14} />
                    Results
                </button>

                <button
                    type="button"
                    aria-pressed={section === 'messages'}
                    onClick={() => changeSection('messages')}
                    className={`
                        flex h-full items-center gap-2
                        border-b-2 px-3 text-xs
                        ${section === 'messages'
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted'}
                    `}
                >
                    <MessageSquare size={14} />
                    Messages
                </button>

                <div className="flex-1" />

                <button
                    type="button"
                    aria-expanded={!collapsed}
                    title={collapsed ? 'Expand results' : 'Collapse results'}
                    onClick={() => setCollapsed(value => !value)}
                    className="rounded p-1 text-muted hover:bg-secondary"
                >
                    {collapsed
                        ? <ChevronUp size={16} />
                        : <ChevronDown size={16} />}
                </button>
            </div>

            {!collapsed && (
                <div
                    className="
                        flex min-h-0 flex-1 flex-col
                        items-center justify-center
                        gap-2 bg-background text-muted
                    "
                >
                    {section === 'results' ? (
                        <>
                            <Table2 size={30} strokeWidth={1.3} />

                            <p className="text-xs font-medium">
                                No query results
                            </p>

                            <p className="text-[11px]">
                                Query execution is not available yet.
                            </p>
                        </>
                    ) : (
                        <>
                            <Terminal size={30} strokeWidth={1.3} />

                            <p className="text-xs">
                                No execution messages
                            </p>
                        </>
                    )}
                </div>
            )}
        </section>
    )
}
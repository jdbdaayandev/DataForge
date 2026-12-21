import { useState } from 'react'

import {
    Table2,
    Database,
    RefreshCw,
    Plus,
    Trash2,
    Save
} from 'lucide-react'

import {
    Button
} from '@/components/ui'

import type {
    TableTab
} from '../types/tab.types'

import { cn } from '@/lib/utils'

type TableSection =
    | 'data'
    | 'structure'
    | 'indexes'
    | 'foreignKeys'
    | 'sql'

const sections: {
    id: TableSection
    label: string
}[] = [

    { id: 'data', label: 'Data' },

    { id: 'structure', label: 'Structure' },

    { id: 'indexes', label: 'Indexes' },

    { id: 'foreignKeys', label: 'Foreign Keys' },

    { id: 'sql', label: 'SQL' }
]

interface TablePageProps {
    tab: TableTab
}

export default function TablePage({

    tab

}: TablePageProps): React.JSX.Element {

    const [section, setSection] =
        useState<TableSection>('data')

    return (

        <div className="flex h-full min-w-0 flex-col">

            {/* Object header */}

            <div
                className="
                    flex h-10 shrink-0
                    items-center gap-2 border-b
                    border-border px-4
                "
            >

                <Database
                    size={14}
                    className="text-amber-500"
                />

                <span className="text-xs text-muted">

                    {tab.node.databaseName}

                </span>

                <span className="text-muted">/</span>

                <Table2
                    size={14}
                    className="text-primary"
                />

                <span className="text-xs font-medium">

                    {tab.title}

                </span>

            </div>

            {/* Table navigation */}

            <div
                className="
                    flex h-9 shrink-0
                    items-center gap-1 border-b
                    border-border bg-surface px-2
                "
            >

                {sections.map(item => (

                    <button
                        key={item.id}
                        type="button"
                        onClick={() => setSection(item.id)}
                        className={cn(

                            'h-full border-b-2 px-3 text-xs',

                            section === item.id

                                ? 'border-primary text-primary'

                                : 'border-transparent text-muted hover:text-foreground'
                        )}
                    >

                        {item.label}

                    </button>

                ))}

            </div>

            {/* Table actions */}

            {section === 'data' && (

                <div
                    className="
                        flex shrink-0 items-center
                        gap-1 border-b border-border
                        p-2
                    "
                >

                    <Button
                        size="sm"
                        variant="ghost"
                        disabled
                    >

                        <RefreshCw size={14} />

                        Refresh

                    </Button>

                    <Button
                        size="sm"
                        variant="ghost"
                        disabled
                    >

                        <Plus size={14} />

                        Add Row

                    </Button>

                    <Button
                        size="sm"
                        variant="ghost"
                        disabled
                    >

                        <Trash2 size={14} />

                        Delete Row

                    </Button>

                    <Button
                        size="sm"
                        variant="ghost"
                        disabled
                    >

                        <Save size={14} />

                        Save

                    </Button>

                </div>

            )}

            {/* Future data grid */}

            <div
                className="
                    flex min-h-0 flex-1
                    items-center justify-center
                    overflow-auto p-6
                "
            >

                <div className="text-center">

                    <Table2
                        size={36}
                        strokeWidth={1.5}
                        className="mx-auto mb-4 text-muted"
                    />

                    <h3 className="text-sm font-medium">

                        {tab.title} — {

                            sections.find(
                                item => item.id === section
                            )?.label
                        }

                    </h3>

                    <p className="mt-2 text-xs text-muted">

                        Available after database integration.

                    </p>

                </div>

            </div>

        </div>
    )
}
import { useState } from 'react'

import {
    Database,
    Table2,
    Columns3,
    ListTree,
    Link2,
    FileCode,
    RefreshCw,
    Plus,
    Trash2,
    Save,
    Info
} from 'lucide-react'

import { cn } from '@/lib/utils'

import type {
    TableTab
} from '../types/tab.types'

import TableStructurePanel
    from '@/features/tables/components/TableStructurePanel'

import TableIndexesPanel
    from '@/features/tables/components/TableIndexesPanel'

import TableForeignKeysPanel
    from '@/features/tables/components/TableForeignKeysPanel'

import TablePropertiesPanel
    from '@/features/tables/components/TablePropertiesPanel'

type TableSection =
    | 'data'
    | 'structure'
    | 'indexes'
    | 'foreignKeys'
    | 'properties'
    | 'sql'

interface TablePageProps {

    tab: TableTab
}

const sections = [

    {
        id: 'data',
        label: 'Data',
        icon: Table2
    },

    {
        id: 'structure',
        label: 'Structure',
        icon: Columns3
    },

    {
        id: 'indexes',
        label: 'Indexes',
        icon: ListTree
    },

    {
        id: 'foreignKeys',
        label: 'Foreign Keys',
        icon: Link2
    },

    {
        id: 'properties',
        label: 'Properties',
        icon: Info
    },

    {
        id: 'sql',
        label: 'SQL',
        icon: FileCode
    }

] as const

export default function TablePage({

    tab

}: TablePageProps): React.JSX.Element {

    const [section, setSection] =
        useState<TableSection>('structure')

    const node = tab.node

    function renderPlaceholder(): React.JSX.Element {

        const current = sections.find(
            item => item.id === section
        )

        const Icon =
            current?.icon ?? Table2

        const messages: Record<
            TableSection,
            string
        > = {

            data:
                'Actual record browsing will be available in Phase 4.',

            structure:
                'Table structure',

            indexes:
                'Table indexes',

            foreignKeys:
                'Foreign key relationships',

            properties:
                'Table properties',

            sql:
                'SQL definition will be implemented in Phase 3.6.'
        }

        return (

            <div className="flex h-full flex-col items-center justify-center gap-3 p-6">

                <div className="flex size-16 items-center justify-center rounded-xl bg-secondary">

                    <Icon
                        size={30}
                        className="text-muted"
                    />

                </div>

                <h3 className="text-sm font-semibold">

                    {current?.label}

                </h3>

                <p className="max-w-sm text-center text-xs text-muted">

                    {messages[section]}

                </p>

            </div>
        )
    }

    function renderContent(): React.JSX.Element {

        switch (section) {

            case 'structure':

                return (

                    <TableStructurePanel
                        key={node.id}
                        node={node}
                    />

                )

            case 'indexes':

                return (

                    <TableIndexesPanel
                        key={node.id}
                        node={node}
                    />

                )

            case 'foreignKeys':

                return (

                    <TableForeignKeysPanel
                        key={node.id}
                        node={node}
                    />

                )

            case 'properties':

                return (

                    <TablePropertiesPanel
                        key={node.id}
                        node={node}
                    />

                )

            default:

                return renderPlaceholder()
        }
    }

    return (

        <div className="flex h-full min-h-0 flex-col bg-background">

            {/* Table Header */}

            <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">

                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">

                    <Table2
                        size={20}
                        className="text-primary"
                    />

                </div>

                <div className="min-w-0">

                    <h2 className="truncate text-sm font-semibold">

                        {node.name}

                    </h2>

                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">

                        <Database size={11}/>

                        {node.databaseName}

                    </div>

                </div>

                <span className="ml-auto rounded border border-border bg-surface px-2 py-1 text-[10px] font-medium uppercase text-muted">

                    {node.type}

                </span>

            </div>

            {/* Section Navigation */}

            <div
                role="tablist"
                aria-label="Table sections"
                className="flex h-10 shrink-0 items-stretch overflow-x-auto border-b border-border bg-surface px-2"
            >

                {sections.map(item => {

                    const Icon = item.icon

                    const active =
                        section === item.id

                    return (

                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() =>
                                setSection(item.id)
                            }
                            className={cn(

                                'flex shrink-0 items-center gap-2 border-b-2 px-4 text-xs font-medium transition-colors',

                                active

                                    ? 'border-primary bg-background text-primary'

                                    : 'border-transparent text-muted hover:bg-secondary hover:text-foreground'
                            )}
                        >

                            <Icon size={14}/>

                            {item.label}

                        </button>

                    )
                })}

            </div>

            {/* Future Data Toolbar */}

            {section === 'data' && (

                <div className="flex h-10 shrink-0 items-center gap-1 border-b border-border bg-surface px-3">

                    <button
                        type="button"
                        disabled
                        title="Refresh records"
                        className="rounded p-2 opacity-40"
                    >

                        <RefreshCw size={14}/>

                    </button>

                    <button
                        type="button"
                        disabled
                        title="Add record"
                        className="rounded p-2 text-success opacity-40"
                    >

                        <Plus size={15}/>

                    </button>

                    <button
                        type="button"
                        disabled
                        title="Delete record"
                        className="rounded p-2 text-danger opacity-40"
                    >

                        <Trash2 size={14}/>

                    </button>

                    <button
                        type="button"
                        disabled
                        title="Save changes"
                        className="rounded p-2 opacity-40"
                    >

                        <Save size={14}/>

                    </button>

                </div>

            )}

            {/* Workspace Content */}

            <div
                role="tabpanel"
                className="min-h-0 flex-1 overflow-hidden"
            >

                {renderContent()}

            </div>

        </div>
    )
}
import {
    Play,
    Square,
    Save,
    FileCode,
    Database
} from 'lucide-react'

import { Button } from '@/components/ui'

import type {
    QueryTab
} from '../types/tab.types'

import {
    useTabsStore
} from '../stores/tabs.store'

import {
    usePreferencesStore
} from '@/features/preferences/stores/preferences.store'

interface QueryPageProps {
    tab: QueryTab
}

export default function QueryPage({

    tab

}: QueryPageProps): React.JSX.Element {

    const updateQuery = useTabsStore(
        state => state.updateQuery
    )

    const editor = usePreferencesStore(
        state => state.preferences.editor
    )

    const lineCount = tab.sql.split('\n').length

    return (

        <div className="flex h-full min-w-0 flex-col">

            {/* Query toolbar */}

            <div
                className="
                    flex h-11 shrink-0 items-center
                    gap-1 border-b border-border
                    bg-surface px-2
                "
            >

                <Button
                    size="sm"
                    variant="ghost"
                    disabled
                >

                    <Play
                        size={15}
                        className="text-success"
                    />

                    Run

                </Button>

                <Button
                    size="sm"
                    variant="ghost"
                    disabled
                >

                    <Square size={14} />

                    Stop

                </Button>

                <Button
                    size="sm"
                    variant="ghost"
                    disabled
                >

                    <Save size={14} />

                    Save

                </Button>

                <div className="mx-2 h-5 w-px bg-border" />

                <Database
                    size={14}
                    className="text-muted"
                />

                <span className="text-xs text-muted">

                    {tab.databaseName ?? 'No database selected'}

                </span>

            </div>

            {/* SQL editor */}

            <div className="relative min-h-0 flex-1">

                <textarea
                    value={tab.sql}
                    aria-label="SQL query editor"
                    spellCheck={false}
                    autoCapitalize="off"
                    autoComplete="off"
                    wrap={editor.wordWrap ? 'soft' : 'off'}
                    placeholder="-- Write your SQL query here"

                    onChange={event => {

                        updateQuery(
                            tab.id,
                            event.target.value
                        )
                    }}

                    style={{

                        fontSize: editor.fontSize,

                        tabSize: editor.tabSize,

                        lineHeight: 1.7
                    }}

                    className="
                        h-full w-full resize-none
                        bg-background p-4 font-mono
                        text-foreground outline-none
                        placeholder:text-muted
                    "
                />

            </div>

            {/* Editor status */}

            <div
                className="
                    flex h-6 shrink-0 items-center
                    justify-between border-t
                    border-border px-3
                    text-[10px] text-muted
                "
            >

                <span>{lineCount} lines</span>

                <span>{tab.sql.length} characters</span>

                <span>

                    SQL · Tab size: {editor.tabSize}

                </span>

            </div>

            {/* Query results */}

            <div
                className="
                    flex h-40 shrink-0 flex-col
                    border-t border-border
                "
            >

                <div
                    className="
                        flex h-8 shrink-0 items-center
                        border-b border-border
                        bg-surface px-3
                    "
                >

                    <span className="text-xs font-medium">

                        Query Results

                    </span>

                </div>

                <div
                    className="
                        flex flex-1 flex-col
                        items-center justify-center
                        gap-2 text-muted
                    "
                >

                    <FileCode
                        size={24}
                        strokeWidth={1.5}
                    />

                    <p className="text-xs">

                        Query execution is not available yet.

                    </p>

                </div>

            </div>

        </div>
    )
}
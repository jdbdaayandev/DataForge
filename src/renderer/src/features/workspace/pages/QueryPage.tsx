import {
    useEffect,
    useMemo,
    useRef,
    useState
} from 'react'

import type { editor } from 'monaco-editor'

import type {
    QueryTab
} from '../types/tab.types'

import {
    useTabsStore
} from '../stores/tabs.store'

import {
    usePreferencesStore
} from '@/features/preferences/stores/preferences.store'

import SqlEditor
    from '@/features/sql-editor/components/SqlEditor'

import SqlEditorToolbar
    from '@/features/sql-editor/components/SqlEditorToolbar'

import SqlEditorStatusBar
    from '@/features/sql-editor/components/SqlEditorStatusBar'

import SqlResultsPanel
    from '@/features/sql-editor/components/SqlResultsPanel'

import type {
    SqlEditorPosition,
    SqlEditorTheme
} from '@/features/sql-editor/types/sql-editor.types'

interface QueryPageProps {
    tab: QueryTab
}

function getEditorTheme(): SqlEditorTheme {
    const root = document.documentElement

    return (
        root.classList.contains('dark') ||
        root.getAttribute('data-theme') === 'dark'
    )
        ? 'dark'
        : 'light'
}

export default function QueryPage({
    tab
}: QueryPageProps): React.JSX.Element {

    const editorRef =
        useRef<editor.IStandaloneCodeEditor | null>(null)

    const updateQuery = useTabsStore(
        state => state.updateQuery
    )

    const isActive = useTabsStore(
        state => state.activeTabId === tab.id
    )

    const preferences = usePreferencesStore(
        state => state.preferences.editor
    )

    const [editorReady, setEditorReady] =
        useState(false)

    const [theme, setTheme] =
        useState<SqlEditorTheme>(getEditorTheme)

    const [wrapOverride, setWrapOverride] =
        useState<boolean | null>(null)

    const [position, setPosition] =
        useState<SqlEditorPosition>({
            lineNumber: 1,
            column: 1
        })

    const wordWrap =
        wrapOverride ?? preferences.wordWrap

    const lineCount = useMemo(
        () => tab.sql.split(/\r\n|\r|\n/).length,
        [tab.sql]
    )

    // Synchronize Monaco with the application theme.
    useEffect(() => {

        const observer = new MutationObserver(() => {
            setTheme(getEditorTheme())
        })

        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['class', 'data-theme']
        })

        setTheme(getEditorTheme())

        return () => observer.disconnect()

    }, [])

    // Recalculate editor dimensions after tab activation.
    useEffect(() => {

        if (!isActive || !editorReady) return

        const frame = requestAnimationFrame(() => {
            editorRef.current?.layout()
        })

        return () => cancelAnimationFrame(frame)

    }, [isActive, editorReady])

    function handleMount(
        instance: editor.IStandaloneCodeEditor
    ): void {

        editorRef.current = instance
        setEditorReady(true)
    }

    function handleChange(sql: string): void {

        const current = useTabsStore
            .getState()
            .tabs
            .find(item => item.id === tab.id)

        if (
            current?.type !== 'query' ||
            current.sql === sql
        ) {
            return
        }

        updateQuery(tab.id, sql)
    }

    function handleUndo(): void {
        const instance = editorRef.current

        if (!instance) return

        instance.trigger('toolbar', 'undo', null)
        instance.focus()
    }

    function handleRedo(): void {
        const instance = editorRef.current

        if (!instance) return

        instance.trigger('toolbar', 'redo', null)
        instance.focus()
    }

    function handleToggleWordWrap(): void {
        setWrapOverride(!wordWrap)
    }

    return (
        <div
            className="
                flex h-full min-h-0 min-w-0
                flex-col overflow-hidden
            "
        >
            <SqlEditorToolbar
                connectionId={tab.connectionId}
                databaseName={tab.databaseName}
                editorReady={editorReady}
                wordWrap={wordWrap}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onToggleWordWrap={handleToggleWordWrap}
            />

            <div
                className="
                    relative min-h-0 min-w-0
                    flex-1 overflow-hidden
                "
            >
                <SqlEditor
                    value={tab.sql}
                    onChange={handleChange}
                    onMount={handleMount}
                    onPositionChange={setPosition}
                    theme={theme}
                    fontSize={preferences.fontSize}
                    tabSize={preferences.tabSize}
                    wordWrap={wordWrap}
                />
            </div>

            <SqlEditorStatusBar
                position={position}
                lineCount={lineCount}
                characterCount={tab.sql.length}
                tabSize={preferences.tabSize}
                wordWrap={wordWrap}
            />

            <SqlResultsPanel />
        </div>
    )
}
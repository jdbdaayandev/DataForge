import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor'

import EditorWorker from '../../../../../../node_modules/monaco-editor/esm/vs/editor/editor.worker.js?worker'

import {
    useThemeStore,
    type ResolvedTheme
} from '@/stores/theme.store'

import {
    registerSqlEditorThemes,
    getSqlEditorThemeName
} from '../themes/sql-editor.themes'

// =========================================
// Monaco worker
// =========================================

self.MonacoEnvironment = {
    getWorker() {
        return new EditorWorker()
    }
}

// =========================================
// Monaco loader
// =========================================

loader.config({
    monaco
})

// =========================================
// System theme
// =========================================

const systemTheme = window.matchMedia(
    '(prefers-color-scheme: dark)'
)

export function getResolvedMonacoTheme(): ResolvedTheme {
    const theme = useThemeStore.getState().theme

    if (theme === 'system') {
        return systemTheme.matches
            ? 'dark'
            : 'light'
    }

    return theme
}

export function getCurrentMonacoTheme(): string {
    return getSqlEditorThemeName(
        getResolvedMonacoTheme()
    )
}

// =========================================
// Theme initialization
// =========================================

registerSqlEditorThemes(monaco)

export function syncMonacoTheme(): void {
    const theme = getCurrentMonacoTheme()

    console.log('[Monaco] Applying theme:', theme)

    monaco.editor.setTheme(theme)
}

// Apply persisted theme immediately.
syncMonacoTheme()

// =========================================
// Application theme subscription
// =========================================

const unsubscribe = useThemeStore.subscribe(
    (state, previousState) => {
        if (state.theme !== previousState.theme) {
            syncMonacoTheme()
        }
    }
)

// =========================================
// System theme subscription
// =========================================

function handleSystemThemeChange(): void {
    if (useThemeStore.getState().theme === 'system') {
        syncMonacoTheme()
    }
}

systemTheme.addEventListener(
    'change',
    handleSystemThemeChange
)

// =========================================
// Vite HMR cleanup
// =========================================

if (import.meta.hot) {
    import.meta.hot.dispose(() => {
        unsubscribe()

        systemTheme.removeEventListener(
            'change',
            handleSystemThemeChange
        )
    })
}

export { monaco }
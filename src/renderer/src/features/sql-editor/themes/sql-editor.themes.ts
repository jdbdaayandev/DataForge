import type { editor } from 'monaco-editor'

export const DATAFORGE_LIGHT_THEME = 'dataforge-light'

export const DATAFORGE_DARK_THEME = 'dataforge-dark'

// =========================================
// Light theme
// =========================================

export const dataforgeLightTheme: editor.IStandaloneThemeData = {

    base: 'vs',

    inherit: true,

    rules: [

        {
            token: 'comment',
            foreground: '64748B',
            fontStyle: 'italic'
        },

        {
            token: 'keyword',
            foreground: '7C3AED',
            fontStyle: 'bold'
        },

        {
            token: 'keyword.sql',
            foreground: '7C3AED',
            fontStyle: 'bold'
        },

        {
            token: 'string',
            foreground: '15803D'
        },

        {
            token: 'number',
            foreground: 'B45309'
        },

        {
            token: 'operator',
            foreground: '475569'
        },

        {
            token: 'predefined',
            foreground: '0369A1'
        },

        {
            token: 'type',
            foreground: '0369A1'
        },

        {
            token: 'identifier',
            foreground: '172033'
        },

        {
            token: 'delimiter',
            foreground: '64748B'
        },

        {
            token: 'invalid',
            foreground: 'DC2626'
        }
    ],

    colors: {

        'editor.background': '#FFFFFF',

        'editor.foreground': '#172033',

        'editorLineNumber.foreground': '#94A3B8',

        'editorLineNumber.activeForeground': '#2563EB',

        'editorCursor.foreground': '#2563EB',

        'editor.selectionBackground': '#DBEAFE',

        'editor.inactiveSelectionBackground': '#E2E8F0',

        'editor.selectionHighlightBackground': '#DBEAFE66',

        'editor.lineHighlightBackground': '#F8FAFC',

        'editor.lineHighlightBorder': '#00000000',

        'editorIndentGuide.background1': '#E2E8F0',

        'editorIndentGuide.activeBackground1': '#94A3B8',

        'editorBracketMatch.background': '#DBEAFE',

        'editorBracketMatch.border': '#60A5FA',

        'editorWhitespace.foreground': '#CBD5E1',

        'editorGutter.background': '#FFFFFF',

        'editorWidget.background': '#FFFFFF',

        'editorWidget.border': '#CBD5E1',

        'editorSuggestWidget.background': '#FFFFFF',

        'editorSuggestWidget.border': '#CBD5E1',

        'editorSuggestWidget.foreground': '#172033',

        'editorSuggestWidget.selectedBackground': '#DBEAFE',

        'editorSuggestWidget.highlightForeground': '#2563EB',

        'editorHoverWidget.background': '#FFFFFF',

        'editorHoverWidget.border': '#CBD5E1',

        'editorError.foreground': '#DC2626',

        'editorWarning.foreground': '#D97706',

        'editorInfo.foreground': '#2563EB',

        'scrollbarSlider.background': '#94A3B840',

        'scrollbarSlider.hoverBackground': '#94A3B870',

        'scrollbarSlider.activeBackground': '#64748B90',

        'editorBracketHighlight.foreground1': '#2563EB',

        'editorBracketHighlight.foreground2': '#7C3AED',

        'editorBracketHighlight.foreground3': '#15803D'
    }
}

// =========================================
// Dark theme
// =========================================

export const dataforgeDarkTheme: editor.IStandaloneThemeData = {

    base: 'vs-dark',

    inherit: true,

    rules: [

        {
            token: 'comment',
            foreground: '94A3B8',
            fontStyle: 'italic'
        },

        {
            token: 'keyword',
            foreground: 'C084FC',
            fontStyle: 'bold'
        },

        {
            token: 'keyword.sql',
            foreground: 'C084FC',
            fontStyle: 'bold'
        },

        {
            token: 'string',
            foreground: '86EFAC'
        },

        {
            token: 'number',
            foreground: 'FBBF24'
        },

        {
            token: 'operator',
            foreground: 'CBD5E1'
        },

        {
            token: 'predefined',
            foreground: '7DD3FC'
        },

        {
            token: 'type',
            foreground: '67E8F9'
        },

        {
            token: 'identifier',
            foreground: 'E2E8F0'
        },

        {
            token: 'delimiter',
            foreground: '94A3B8'
        },

        {
            token: 'invalid',
            foreground: 'F87171'
        }
    ],

    colors: {

        'editor.background': '#111827',

        'editor.foreground': '#E2E8F0',

        'editorLineNumber.foreground': '#64748B',

        'editorLineNumber.activeForeground': '#60A5FA',

        'editorCursor.foreground': '#60A5FA',

        'editor.selectionBackground': '#1E3A5F',

        'editor.inactiveSelectionBackground': '#263449',

        'editor.selectionHighlightBackground': '#1E3A5F66',

        'editor.lineHighlightBackground': '#1E293B',

        'editor.lineHighlightBorder': '#00000000',

        'editorIndentGuide.background1': '#253247',

        'editorIndentGuide.activeBackground1': '#475569',

        'editorBracketMatch.background': '#1E3A5F',

        'editorBracketMatch.border': '#60A5FA',

        'editorWhitespace.foreground': '#334155',

        'editorGutter.background': '#111827',

        'editorWidget.background': '#1E293B',

        'editorWidget.border': '#334155',

        'editorSuggestWidget.background': '#1E293B',

        'editorSuggestWidget.border': '#334155',

        'editorSuggestWidget.foreground': '#E2E8F0',

        'editorSuggestWidget.selectedBackground': '#334155',

        'editorSuggestWidget.highlightForeground': '#60A5FA',

        'editorHoverWidget.background': '#1E293B',

        'editorHoverWidget.border': '#334155',

        'editorError.foreground': '#F87171',

        'editorWarning.foreground': '#FBBF24',

        'editorInfo.foreground': '#60A5FA',

        'scrollbarSlider.background': '#47556950',

        'scrollbarSlider.hoverBackground': '#64748B70',

        'scrollbarSlider.activeBackground': '#64748B90',

        'editorBracketHighlight.foreground1': '#60A5FA',

        'editorBracketHighlight.foreground2': '#C084FC',

        'editorBracketHighlight.foreground3': '#86EFAC'
    }
}

// =========================================
// Theme registration
// =========================================

export function registerSqlEditorThemes(
    monaco: typeof import('monaco-editor')
): void {

    monaco.editor.defineTheme(
        DATAFORGE_LIGHT_THEME,
        dataforgeLightTheme
    )

    monaco.editor.defineTheme(
        DATAFORGE_DARK_THEME,
        dataforgeDarkTheme
    )
}
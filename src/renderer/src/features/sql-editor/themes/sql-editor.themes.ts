import type { editor } from 'monaco-editor'

import type { ResolvedTheme } from '@/stores/theme.store'

import {
    THEME_PRESETS,
    getThemePreset
} from '@/themes/theme.registry'

export const DATAFORGE_LIGHT_THEME = 'dataforge-light'

export const DATAFORGE_DARK_THEME = 'dataforge-dark'

// =========================================
// Syntax palette
// =========================================

interface SyntaxPalette {
    keyword: string
    string: string
    number: string
    comment: string
    operator: string
    predefined: string
    type: string
    invalid: string
}

const SYNTAX_PALETTES: Record<ResolvedTheme, SyntaxPalette> = {

    light: {
        keyword: '#7C3AED',
        string: '#15803D',
        number: '#B45309',
        comment: '#64748B',
        operator: '#475569',
        predefined: '#0369A1',
        type: '#0369A1',
        invalid: '#DC2626'
    },

    dark: {
        keyword: '#C084FC',
        string: '#86EFAC',
        number: '#FBBF24',
        comment: '#94A3B8',
        operator: '#CBD5E1',
        predefined: '#7DD3FC',
        type: '#67E8F9',
        invalid: '#F87171'
    },

    sepia: {
        keyword: '#804D89',
        string: '#426B35',
        number: '#94521F',
        comment: '#796B52',
        operator: '#594B36',
        predefined: '#326D75',
        type: '#326D75',
        invalid: '#B83232'
    },

    graphite: {
        keyword: '#C4A7E7',
        string: '#A3BE8C',
        number: '#EBCB8B',
        comment: '#999999',
        operator: '#D4D4D4',
        predefined: '#81A1C1',
        type: '#88C0D0',
        invalid: '#F87171'
    },

    amoled: {
        keyword: '#C084FC',
        string: '#4ADE80',
        number: '#FACC15',
        comment: '#929292',
        operator: '#E5E5E5',
        predefined: '#38BDF8',
        type: '#22D3EE',
        invalid: '#FB7185'
    },

    nord: {
        keyword: '#81A1C1',
        string: '#A3BE8C',
        number: '#EBCB8B',
        comment: '#9CA8BC',
        operator: '#D8DEE9',
        predefined: '#88C0D0',
        type: '#8FBCBB',
        invalid: '#E88B96'
    },

    forest: {
        keyword: '#C4B5FD',
        string: '#A7D7A0',
        number: '#E5C07B',
        comment: '#8FAE9B',
        operator: '#D1E5D8',
        predefined: '#80CBC4',
        type: '#9CD6B3',
        invalid: '#FCA5A5'
    },

    dracula: {
        keyword: '#FF79C6',
        string: '#F1FA8C',
        number: '#BD93F9',
        comment: '#9CA9D0',
        operator: '#F8F8F2',
        predefined: '#50FA7B',
        type: '#8BE9FD',
        invalid: '#FF6E6E'
    },

    ocean: {
        keyword: '#C4B5FD',
        string: '#99F6E4',
        number: '#FDE68A',
        comment: '#87A9B5',
        operator: '#CDE8EB',
        predefined: '#67E8F9',
        type: '#5EEAD4',
        invalid: '#FDA4AF'
    },

    solarized: {
        keyword: '#93BDE8',
        string: '#A4BA42',
        number: '#E2B64B',
        comment: '#839B9F',
        operator: '#93A1A1',
        predefined: '#56C6BC',
        type: '#6CBEED',
        invalid: '#F08080'
    },

    paper: {
        keyword: '#7C3AED',
        string: '#3F6212',
        number: '#92400E',
        comment: '#78716C',
        operator: '#57534E',
        predefined: '#0369A1',
        type: '#0F766E',
        invalid: '#B91C1C'
    },

    'dark-sepia': {
        keyword: '#D8B4FE',
        string: '#B8C99D',
        number: '#E7BD80',
        comment: '#B09E89',
        operator: '#E0CDB5',
        predefined: '#9FC5C1',
        type: '#B5D0C8',
        invalid: '#FCA5A5'
    }
}

// =========================================
// Utilities
// =========================================

function tokenColor(color: string): string {
    return color.replace(/^#/, '')
}

function withAlpha(
    color: string,
    alpha: string
): string {
    return `${color}${alpha}`
}

export function getSqlEditorThemeName(
    theme: ResolvedTheme
): string {
    return `dataforge-${theme}`
}

// =========================================
// Theme generator
// =========================================

export function createSqlEditorTheme(
    theme: ResolvedTheme
): editor.IStandaloneThemeData {

    const preset = getThemePreset(theme)

    const colors = preset.colors

    const syntax = SYNTAX_PALETTES[theme]

    const background =
        theme === 'dark'
            ? colors.surface
            : colors.background

    const selection = withAlpha(
        colors.primary,
        preset.dark ? '40' : '26'
    )

    return {

        base: preset.dark
            ? 'vs-dark'
            : 'vs',

        inherit: true,

        rules: [

            {
                token: 'comment',
                foreground: tokenColor(syntax.comment),
                fontStyle: 'italic'
            },

            {
                token: 'keyword',
                foreground: tokenColor(syntax.keyword),
                fontStyle: 'bold'
            },

            {
                token: 'keyword.sql',
                foreground: tokenColor(syntax.keyword),
                fontStyle: 'bold'
            },

            {
                token: 'string',
                foreground: tokenColor(syntax.string)
            },

            {
                token: 'number',
                foreground: tokenColor(syntax.number)
            },

            {
                token: 'operator',
                foreground: tokenColor(syntax.operator)
            },

            {
                token: 'predefined',
                foreground: tokenColor(syntax.predefined)
            },

            {
                token: 'type',
                foreground: tokenColor(syntax.type)
            },

            {
                token: 'identifier',
                foreground: tokenColor(colors.foreground)
            },

            {
                token: 'delimiter',
                foreground: tokenColor(syntax.comment)
            },

            {
                token: 'invalid',
                foreground: tokenColor(syntax.invalid)
            }
        ],

        colors: {

            // Editor

            'editor.background':
                background,

            'editor.foreground':
                colors.foreground,

            'editorLineNumber.foreground':
                syntax.comment,

            'editorLineNumber.activeForeground':
                colors.primary,

            'editorCursor.foreground':
                colors.primary,

            // Selection

            'editor.selectionBackground':
                selection,

            'editor.inactiveSelectionBackground':
                withAlpha(colors.primary, '20'),

            'editor.selectionHighlightBackground':
                withAlpha(colors.primary, '20'),

            'editor.lineHighlightBackground':
                withAlpha(colors.foreground, '08'),

            'editor.lineHighlightBorder':
                '#00000000',

            // Indentation

            'editorIndentGuide.background1':
                colors.border,

            'editorIndentGuide.activeBackground1':
                syntax.comment,

            'editorWhitespace.foreground':
                colors.border,

            // Brackets

            'editorBracketMatch.background':
                selection,

            'editorBracketMatch.border':
                colors.primary,

            'editorBracketHighlight.foreground1':
                colors.primary,

            'editorBracketHighlight.foreground2':
                syntax.keyword,

            'editorBracketHighlight.foreground3':
                syntax.string,

            // Gutter

            'editorGutter.background':
                background,

            // Widgets

            'editorWidget.background':
                colors.surface,

            'editorWidget.border':
                colors.border,

            'editorWidget.foreground':
                colors.foreground,

            // Autocomplete

            'editorSuggestWidget.background':
                colors.surface,

            'editorSuggestWidget.border':
                colors.border,

            'editorSuggestWidget.foreground':
                colors.foreground,

            'editorSuggestWidget.selectedBackground':
                selection,

            'editorSuggestWidget.selectedForeground':
                colors.foreground,

            'editorSuggestWidget.highlightForeground':
                colors.primary,

            // Hover

            'editorHoverWidget.background':
                colors.surface,

            'editorHoverWidget.border':
                colors.border,

            'editorHoverWidget.foreground':
                colors.foreground,

            // Diagnostics

            'editorError.foreground':
                syntax.invalid,

            'editorWarning.foreground':
                syntax.number,

            'editorInfo.foreground':
                colors.primary,

            // Scrollbar

            'scrollbarSlider.background':
                withAlpha(syntax.comment, '40'),

            'scrollbarSlider.hoverBackground':
                withAlpha(syntax.comment, '70'),

            'scrollbarSlider.activeBackground':
                withAlpha(syntax.comment, '90'),

            // Minimap

            'minimap.background':
                background,

            'minimap.selectionHighlight':
                selection,

            // Find widget

            'editor.findMatchBackground':
                withAlpha(syntax.number, '50'),

            'editor.findMatchHighlightBackground':
                withAlpha(syntax.number, '25')
        }
    }
}

// =========================================
// Backward compatibility
// =========================================

export const dataforgeLightTheme =
    createSqlEditorTheme('light')

export const dataforgeDarkTheme =
    createSqlEditorTheme('dark')

// =========================================
// Theme registration
// =========================================

export function registerSqlEditorThemes(
    monaco: typeof import('monaco-editor')
): void {

    for (const preset of THEME_PRESETS) {

        monaco.editor.defineTheme(
            getSqlEditorThemeName(preset.id),
            createSqlEditorTheme(preset.id)
        )
    }
}
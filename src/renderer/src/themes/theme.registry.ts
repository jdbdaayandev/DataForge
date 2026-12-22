import type { ResolvedTheme } from '@/stores/theme.store'

export interface ThemePreset {
    id: ResolvedTheme
    name: string
    description: string
    dark: boolean

    colors: {
        background: string
        foreground: string
        sidebar: string
        surface: string
        border: string
        primary: string
    }
}

export const THEME_PRESETS: ThemePreset[] = [
    {
        id: 'light',
        name: 'Classic Light',
        description: 'Clean and professional',
        dark: false,
        colors: {
            background: '#ffffff',
            foreground: '#0f172a',
            sidebar: '#f8fafc',
            surface: '#f8fafc',
            border: '#e2e8f0',
            primary: '#2563eb'
        }
    },
    {
        id: 'dark',
        name: 'Midnight Blue',
        description: 'Deep navy workspace',
        dark: true,
        colors: {
            background: '#0f172a',
            foreground: '#f1f5f9',
            sidebar: '#111827',
            surface: '#111827',
            border: '#334155',
            primary: '#3b82f6'
        }
    },
    {
        id: 'sepia',
        name: 'Sepia',
        description: 'Warm and soft',
        dark: false,
        colors: {
            background: '#f4ecd8',
            foreground: '#594b36',
            sidebar: '#e8dcc2',
            surface: '#eee3cb',
            border: '#d5c6a7',
            primary: '#94652e'
        }
    },
    {
        id: 'graphite',
        name: 'Graphite',
        description: 'Soft charcoal black',
        dark: true,
        colors: {
            background: '#252525',
            foreground: '#dedede',
            sidebar: '#1c1c1c',
            surface: '#2c2c2c',
            border: '#404040',
            primary: '#a3a3a3'
        }
    },
    {
        id: 'amoled',
        name: 'AMOLED Black',
        description: 'Pure black workspace',
        dark: true,
        colors: {
            background: '#000000',
            foreground: '#e5e5e5',
            sidebar: '#101010',
            surface: '#141414',
            border: '#262626',
            primary: '#38bdf8'
        }
    },
    {
        id: 'nord',
        name: 'Nord Frost',
        description: 'Cool Nordic colors',
        dark: true,
        colors: {
            background: '#2e3440',
            foreground: '#d8dee9',
            sidebar: '#242933',
            surface: '#3b4252',
            border: '#434c5e',
            primary: '#88c0d0'
        }
    },
    {
        id: 'forest',
        name: 'Forest',
        description: 'Natural muted greens',
        dark: true,
        colors: {
            background: '#172820',
            foreground: '#d1e5d8',
            sidebar: '#102019',
            surface: '#20352a',
            border: '#30483a',
            primary: '#6dbb87'
        }
    },
    {
        id: 'dracula',
        name: 'Dracula',
        description: 'Vibrant purple accents',
        dark: true,
        colors: {
            background: '#282a36',
            foreground: '#f8f8f2',
            sidebar: '#21222c',
            surface: '#303241',
            border: '#44475a',
            primary: '#bd93f9'
        }
    },
    {
        id: 'ocean',
        name: 'Ocean Deep',
        description: 'Deep teal and cyan',
        dark: true,
        colors: {
            background: '#10252e',
            foreground: '#cde8eb',
            sidebar: '#0b1c24',
            surface: '#18323d',
            border: '#28434d',
            primary: '#2dd4bf'
        }
    },
    {
        id: 'solarized',
        name: 'Solarized Dark',
        description: 'Muted developer palette',
        dark: true,
        colors: {
            background: '#002b36',
            foreground: '#93a1a1',
            sidebar: '#073642',
            surface: '#073642',
            border: '#28515b',
            primary: '#b58900'
        }
    },
    {
        id: 'paper',
        name: 'Paper',
        description: 'Minimal warm white',
        dark: false,
        colors: {
            background: '#faf9f6',
            foreground: '#44403c',
            sidebar: '#eeece7',
            surface: '#f5f3ef',
            border: '#d6d3d1',
            primary: '#78716c'
        }
    },
    {
        id: 'dark-sepia',
        name: 'Dark Sepia',
        description: 'Warm nighttime workspace',
        dark: true,
        colors: {
            background: '#29231d',
            foreground: '#e0cdb5',
            sidebar: '#211b16',
            surface: '#332b23',
            border: '#493c30',
            primary: '#d4a574'
        }
    }
]

export function getThemePreset(
    id: ResolvedTheme
): ThemePreset {
    return THEME_PRESETS.find(
        preset => preset.id === id
    ) ?? THEME_PRESETS[0]
}
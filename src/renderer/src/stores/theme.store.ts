import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme =
    | 'system'
    | 'light'
    | 'dark'
    | 'sepia'
    | 'graphite'
    | 'amoled'
    | 'nord'
    | 'forest'
    | 'dracula'
    | 'ocean'
    | 'solarized'
    | 'paper'
    | 'dark-sepia'

export type ResolvedTheme = Exclude<Theme, 'system'>

interface ThemeState {
    theme: Theme
    setTheme: (theme: Theme) => void
}

export const useThemeStore = create<ThemeState>()(
    persist(
        (set) => ({
            theme: 'system',

            setTheme: (theme) => {
                set({ theme })
            }
        }),
        {
            name: 'dataforge-theme'
        }
    )
)
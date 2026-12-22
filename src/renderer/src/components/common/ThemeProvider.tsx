import {
    useLayoutEffect,
    type ReactNode
} from 'react'

import {
    useThemeStore,
    type ResolvedTheme
} from '@/stores/theme.store'

const DARK_THEMES = new Set<ResolvedTheme>([
    'dark',
    'graphite',
    'amoled',
    'nord',
    'forest',
    'dracula',
    'ocean',
    'solarized',
    'dark-sepia'
])

interface ThemeProviderProps {
    children: ReactNode
}

export default function ThemeProvider({
    children
}: ThemeProviderProps): React.JSX.Element {

    const theme = useThemeStore(
        (state) => state.theme
    )

    useLayoutEffect(() => {

        const root = document.documentElement

        const media = window.matchMedia(
            '(prefers-color-scheme: dark)'
        )

        function applyTheme(): void {

            const resolvedTheme: ResolvedTheme =
                theme === 'system'
                    ? media.matches
                        ? 'dark'
                        : 'light'
                    : theme

            const isDark =
                DARK_THEMES.has(resolvedTheme)

            root.dataset.theme = resolvedTheme

            root.classList.toggle(
                'dark',
                isDark
            )

            root.style.colorScheme =
                isDark ? 'dark' : 'light'
        }

        applyTheme()

        media.addEventListener(
            'change',
            applyTheme
        )

        return () => {

            media.removeEventListener(
                'change',
                applyTheme
            )
        }

    }, [theme])

    return <>{children}</>
}
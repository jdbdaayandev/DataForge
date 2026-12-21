import {
    useEffect,
    type ReactNode
} from 'react'

import { useThemeStore } from '@/stores/theme.store'

interface ThemeProviderProps {
    children: ReactNode
}

export default function ThemeProvider({
    children
}: ThemeProviderProps): React.JSX.Element {

    const theme = useThemeStore(
        (state) => state.theme
    )

    useEffect(() => {
        const root = document.documentElement

        const media = window.matchMedia(
            '(prefers-color-scheme: dark)'
        )

        function applyTheme(): void {
            const isDark =
                theme === 'dark' ||
                (theme === 'system' && media.matches)

            root.classList.toggle('dark', isDark)
        }

        applyTheme()

        media.addEventListener('change', applyTheme)

        return () => {
            media.removeEventListener(
                'change',
                applyTheme
            )
        }
    }, [theme])

    return <>{children}</>
}
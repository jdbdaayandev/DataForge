import { useEffect } from 'react'

import {
    usePreferencesStore
} from '@/features/preferences/stores/preferences.store'

export function usePreferences(): void {

    const fontSize = usePreferencesStore(
        state => state.preferences.appearance.fontSize
    )

    useEffect(() => {

        const root = document.documentElement

        const previousRootSize = root.style.fontSize

        const previousBodySize = document.body.style.fontSize

        const safeFontSize = Number.isFinite(fontSize)

            ? Math.min(16, Math.max(12, fontSize))

            : 13

        const scale = safeFontSize / 13

        root.style.fontSize = `${16 * scale}px`

        document.body.style.fontSize = `${safeFontSize}px`

        return () => {

            root.style.fontSize = previousRootSize

            document.body.style.fontSize = previousBodySize
        }

    }, [fontSize])
}
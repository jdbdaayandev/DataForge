import { useEffect } from 'react'

import {
    useTabsStore
} from '@/features/workspace/stores/tabs.store'

export function useUnsavedChanges(): void {

    useEffect(() => {

        function handleBeforeUnload(
            event: BeforeUnloadEvent
        ): void {

            const hasUnsavedChanges = useTabsStore
                .getState()
                .tabs
                .some(tab => tab.dirty)

            if (!hasUnsavedChanges) {
                return
            }

            event.preventDefault()

            event.returnValue = ''
        }

        window.addEventListener(
            'beforeunload',
            handleBeforeUnload
        )

        return () => {

            window.removeEventListener(
                'beforeunload',
                handleBeforeUnload
            )
        }

    }, [])
}
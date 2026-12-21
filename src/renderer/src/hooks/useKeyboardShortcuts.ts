import { useEffect } from 'react'

import {
    commands,
    executeCommand
} from '@/commands/command.registry'

import {
    useTabsStore
} from '@/features/workspace/stores/tabs.store'

function normalizeShortcut(
    shortcut: string
): string {

    return shortcut
        .toLowerCase()
        .replace(/\s/g, '')
}

function getShortcut(
    event: KeyboardEvent
): string {

    const keys: string[] = []

    if (event.ctrlKey) keys.push('ctrl')

    if (event.altKey) keys.push('alt')

    if (event.shiftKey) keys.push('shift')

    if (event.metaKey) keys.push('meta')

    const key = event.key.toLowerCase()

    if (
        !['control', 'alt', 'shift', 'meta']
            .includes(key)
    ) {
        keys.push(key)
    }

    return keys.join('+')
}

function isEditable(
    target: EventTarget | null
): boolean {

    if (!(target instanceof HTMLElement)) {
        return false
    }

    return (

        target.isContentEditable ||

        target.tagName === 'INPUT' ||

        target.tagName === 'TEXTAREA' ||

        target.tagName === 'SELECT' ||

        Boolean(target.closest('.monaco-editor'))
    )
}

function switchTab(
    direction: number
): void {

    const state = useTabsStore.getState()

    const currentIndex = state.tabs.findIndex(

        tab => tab.id === state.activeTabId
    )

    const nextIndex = (

        currentIndex +
        direction +
        state.tabs.length

    ) % state.tabs.length

    const nextTab = state.tabs[nextIndex]

    if (nextTab) {

        state.setActiveTab(nextTab.id)
    }
}

export function useKeyboardShortcuts(): void {

    useEffect(() => {

        function handleKeyDown(
            event: KeyboardEvent
        ): void {

            if (
                event.defaultPrevented ||
                event.repeat ||
                event.isComposing ||
                document.querySelector('dialog[open]')
            ) {
                return
            }

            const shortcut = getShortcut(event)

            // Workspace-level shortcuts.

            if (shortcut === 'ctrl+w') {

                event.preventDefault()

                const state = useTabsStore.getState()

                state.closeTab(state.activeTabId)

                return
            }

            if (shortcut === 'ctrl+tab') {

                event.preventDefault()

                switchTab(1)

                return
            }

            if (shortcut === 'ctrl+shift+tab') {

                event.preventDefault()

                switchTab(-1)

                return
            }

            if (shortcut === 'ctrl+n') {

                event.preventDefault()

                void executeCommand('query.new')

                return
            }

            // Do not interfere with text editing.

            if (isEditable(event.target)) {
                return
            }

            const command = Object
                .values(commands)
                .find(item => {

                    if (
                        !item.shortcut ||
                        item.enabled === false
                    ) {
                        return false
                    }

                    return (

                        normalizeShortcut(item.shortcut) ===
                        shortcut
                    )
                })

            if (!command) {
                return
            }

            event.preventDefault()

            void executeCommand(command.id)
        }

        window.addEventListener(
            'keydown',
            handleKeyDown
        )

        return () => {

            window.removeEventListener(
                'keydown',
                handleKeyDown
            )
        }

    }, [])
}
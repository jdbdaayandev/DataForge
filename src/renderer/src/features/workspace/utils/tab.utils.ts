import {
    House,
    Table2,
    FileCode
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import type {
    WorkspaceTab
} from '../types/tab.types'

import {
    getNodeIcon
} from '@/features/explorer/utils/explorer.utils'

export const HOME_TAB_ID = 'home'

export function getTabIcon(
    tab: WorkspaceTab
): LucideIcon {

    switch (tab.type) {

        case 'home':
            return House

        case 'table':
            return Table2

        case 'query':
            return FileCode

        case 'object':
            return getNodeIcon(tab.node.type)
    }
}

export function getTabDescription(
    tab: WorkspaceTab
): string {

    if (tab.type === 'home') {
        return 'DataForge Studio Home'
    }

    if (tab.type === 'query') {

        return [
            tab.databaseName,
            tab.title
        ]
            .filter(Boolean)
            .join(' / ')
    }

    return [
        tab.node.connectionId,
        tab.node.databaseName,
        tab.node.name
    ]
        .filter(Boolean)
        .join(' / ')
}
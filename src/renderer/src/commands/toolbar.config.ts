import type { CommandId } from './command.types'

export interface ToolbarItem {
    command: CommandId
    label?: string
}

export interface ToolbarGroup {
    id: string
    items: ToolbarItem[]
}

export const toolbarGroups: ToolbarGroup[] = [
    {
        id: 'connections',
        items: [
            {
                command: 'connection.new',
                label: 'Connection'
            }
        ]
    },
    {
        id: 'development',
        items: [
            {
                command: 'query.new',
                label: 'Query'
            },
            {
                command: 'table.new',
                label: 'Table'
            },
            {
                command: 'tools.erd',
                label: 'Model'
            }
        ]
    },
    {
        id: 'data-management',
        items: [
            {
                command: 'tools.import',
                label: 'Import'
            },
            {
                command: 'tools.export',
                label: 'Export'
            },
            {
                command: 'tools.backup',
                label: 'Backup'
            },
            {
                command: 'tools.restore',
                label: 'Restore'
            }
        ]
    },
    {
        id: 'utilities',
        items: [
            {
                command: 'database.refresh',
                label: 'Refresh'
            }
        ]
    }
]
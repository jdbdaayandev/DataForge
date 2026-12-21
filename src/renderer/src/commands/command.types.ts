import type { LucideIcon } from 'lucide-react'

export type CommandId =
    | 'connection.new'
    | 'connection.open'
    | 'connection.connect'
    | 'connection.disconnect'
    | 'query.new'
    | 'file.save'
    | 'app.preferences'
    | 'app.exit'
    | 'edit.undo'
    | 'edit.redo'
    | 'edit.cut'
    | 'edit.copy'
    | 'edit.paste'
    | 'edit.selectAll'
    | 'view.toggleSidebar'
    | 'view.lightTheme'
    | 'view.darkTheme'
    | 'view.systemTheme'
    | 'database.refresh'
    | 'table.new'
    | 'tools.erd'
    | 'tools.backup'
    | 'tools.restore'
    | 'tools.import'
    | 'tools.export'
    | 'window.minimize'
    | 'window.maximize'
    | 'help.documentation'
    | 'help.about'

export interface Command {
    id: CommandId
    label: string
    icon?: LucideIcon
    shortcut?: string
    enabled?: boolean
    execute: () => void | Promise<void>
}

export type MenuItem =
    | {
        type: 'command'
        command: CommandId
    }
    | {
        type: 'separator'
    }

export interface MenuDefinition {
    label: string
    items: MenuItem[]
}
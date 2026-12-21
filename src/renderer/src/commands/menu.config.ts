import type {
    CommandId,
    MenuItem,
    MenuDefinition
} from './command.types'

function command(id: CommandId): MenuItem {
    return {
        type: 'command',
        command: id
    }
}

function separator(): MenuItem {
    return {
        type: 'separator'
    }
}

export const applicationMenus: MenuDefinition[] = [

    {
        label: 'File',

        items: [
            command('connection.new'),
            command('connection.open'),

            separator(),

            command('query.new'),
            command('file.save'),

            separator(),

            command('app.preferences'),

            separator(),

            command('app.exit')
        ]
    },

    {
        label: 'Edit',

        items: [
            command('edit.undo'),
            command('edit.redo'),

            separator(),

            command('edit.cut'),
            command('edit.copy'),
            command('edit.paste'),

            separator(),

            command('edit.selectAll')
        ]
    },

    {
        label: 'View',

        items: [
            command('view.toggleSidebar'),

            separator(),

            command('view.lightTheme'),
            command('view.darkTheme'),
            command('view.systemTheme')
        ]
    },

    {
        label: 'Database',

        items: [
            command('connection.connect'),
            command('connection.disconnect'),

            separator(),

            command('database.refresh'),

            separator(),

            command('table.new')
        ]
    },

    {
        label: 'Tools',

        items: [
            command('tools.erd'),

            separator(),

            command('tools.backup'),
            command('tools.restore'),

            separator(),

            command('tools.import'),
            command('tools.export')
        ]
    },

    {
        label: 'Window',

        items: [
            command('window.minimize'),
            command('window.maximize')
        ]
    },

    {
        label: 'Help',

        items: [
            command('help.documentation'),

            separator(),

            command('help.about')
        ]
    }
]
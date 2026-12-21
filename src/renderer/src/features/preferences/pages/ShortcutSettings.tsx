import {
    commands
} from '@/commands/command.registry'

const workspaceShortcuts = [

    {
        label: 'Close active tab',
        shortcut: 'Ctrl+W'
    },

    {
        label: 'Next tab',
        shortcut: 'Ctrl+Tab'
    },

    {
        label: 'Previous tab',
        shortcut: 'Ctrl+Shift+Tab'
    }
]

export default function ShortcutSettings():
    React.JSX.Element {

    const commandShortcuts = Object
        .values(commands)
        .filter(command =>

            command.shortcut &&
            command.enabled !== false
        )
        .map(command => ({

            label: command.label,

            shortcut: command.shortcut!
        }))

    const shortcuts = [

        ...commandShortcuts,

        ...workspaceShortcuts
    ]

    return (

        <div>

            <p className="mb-4 text-xs text-muted">

                Available keyboard shortcuts in DataForge Studio.

            </p>

            <div
                className="
                    overflow-hidden rounded-lg
                    border border-border
                "
            >

                <table className="w-full text-left text-xs">

                    <thead className="bg-surface">

                        <tr>

                            <th className="px-3 py-3">

                                Action

                            </th>

                            <th className="px-3 py-3">

                                Shortcut

                            </th>

                        </tr>

                    </thead>

                    <tbody>

                        {shortcuts.map(item => (

                            <tr
                                key={item.label}
                                className="
                                    border-t border-border
                                    hover:bg-secondary
                                "
                            >

                                <td className="px-3 py-3">

                                    {item.label}

                                </td>

                                <td className="px-3 py-3">

                                    <div className="flex gap-1">

                                        {item.shortcut
                                            .split('+')
                                            .map((key, index) => (

                                                <kbd
                                                    key={index}
                                                    className="
                                                        rounded border
                                                        border-border
                                                        bg-surface px-1.5
                                                        py-0.5 font-mono
                                                        text-[10px]
                                                    "
                                                >

                                                    {key}

                                                </kbd>

                                            ))
                                        }

                                    </div>

                                </td>

                            </tr>

                        ))}

                    </tbody>

                </table>

            </div>

        </div>
    )
}
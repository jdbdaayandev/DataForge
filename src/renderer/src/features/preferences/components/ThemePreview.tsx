import type {
    ThemePreset
} from '@/themes/theme.registry'

interface ThemePreviewProps {
    preset: ThemePreset
}

export default function ThemePreview({
    preset
}: ThemePreviewProps): React.JSX.Element {

    const { colors } = preset

    return (
        <div
            aria-hidden="true"
            className="flex h-24 flex-col overflow-hidden rounded-md border"
            style={{
                backgroundColor: colors.background,
                borderColor: colors.border
            }}
        >
            {/* Window title bar */}

            <div
                className="flex h-4 shrink-0 items-center gap-1 px-2"
                style={{
                    backgroundColor: colors.surface,
                    borderBottom: `1px solid ${colors.border}`
                }}
            >
                <div
                    className="size-1.5 rounded-full"
                    style={{
                        backgroundColor: colors.primary
                    }}
                />

                <div
                    className="h-1 w-10 rounded"
                    style={{
                        backgroundColor: colors.foreground,
                        opacity: 0.5
                    }}
                />
            </div>

            <div className="flex min-h-0 flex-1">

                {/* Sidebar */}

                <div
                    className="w-1/4 shrink-0 space-y-2 p-1.5"
                    style={{
                        backgroundColor: colors.sidebar,
                        borderRight: `1px solid ${colors.border}`
                    }}
                >
                    {[0, 1, 2, 3].map(line => (
                        <div
                            key={line}
                            className="h-1 rounded"
                            style={{
                                backgroundColor:
                                    line === 2
                                        ? colors.primary
                                        : colors.foreground,

                                opacity: line === 2 ? 0.9 : 0.25,

                                marginLeft: line > 0 ? 4 : 0
                            }}
                        />
                    ))}
                </div>

                {/* Workspace */}

                <div className="flex min-w-0 flex-1 flex-col">

                    {/* Query tab */}

                    <div
                        className="h-3 shrink-0"
                        style={{
                            backgroundColor: colors.surface
                        }}
                    >
                        <div
                            className="h-full w-1/3 border-b-2"
                            style={{
                                backgroundColor: colors.background,
                                borderColor: colors.primary
                            }}
                        />
                    </div>

                    {/* SQL editor */}

                    <div className="flex-1 space-y-1.5 p-2">

                        <div
                            className="h-1 w-1/3 rounded"
                            style={{
                                backgroundColor: colors.primary
                            }}
                        />

                        <div
                            className="h-1 w-3/4 rounded"
                            style={{
                                backgroundColor: colors.foreground,
                                opacity: 0.4
                            }}
                        />

                    </div>

                    {/* Result grid */}

                    <div
                        className="shrink-0 border-t"
                        style={{
                            borderColor: colors.border
                        }}
                    >
                        {[0, 1, 2].map(row => (
                            <div
                                key={row}
                                className="flex h-2.5"
                                style={{
                                    backgroundColor:
                                        row === 0
                                            ? colors.surface
                                            : colors.background
                                }}
                            >
                                {[0, 1, 2].map(column => (
                                    <div
                                        key={column}
                                        className="flex flex-1 items-center border-r border-b px-1"
                                        style={{
                                            borderColor: colors.border
                                        }}
                                    >
                                        <div
                                            className="h-0.5 w-full rounded"
                                            style={{
                                                backgroundColor:
                                                    colors.foreground,
                                                opacity: 0.3
                                            }}
                                        />
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    )
}
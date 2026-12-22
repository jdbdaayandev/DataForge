import {
    Sun,
    Moon,
    Monitor,
    Check
} from 'lucide-react'

import { useThemeStore } from '@/stores/theme.store'

import {
    THEME_PRESETS,
    getThemePreset
} from '@/themes/theme.registry'

import {
    usePreferencesStore
} from '../stores/preferences.store'

import PreferenceRow from '../components/PreferenceRow'
import ThemePreview from '../components/ThemePreview'

import { cn } from '@/lib/utils'

export default function AppearanceSettings():
    React.JSX.Element {

    const theme = useThemeStore(
        state => state.theme
    )

    const setTheme = useThemeStore(
        state => state.setTheme
    )

    const fontSize = usePreferencesStore(
        state => state.preferences.appearance.fontSize
    )

    const updatePreference = usePreferencesStore(
        state => state.updatePreference
    )

    return (
        <div className="space-y-6">

            {/* Color theme */}

            <section>

                <h3 className="mb-2 text-xs font-semibold">
                    Color theme
                </h3>

                <p className="mb-4 text-[11px] text-muted">
                    Personalize your DataForge Studio workspace.
                    Changes are applied automatically.
                </p>

                {/* System theme */}

                <button
                    type="button"
                    aria-pressed={theme === 'system'}
                    onClick={() => setTheme('system')}
                    className={cn(
                        'mb-4 flex w-full items-center gap-3',
                        'rounded-lg border p-3 text-left',
                        'transition-colors',

                        theme === 'system'
                            ? 'border-primary bg-primary/5'
                            : 'border-border hover:bg-secondary'
                    )}
                >
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-secondary">
                        <Monitor size={20} />
                    </div>

                    <div className="min-w-0 flex-1">

                        <div className="text-xs font-medium">
                            Follow system theme
                        </div>

                        <p className="mt-1 text-[11px] text-muted">
                            Automatically match your operating system.
                        </p>

                    </div>

                    {theme === 'system' && (
                        <Check
                            size={16}
                            className="shrink-0 text-primary"
                        />
                    )}

                </button>

                {/* Theme gallery */}

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">

                    {THEME_PRESETS.map(preset => {

                        const selected = theme === preset.id

                        const Icon = preset.dark
                            ? Moon
                            : Sun

                        return (
                            <button
                                key={preset.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setTheme(preset.id)}
                                className={cn(
                                    'relative min-w-0 rounded-lg border',
                                    'p-2 text-left transition-colors',

                                    selected
                                        ? 'border-primary bg-primary/5'
                                        : 'border-border hover:bg-secondary'
                                )}
                            >

                                <ThemePreview preset={preset} />

                                <div className="mt-3 flex items-center gap-2">

                                    <Icon
                                        size={13}
                                        className="shrink-0 text-muted"
                                    />

                                    <span className="min-w-0 flex-1 truncate text-xs font-medium">
                                        {preset.name}
                                    </span>

                                    {selected && (
                                        <Check
                                            size={14}
                                            className="shrink-0 text-primary"
                                        />
                                    )}

                                </div>

                                <p className="mt-1 truncate text-[10px] text-muted">
                                    {preset.description}
                                </p>

                                {/* Palette colors */}

                                <div
                                    aria-hidden="true"
                                    className="mt-3 flex items-center gap-1.5"
                                >
                                    {[
                                        preset.colors.background,
                                        preset.colors.sidebar,
                                        preset.colors.foreground,
                                        preset.colors.primary
                                    ].map((color, index) => (
                                        <span
                                            key={index}
                                            className="size-3 rounded-full border border-border"
                                            style={{
                                                backgroundColor: color
                                            }}
                                        />
                                    ))}
                                </div>

                            </button>
                        )
                    })}

                </div>

                {/* Current selection */}

                <div className="mt-4 flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2">

                    <span className="size-2 rounded-full bg-success" />

                    <span className="text-[11px] text-muted">
                        Active theme:
                    </span>

                    <span className="text-xs font-medium">
                        {theme === 'system'
                            ? 'System'
                            : getThemePreset(theme).name}
                    </span>

                </div>

            </section>

            {/* Interface preferences */}

            <section className="border-t border-border pt-5">

                <h3 className="mb-3 text-xs font-semibold">
                    Interface
                </h3>

                <PreferenceRow
                    title="Interface font size"
                    description="Adjust the application's base text scale."
                >
                    <select
                        aria-label="Interface font size"
                        value={fontSize}
                        onChange={event => {
                            updatePreference('appearance', {
                                fontSize: Number(event.target.value)
                            })
                        }}
                        className="
                            h-8 rounded-md border border-border
                            bg-background px-3 text-xs
                        "
                    >
                        {[12, 13, 14, 15, 16].map(size => (
                            <option key={size} value={size}>
                                {size}px
                            </option>
                        ))}
                    </select>
                </PreferenceRow>

            </section>

        </div>
    )
}
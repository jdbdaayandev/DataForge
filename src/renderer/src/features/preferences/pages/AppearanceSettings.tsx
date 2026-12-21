import {
    Sun,
    Moon,
    Monitor,
    Check
} from 'lucide-react'

import type { LucideIcon } from 'lucide-react'

import {
    useThemeStore
} from '@/stores/theme.store'

import type {
    Theme
} from '@/stores/theme.store'

import {
    usePreferencesStore
} from '../stores/preferences.store'

import PreferenceRow from '../components/PreferenceRow'

import { cn } from '@/lib/utils'

const themes: {
    value: Theme
    label: string
    icon: LucideIcon
}[] = [

    {
        value: 'light',
        label: 'Light',
        icon: Sun
    },

    {
        value: 'dark',
        label: 'Dark',
        icon: Moon
    },

    {
        value: 'system',
        label: 'System',
        icon: Monitor
    }
]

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

        <div>

            <h3 className="mb-2 text-xs font-semibold">

                Color theme

            </h3>

            <p className="mb-4 text-[11px] text-muted">

                Choose your preferred application appearance.

            </p>

            <div className="grid grid-cols-3 gap-3">

                {themes.map(item => {

                    const Icon = item.icon

                    const dark = item.value === 'dark'

                    const selected = theme === item.value

                    return (

                        <button
                            key={item.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setTheme(item.value)}
                            className={cn(

                                'relative rounded-lg border',
                                'p-2 text-left transition-colors',

                                selected

                                    ? 'border-primary bg-primary/5'

                                    : 'border-border hover:bg-secondary'
                            )}
                        >

                            <div
                                className={cn(

                                    'mb-3 flex h-20 flex-col',
                                    'overflow-hidden rounded-md border',

                                    dark

                                        ? 'border-slate-700 bg-slate-900'

                                        : 'border-slate-200 bg-white'
                                )}
                            >

                                <div
                                    className={cn(

                                        'h-3 shrink-0',

                                        dark

                                            ? 'bg-slate-700'

                                            : 'bg-slate-200'
                                    )}
                                />

                                <div className="flex flex-1">

                                    <div
                                        className={cn(

                                            'w-1/4',

                                            dark

                                                ? 'bg-slate-800'

                                                : 'bg-slate-100'
                                        )}
                                    />

                                    <div className="flex-1 space-y-2 p-2">

                                        {[0, 1, 2].map(line => (

                                            <div
                                                key={line}
                                                className={cn(

                                                    'h-1.5 rounded',

                                                    dark

                                                        ? 'bg-slate-700'

                                                        : 'bg-slate-200'
                                                )}
                                            />

                                        ))}

                                    </div>

                                </div>

                            </div>

                            <div className="flex items-center gap-2">

                                <Icon size={14} />

                                <span className="flex-1 text-xs">

                                    {item.label}

                                </span>

                                {selected && (

                                    <Check
                                        size={14}
                                        className="text-primary"
                                    />

                                )}

                            </div>

                        </button>
                    )
                })}

            </div>

            <div className="mt-5">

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

            </div>

        </div>
    )
}
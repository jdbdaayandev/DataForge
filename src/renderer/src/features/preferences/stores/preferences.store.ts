import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type {
    AppPreferences,
    PreferenceCategory
} from '../types/preferences.types'

import {
    DEFAULT_PREFERENCES
} from '../config/preferences.config'

interface PreferencesState {

    preferences: AppPreferences

    open: boolean

    category: PreferenceCategory

    openPreferences: (
        category?: PreferenceCategory
    ) => void

    closePreferences: () => void

    setCategory: (
        category: PreferenceCategory
    ) => void

    updatePreference: <
        K extends keyof AppPreferences
    >(
        category: K,
        values: Partial<AppPreferences[K]>
    ) => void

    resetPreferences: () => void
}

export const usePreferencesStore =
    create<PreferencesState>()(

        persist(

            (set) => ({

                preferences: DEFAULT_PREFERENCES,

                open: false,

                category: 'general',

                openPreferences: (
                    category = 'general'
                ) => {

                    set({
                        open: true,
                        category
                    })
                },

                closePreferences: () => {

                    set({
                        open: false
                    })
                },

                setCategory: (category) => {

                    set({
                        category
                    })
                },

                updatePreference: (category, values) => {

                    set(state => ({

                        preferences: {

                            ...state.preferences,

                            [category]: {

                                ...state.preferences[category],

                                ...values
                            }
                        }
                    }))
                },

                resetPreferences: () => {

                    set({
                        preferences: DEFAULT_PREFERENCES
                    })
                }
            }),

            {

                name: 'dataforge-preferences',

                version: 1,

                partialize: (state) => ({

                    preferences: state.preferences
                })
            }
        )
    )
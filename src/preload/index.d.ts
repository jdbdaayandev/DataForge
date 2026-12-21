import type {
    DataForgeAPI
} from '../shared/types/window.types'

declare global {

    interface Window {

        dataforge: DataForgeAPI
    }
}

export {}
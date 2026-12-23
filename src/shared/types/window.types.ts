import type {
    DatabaseAPI
} from './database-api.types'

import type { TransferFileAPI } from './transfer-file.types'

export interface WindowAPI {

    minimize(): Promise<void>

    maximize(): Promise<boolean>

    close(): Promise<void>

    isMaximized(): Promise<boolean>

    onStateChanged(
        callback: (maximized: boolean) => void
    ): () => void
}

export interface DataForgeAPI {

    window: WindowAPI

    database: DatabaseAPI

    transferFile: TransferFileAPI
}
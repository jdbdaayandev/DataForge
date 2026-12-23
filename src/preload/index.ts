import {
    contextBridge,
    ipcRenderer
} from 'electron'

import type {
    IpcRendererEvent
} from 'electron'

import {
    IPC_CHANNELS
} from '../shared/constants/ipc.channels'

import type {
    DataForgeAPI
} from '../shared/types/window.types'

import {
    databaseAPI
} from './database.api'

import { transferFileAPI } from './transfer-file.api'

const api: DataForgeAPI = {

    window: {

        minimize: () => ipcRenderer.invoke(
            IPC_CHANNELS.WINDOW.MINIMIZE
        ),

        maximize: () => ipcRenderer.invoke(
            IPC_CHANNELS.WINDOW.MAXIMIZE
        ),

        close: () => ipcRenderer.invoke(
            IPC_CHANNELS.WINDOW.CLOSE
        ),

        isMaximized: () => ipcRenderer.invoke(
            IPC_CHANNELS.WINDOW.IS_MAXIMIZED
        ),

        onStateChanged: callback => {

            const listener = (
                _event: IpcRendererEvent,
                maximized: boolean
            ): void => {

                callback(maximized)
            }

            ipcRenderer.on(
                IPC_CHANNELS.WINDOW.STATE_CHANGED,
                listener
            )

            return () => {

                ipcRenderer.removeListener(
                    IPC_CHANNELS.WINDOW.STATE_CHANGED,
                    listener
                )
            }
        }
    },

    database: databaseAPI,

    transferFile: transferFileAPI
}

contextBridge.exposeInMainWorld(
    'dataforge',
    api
)
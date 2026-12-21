import {
    BrowserWindow,
    ipcMain,
    type IpcMainInvokeEvent
} from 'electron'

import { IPC_CHANNELS } from '../../shared/constants/ipc.channels'

function getWindow(
    event: IpcMainInvokeEvent
): BrowserWindow {

    const window = BrowserWindow.fromWebContents(
        event.sender
    )

    if (
        !window ||
        window.isDestroyed() ||
        event.senderFrame !== event.sender.mainFrame
    ) {
        throw new Error('Invalid window request.')
    }

    return window
}

export function registerWindowIPC(): void {

    ipcMain.handle(
        IPC_CHANNELS.WINDOW.MINIMIZE,
        (event) => {
            getWindow(event).minimize()
        }
    )

    ipcMain.handle(
        IPC_CHANNELS.WINDOW.MAXIMIZE,
        (event) => {

            const window = getWindow(event)

            if (window.isMaximized()) {
                window.unmaximize()
            } else {
                window.maximize()
            }

            return window.isMaximized()
        }
    )

    ipcMain.handle(
        IPC_CHANNELS.WINDOW.CLOSE,
        (event) => {
            getWindow(event).close()
        }
    )

    ipcMain.handle(
        IPC_CHANNELS.WINDOW.IS_MAXIMIZED,
        (event) => {
            return getWindow(event).isMaximized()
        }
    )
}

export function registerWindowEvents(
    window: BrowserWindow
): void {

    function notifyState(): void {

        if (
            window.isDestroyed() ||
            window.webContents.isDestroyed()
        ) {
            return
        }

        window.webContents.send(
            IPC_CHANNELS.WINDOW.STATE_CHANGED,
            window.isMaximized()
        )
    }

    window.on('maximize', notifyState)
    window.on('unmaximize', notifyState)
}
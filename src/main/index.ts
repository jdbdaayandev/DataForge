import {
    app,
    shell,
    BrowserWindow,
    dialog
} from 'electron'

import { join } from 'path'

import {
    electronApp,
    optimizer,
    is
} from '@electron-toolkit/utils'

import {
    registerWindowIPC,
    registerWindowEvents
} from './ipc/window.ipc'

import {
    registerDatabaseIPC,
    registerDatabaseWindow,
    unregisterDatabaseIPC
} from './ipc/database.ipc'

import {
    registerDatabaseDrivers,
    connectionManager,
    connectionRepository,
    credentialService
} from './database'

let shutdownStarted = false

const hasInstanceLock =
    app.requestSingleInstanceLock()

// -----------------------------------------
// Create main application window
// -----------------------------------------

function createWindow(): void {

    const mainWindow = new BrowserWindow({

        width: 1440,

        height: 900,

        minWidth: 900,

        minHeight: 600,

        show: false,

        title: 'DataForge Studio',

        frame: false,

        autoHideMenuBar: true,

        backgroundColor: '#ffffff',

        webPreferences: {

            preload: join(
                __dirname,
                '../preload/index.js'
            ),

            sandbox: true,

            contextIsolation: true,

            nodeIntegration: false,

            webSecurity: true
        }
    })

    // Authorize this window to use database IPC.

    registerDatabaseWindow(mainWindow)

    registerWindowEvents(mainWindow)

    mainWindow.on('ready-to-show', () => {

        mainWindow.show()
    })

    // -------------------------------------
    // Unsaved changes protection
    // -------------------------------------

    mainWindow.webContents.on(
        'will-prevent-unload',
        event => {

            const choice = dialog.showMessageBoxSync(
                mainWindow,
                {
                    type: 'warning',

                    title: 'Unsaved Changes',

                    message: 'You have unsaved changes.',

                    detail:
                        'Closing or reloading DataForge Studio ' +
                        'will discard your unsaved changes.',

                    buttons: [
                        'Keep Editing',
                        'Discard Changes'
                    ],

                    defaultId: 0,

                    cancelId: 0,

                    noLink: true
                }
            )

            if (choice === 1) {

                event.preventDefault()
            }
        }
    )

    // -------------------------------------
    // External links
    // -------------------------------------

    mainWindow.webContents.setWindowOpenHandler(
        ({ url }) => {

            try {

                const parsedUrl = new URL(url)

                if (
                    parsedUrl.protocol === 'https:' ||
                    parsedUrl.protocol === 'http:'
                ) {

                    void shell.openExternal(url)
                        .catch(() => undefined)
                }

            } catch {

                // Ignore invalid URLs.
            }

            return {
                action: 'deny'
            }
        }
    )

    mainWindow.webContents.on(
        'will-navigate',
        event => {

            event.preventDefault()
        }
    )

    mainWindow.webContents.on(
        'will-redirect',
        event => {

            event.preventDefault()
        }
    )

    mainWindow.webContents.on(
        'will-attach-webview',
        event => {

            event.preventDefault()
        }
    )

    // -------------------------------------
    // Load React renderer
    // -------------------------------------

    if (
        is.dev &&
        process.env.ELECTRON_RENDERER_URL
    ) {

        void mainWindow.loadURL(
            process.env.ELECTRON_RENDERER_URL
        )

    } else {

        void mainWindow.loadFile(
            join(
                __dirname,
                '../renderer/index.html'
            )
        )
    }
}

// -----------------------------------------
// Application initialization
// -----------------------------------------

async function initializeApplication(): Promise<void> {

    electronApp.setAppUserModelId(
        'com.dataforge.studio'
    )

    app.on(
        'browser-window-created',
        (_, window) => {

            optimizer.watchWindowShortcuts(window)
        }
    )

    // Register database drivers.

    registerDatabaseDrivers()

    // Initialize connection storage.

    await connectionRepository.initialize()

    const storageStatus =
        credentialService.getStatus()

    if (!storageStatus.available) {

        console.warn(storageStatus.message)
    }

    // Start database health monitoring.

    connectionManager.startHealthMonitoring()

    // Register IPC handlers.

    registerWindowIPC()

    registerDatabaseIPC()

    // Create main application window.

    createWindow()

    app.on('activate', () => {

        if (
            BrowserWindow.getAllWindows().length === 0
        ) {

            createWindow()
        }
    })
}

// -----------------------------------------
// Single-instance protection
// -----------------------------------------

if (!hasInstanceLock) {

    app.quit()

} else {

    app.on('second-instance', () => {

        const window =
            BrowserWindow.getAllWindows()[0]

        if (!window) {
            return
        }

        if (window.isMinimized()) {

            window.restore()
        }

        window.focus()
    })

    void app.whenReady()

        .then(initializeApplication)

        .catch(() => {

            dialog.showErrorBox(
                'DataForge Studio',
                'Unable to initialize the application. ' +
                'Please check your local connection storage.'
            )

            app.quit()
        })
}

// -----------------------------------------
// Window lifecycle
// -----------------------------------------

app.on('window-all-closed', () => {

    if (process.platform !== 'darwin') {

        app.quit()
    }
})

// -----------------------------------------
// Graceful shutdown
// -----------------------------------------

app.on('will-quit', event => {

    if (!hasInstanceLock || shutdownStarted) {
        return
    }

    event.preventDefault()

    shutdownStarted = true

    unregisterDatabaseIPC()

    const forceExitTimer = setTimeout(
        () => {

            app.exit(0)
        },
        10000
    )

    void connectionManager.shutdown()

        .catch(() => {

            console.error(
                'Database connection cleanup failed.'
            )
        })

        .finally(() => {

            clearTimeout(forceExitTimer)

            app.exit(0)
        })
})
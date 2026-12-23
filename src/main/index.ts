import { app, shell, BrowserWindow, dialog } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { registerTransferFileIPC, registerTransferFileWindow, unregisterTransferFileIPC } from './ipc/transfer-file.ipc'
import { registerWindowIPC, registerWindowEvents } from './ipc/window.ipc'
import { registerDatabaseIPC, registerDatabaseWindow, unregisterDatabaseIPC } from './ipc/database.ipc'
import { registerDatabaseDrivers, connectionManager, connectionRepository, credentialService } from './database'
import { createBrandIcon } from './windows/branding-icon'
import { createSplashWindow } from './windows/splash.window'

let shutdownStarted = false
let startupInProgress = false
let mainWindow: BrowserWindow | null = null
let splashWindow: BrowserWindow | null = null
const hasInstanceLock = app.requestSingleInstanceLock()

function closeSplash(): void {
    const window = splashWindow
    splashWindow = null
    if (window && !window.isDestroyed()) window.destroy()
}

async function createWindow(): Promise<void> {
    const window = new BrowserWindow({
        icon: createBrandIcon(),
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
            preload: join(__dirname, '../preload/index.js'),
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
            webSecurity: true
        }
    })
    mainWindow = window
    window.once('closed', () => {
        if (mainWindow === window) mainWindow = null
    })
    registerDatabaseWindow(window)
    registerTransferFileWindow(window)
    registerWindowEvents(window)

    window.webContents.on('will-prevent-unload', event => {
        const choice = dialog.showMessageBoxSync(window, {
            type: 'warning',
            title: 'Unsaved Changes',
            message: 'You have unsaved changes.',
            detail: 'Closing or reloading DataForge Studio will discard your unsaved changes.',
            buttons: ['Keep Editing', 'Discard Changes'],
            defaultId: 0,
            cancelId: 0,
            noLink: true
        })
        if (choice === 1) event.preventDefault()
    })
    window.webContents.setWindowOpenHandler(({ url }) => {
        try {
            const parsedUrl = new URL(url)
            if (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') {
                void shell.openExternal(url).catch(() => undefined)
            }
        } catch { /* Ignore invalid URLs. */ }
        return { action: 'deny' }
    })
    window.webContents.on('will-navigate', event => event.preventDefault())
    window.webContents.on('will-redirect', event => event.preventDefault())
    window.webContents.on('will-attach-webview', event => event.preventDefault())

    let timeout: ReturnType<typeof setTimeout> | undefined
    let onReady: () => void
    let onClosed: () => void
    let onGone: () => void
    const ready = new Promise<void>((resolve, reject) => {
        onReady = resolve
        onClosed = () => reject(new Error('Main window closed during startup.'))
        onGone = () => reject(new Error('Renderer stopped during startup.'))
        window.once('ready-to-show', onReady)
        window.once('closed', onClosed)
        window.webContents.once('render-process-gone', onGone)
        timeout = setTimeout(() => reject(new Error('Main window startup timed out.')), 60000)
    })
    try {
        const loading = is.dev && process.env.ELECTRON_RENDERER_URL
            ? window.loadURL(process.env.ELECTRON_RENDERER_URL)
            : window.loadFile(join(__dirname, '../renderer/index.html'))
        await Promise.all([ready, loading])
        if (window.isDestroyed()) throw new Error('Main window is unavailable.')
        window.show()
        closeSplash()
        window.focus()
    } catch (error) {
        if (!window.isDestroyed()) window.destroy()
        throw error
    } finally {
        clearTimeout(timeout)
        window.removeListener('ready-to-show', onReady!)
        window.removeListener('closed', onClosed!)
        if (!window.isDestroyed()) window.webContents.removeListener('render-process-gone', onGone!)
    }
}

function handleStartupFailure(error: unknown): void {
    console.error('DataForge startup failed:', error)
    closeSplash()
    dialog.showErrorBox('DataForge Studio', 'Unable to initialize the application. Please restart DataForge Studio and check the application logs.')
    app.quit()
}

async function initializeApplication(): Promise<void> {
    startupInProgress = true
    try {
        electronApp.setAppUserModelId('com.dataforge.studio')
        app.on('browser-window-created', (_, window) => {
            optimizer.watchWindowShortcuts(window)
        })
        splashWindow = createSplashWindow()
        registerDatabaseDrivers()
        await connectionRepository.initialize()
        const storageStatus = credentialService.getStatus()
        if (!storageStatus.available) console.warn(storageStatus.message)
        connectionManager.startHealthMonitoring()
        registerWindowIPC()
        registerDatabaseIPC()
        registerTransferFileIPC()
        await createWindow()
        app.on('activate', () => {
            if (startupInProgress || shutdownStarted || mainWindow) return
            startupInProgress = true
            void createWindow().catch(handleStartupFailure).finally(() => {
                startupInProgress = false
            })
        })
    } finally {
        startupInProgress = false
    }
}

if (!hasInstanceLock) {
    app.quit()
} else {
    app.on('second-instance', () => {
        const window = mainWindow?.isVisible() ? mainWindow : splashWindow
        if (!window || window.isDestroyed()) return
        if (window.isMinimized()) window.restore()
        if (window.isVisible()) window.focus()
    })
    void app.whenReady().then(initializeApplication).catch(handleStartupFailure)
}

app.on('window-all-closed', () => {
    if (!startupInProgress && process.platform !== 'darwin') app.quit()
})

app.on('will-quit', event => {
    if (!hasInstanceLock || shutdownStarted) return
    event.preventDefault()
    shutdownStarted = true
    closeSplash()
    unregisterDatabaseIPC()
    unregisterTransferFileIPC()
    const forceExitTimer = setTimeout(() => app.exit(0), 10000)
    void connectionManager.shutdown()
        .catch(() => console.error('Database connection cleanup failed.'))
        .finally(() => {
            clearTimeout(forceExitTimer)
            app.exit(0)
        })
})

export const IPC_CHANNELS = {
    WINDOW: {
        MINIMIZE: 'window:minimize',
        MAXIMIZE: 'window:maximize',
        CLOSE: 'window:close',
        IS_MAXIMIZED: 'window:is-maximized',
        STATE_CHANGED: 'window:state-changed'
    }
} as const
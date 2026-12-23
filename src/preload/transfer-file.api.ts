import { ipcRenderer } from 'electron'
import { TRANSFER_FILE_CHANNELS as CHANNELS } from '../shared/constants/transfer-file.channels'
import type { TransferFileAPI } from '../shared/types/transfer-file.types'

export const transferFileAPI: TransferFileAPI = {
    selectImport: format => ipcRenderer.invoke(CHANNELS.SELECT_IMPORT, format),
    selectExport: (format, suggestedName) => ipcRenderer.invoke(CHANNELS.SELECT_EXPORT, format, suggestedName),
    exportCsv: input => ipcRenderer.invoke(CHANNELS.EXPORT_CSV, input),
    exportJson: input => ipcRenderer.invoke(CHANNELS.EXPORT_JSON, input),
    exportSql: input => ipcRenderer.invoke(CHANNELS.EXPORT_SQL, input),
    exportXlsx: input => ipcRenderer.invoke(CHANNELS.EXPORT_XLSX, input),
    exportStatus: () => ipcRenderer.invoke(CHANNELS.EXPORT_STATUS),
    cancelExport: () => ipcRenderer.invoke(CHANNELS.EXPORT_CANCEL),
    reviewImport: input => ipcRenderer.invoke(CHANNELS.IMPORT_REVIEW, input),
    executeImport: input => ipcRenderer.invoke(CHANNELS.IMPORT_EXECUTE, input),
    importStatus: () => ipcRenderer.invoke(CHANNELS.IMPORT_STATUS),
    cancelImport: () => ipcRenderer.invoke(CHANNELS.IMPORT_CANCEL),
    release: token => ipcRenderer.invoke(CHANNELS.RELEASE, token)
}

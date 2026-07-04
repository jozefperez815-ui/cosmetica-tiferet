const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Config
  checkConfig: () => ipcRenderer.invoke('check-config'),
  saveSetting: (key, value) => ipcRenderer.invoke('save-setting', key, value),
  
  // Auth
  login: (email, password) => ipcRenderer.invoke('login', email, password),
  logout: () => ipcRenderer.invoke('logout'),
  
  // Printers
  getPrinters: () => ipcRenderer.invoke('get-printers'),
  savePrinter: (name, config) => ipcRenderer.invoke('save-printer', name, config),
  clearPrintQueue: () => ipcRenderer.invoke('clear-print-queue'),
  
  // Listener
  startListening: (storeId) => ipcRenderer.invoke('start-listening', storeId),
  stopListening: () => ipcRenderer.invoke('stop-listening'),
  
  // Events
  onListeningStatus: (callback) => ipcRenderer.on('listening-status', callback),
  onPrintJobReceived: (callback) => ipcRenderer.on('print-job-received', callback),
  onPrintJobSuccess: (callback) => ipcRenderer.on('print-job-success', callback),
  onPrintJobError: (callback) => ipcRenderer.on('print-job-error', callback)
});

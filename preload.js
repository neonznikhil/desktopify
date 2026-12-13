'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lastwave', {
  isElectron: true,
  downloadTrack: (args) => ipcRenderer.invoke('download:track', args),
  windowControl: (action) => ipcRenderer.send('window:control', action),
  onMediaKey: (cb) => {
    ipcRenderer.on('media-key', (_event, action) => cb(action));
  },
});

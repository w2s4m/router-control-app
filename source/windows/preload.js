'use strict';

const { contextBridge, ipcRenderer } = require('electron');

// Bridge contract (see ../README.md): the page calls
//   await window.electronAPI.request(url, bodyString) -> {status, body}
contextBridge.exposeInMainWorld('electronAPI', {
  request: (url, body) => ipcRenderer.invoke('ubus-request', url, body),
});

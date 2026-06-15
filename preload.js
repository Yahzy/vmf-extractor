'use strict';

const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('api', {
	// Paths
	getPaths:   ()        => ipcRenderer.invoke('paths:getAll'),
	addPath:    (p, type) => ipcRenderer.invoke('paths:add', p, type),
	removePath: (index)   => ipcRenderer.invoke('paths:remove', index),

	// Dialogs
	openDirectory: () => ipcRenderer.invoke('dialog:openDirectory'),
	openVMF:       () => ipcRenderer.invoke('dialog:openVMF'),

	// Extraction
	runExtraction:     (vmfPath) => ipcRenderer.invoke('extract:run', vmfPath),
	onLog:             (cb)      => ipcRenderer.on('extract:log', (_, msg) => cb(msg)),
	removeLogListener: ()        => ipcRenderer.removeAllListeners('extract:log'),
});
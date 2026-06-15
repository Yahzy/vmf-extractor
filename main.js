'use strict';

const {app, BrowserWindow, ipcMain, dialog, Menu} = require('electron');
const path = require('path');
const fs = require('fs');

const {ContentPathManager} = require('./src/paths');
const {VMFExtractor} = require('./src/extractor');

let mainWindow;
const pathManager = new ContentPathManager();

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1024,
        height: 640,
        minWidth: 720,
        minHeight: 560,
        backgroundColor: '#13151a',
		titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
		webPreferences: {
			preload: path.join(__dirname, 'preload.js'),
			contextIsolation: true,
			nodeIntegration: false,
		},
	});

	mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(() => {
	Menu.setApplicationMenu(null);
	createWindow();

	app.on('activate', () => {
		if (BrowserWindow.getAllWindows().length === 0) {
			createWindow();
		}
	});
});

app.on('window-all-closed', () => {
	if (process.platform !== 'darwin') {
		app.quit();
	}
});

ipcMain.handle('paths:getAll', () => pathManager.paths);

ipcMain.handle('paths:add', (_, dirPath, pathType) => {
	if (!fs.existsSync(dirPath)) {
		throw new Error(`Path does not exist: ${dirPath}`);
	}

	pathManager.addPath(dirPath, pathType);
	return pathManager.paths;
});

ipcMain.handle('paths:remove', (_, index) => {
	pathManager.removePath(index);
	return pathManager.paths;
});

ipcMain.handle('dialog:openDirectory', async () => {
	const result = await dialog.showOpenDialog(mainWindow, {
		properties: ['openDirectory'],
		title: 'Select content folder',
	});
	return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog:openVMF', async () => {
	const result = await dialog.showOpenDialog(mainWindow, {
		properties: ['openFile'],
		filters: [{name: 'VMF files', extensions: ['vmf']}],
		title: 'Select VMF file',
	});
	return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('extract:run', async (event, vmfPath) => {
	const contentPaths = pathManager.getAllContentPaths();

	if (contentPaths.length === 0) {
		throw new Error("No content paths configured.\nAdd at least one 'content' or 'addons' path.");
	}

	const extractor = new VMFExtractor(contentPaths, (msg) => {
		event.sender.send('extract:log', msg);
	});

	return extractor.extract(vmfPath);
});
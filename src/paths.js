'use strict';

const fs = require('fs');
const path = require('path');
const CONFIG_FILE = 'paths.json';

class ContentPathManager {
	constructor() {
		this.paths = [];
		this._loadConfig();
	}

	addPath(dirPath, pathType) {
		const already = this.paths.some(p => p.path === dirPath && p.type === pathType);

		if (!already) {
			this.paths.push({path: dirPath, type: pathType});
			this._saveConfig();
		}
	}

	removePath(index) {
		if (index >= 0 && index < this.paths.length) {
			this.paths.splice(index, 1);
			this._saveConfig();
		}
	}

	getPathsByType(type) {
		return this.paths.filter(p => p.type === type).map(p => p.path);
	}

	getAllContentPaths() {
		const contentPaths = [];

		for (const {path: dirPath, type} of this.paths) {
			if (type === 'content') {
				contentPaths.push(dirPath);
			} else if (type === 'addons' && fs.existsSync(dirPath)) {
				const subdirs = fs.readdirSync(dirPath)
				.map(name => path.join(dirPath, name))
				.filter(p => fs.statSync(p).isDirectory());

				contentPaths.push(...subdirs);
			}
		}

		return contentPaths;
	}

	_saveConfig() {
		try {
			fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.paths, null, 2), 'utf8');
		} catch (e) {
			console.error('Save error:', e.message);
		}
	}

	_loadConfig() {
		if (!fs.existsSync(CONFIG_FILE)) return;
		try {
			const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
			this.paths = JSON.parse(raw);
		} catch (e) {
			console.error('Load error:', e.message);
			this.paths = [];
		}
	}
}

module.exports = {ContentPathManager};
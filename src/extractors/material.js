'use strict';

const fs = require('fs');
const path = require('path');

class MaterialExtractor {
	constructor(directories = []) {
		this.directories = directories;
		this.missing = new Set();
	}

	findFiles(names) {
		const foundFiles = {};

		for (const name of names) {
			const files = this._findSingle(name);
			if (files.length > 0) {
				foundFiles[name] = files;
			} else {
				this.missing.add(name);
			}
		}

		return foundFiles;
	}

	_findSingle(name) {
		const cleanName = name.toLowerCase().replace(/\\/g, '/');

		for (const gameDir of this.directories) {
			const vmtPath = path.join(gameDir, 'materials', cleanName + '.vmt');

			if (fs.existsSync(vmtPath)) {
				const files = [vmtPath];
				files.push(...this._findTexturesFromVmt(vmtPath, gameDir));
				return files;
			}
		}

		return [];
	}

	_findTexturesFromVmt(vmtPath, gameDir) {
		const vtfFiles = [];

		try {
			const content = fs.readFileSync(vmtPath, 'utf8');
			const patterns = [
				/['"]?\$basetexture['"]?\s+['"]([^'"]+)['"]/gi,
				/['"]?\$basetexture['"]?\s+([^\s{}\[\]]+)/gi,
				/['"]?\$basetexture2['"]?\s+['"]([^'"]+)['"]/gi,
				/['"]?\$basetexture2['"]?\s+([^\s{}\[\]]+)/gi,
				/['"]?\$bumpmap['"]?\s+['"]([^'"]+)['"]/gi,
				/['"]?\$bumpmap['"]?\s+([^\s{}\[\]]+)/gi,
				/['"]?\$bumpmap2['"]?\s+['"]([^'"]+)['"]/gi,
				/['"]?\$bumpmap2['"]?\s+([^\s{}\[\]]+)/gi,
				/['"]?\$blendmodulatetexture['"]?\s+['"]([^'"]+)['"]/gi,
				/['"]?\$blendmodulatetexture['"]?\s+([^\s{}\[\]]+)/gi,
				/['"]?\$detail['"]?\s+['"]([^'"]+)['"]/gi,
				/['"]?\$detail['"]?\s+([^\s{}\[\]]+)/gi,
				/['"]?\$decaltexture['"]?\s+['"]([^'"]+)['"]/gi,
				/['"]?\$decaltexture['"]?\s+([^\s{}\[\]]+)/gi,
				/['"]?\$selfillummask['"]?\s+['"]([^'"]+)['"]/gi,
				/['"]?\$selfillummask['"]?\s+([^\s{}\[\]]+)/gi,
			];

			for (const pattern of patterns) {
				let match;

				while ((match = pattern.exec(content)) !== null) {
					const textureName = match[1].trim().replace(/\\/g, '/');
					if (!textureName) continue;

					const lower = textureName.toLowerCase();
					if (lower === 'env_cubemap' || lower === '_rt_camera') continue;

					for (const variant of [textureName, textureName.toLowerCase()]) {
						const vtfPath = path.join(gameDir, 'materials', variant + '.vtf');

						if (fs.existsSync(vtfPath) && !vtfFiles.includes(vtfPath)) {
							vtfFiles.push(vtfPath);
							break;
						}
					}
				}
			}
		} catch (_) {
			// Do nothing
		}

		return vtfFiles;
	}

	copyToDirectory(materialFiles, outputDir, preserveStructure = true) {
		fs.mkdirSync(outputDir, {recursive: true});

		for (const filePaths of Object.values(materialFiles)) {
			for (const filePath of filePaths) {
				try {
					let destPath;

					if (preserveStructure) {
						destPath = path.join(outputDir, this._getRelativePath(filePath));
						fs.mkdirSync(path.dirname(destPath), {recursive: true});
					} else {
						destPath = path.join(outputDir, path.basename(filePath));
					}

					fs.copyFileSync(filePath, destPath);
				} catch (_) {
					// Do nothing
				}
			}
		}
	}

	_getRelativePath(filePath) {
		const parts = filePath.replace(/\\/g, '/').split('/');
		const idx = parts.indexOf('materials');

		return idx !== -1 ? parts.slice(idx).join('/') : path.basename(filePath);
	}
}

module.exports = {MaterialExtractor};
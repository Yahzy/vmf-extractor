'use strict';

class MDLParser {
	extractMaterialsFromMdl(mdlPath) {
		try {
			const fs = require('fs');
			const data = fs.readFileSync(mdlPath);
			return this._parseMdlSimple(data);
		} catch (e) {
			return new Set();
		}
	}

	_parseMdlSimple(data) {
		const materials = new Set();

		try {
			if (data.length < 200) return materials;
			if (data.toString('ascii', 0, 4) !== 'IDST') return materials;

			const offsetGroups = [
				[204, 208, 212, 216],
				[148, 152, 156, 160],
				[200, 204, 208, 212],
				[220, 224, 228, 232],
			];

			let bestResult = new Set();

			for (const [numTexOff, texIdxOff, numCdOff, cdIdxOff] of offsetGroups) {
				if (data.length < cdIdxOff + 4) continue;

				try {
					const numTextures = data.readUInt32LE(numTexOff);
					const textureIndex = data.readUInt32LE(texIdxOff);
					const numCdTextures = data.readUInt32LE(numCdOff);
					const cdTextureIndex = data.readUInt32LE(cdIdxOff);

					if (
					numTextures > 0 && numTextures <= 5000 &&
					textureIndex > 0 && textureIndex < data.length &&
					numCdTextures >= 0 && numCdTextures <= 1000 &&
					(cdTextureIndex === 0 || cdTextureIndex < data.length)
					) {
						const current = this._extractTexturesFromOffsets(
						data,
						numTextures,
						textureIndex,
						numCdTextures,
						cdTextureIndex
						);
						if (current.size > bestResult.size) bestResult = current;
					}
				} catch (_) {
					continue;
				}
			}

			for (const m of bestResult) materials.add(m);
		} catch (_) {
			// Do nothing
		}

		return materials;
	}

	_extractTexturesFromOffsets(data, numTextures, textureIndex, numCdTextures, cdTextureIndex) {
		const materials = new Set();
		const cdDirectories = [];

		if (numCdTextures > 0 && cdTextureIndex > 0 && cdTextureIndex < data.length) {
			for (let i = 0; i < Math.min(numCdTextures, 500); i++) {
				const cdTexOffset = cdTextureIndex + i * 4;
				const nameOffset = data.readUInt32LE(cdTexOffset);

				if (cdTexOffset + 4 > data.length) break;

				if (nameOffset > 0 && nameOffset < data.length - 4) {
					const name = this._readNullTerminatedString(data, nameOffset);

					if (name && this._isValidMaterialName(name)) {
						const clean = name.toLowerCase().replace(/\\/g, '/').replace(/\/$/, '');
						if (clean.length > 0) cdDirectories.push(clean);
					}
				}
			}
		}

		const textureNames = [];

		if (numTextures > 0 && textureIndex > 0 && textureIndex < data.length) {
			for (let i = 0; i < Math.min(numTextures, 5000); i++) {
				const textureOffset = textureIndex + i * 64;
				if (textureOffset + 64 > data.length) break;

				const sznameindex = data.readUInt32LE(textureOffset);
				const candidates = [
				textureOffset + sznameindex,
				sznameindex,
				textureIndex + sznameindex,
				];

				for (const nameOff of candidates) {
					if (nameOff > 0 && nameOff < data.length - 4) {
						const name = this._readNullTerminatedString(data, nameOff);

						if (name && this._isValidMaterialName(name)) {
							textureNames.push(name.toLowerCase().replace(/\\/g, '/'));
							break;
						}
					}
				}
			}
		}

		if (cdDirectories.length > 0 && textureNames.length > 0) {
			for (const cdDir of cdDirectories) {
				for (const texName of textureNames) {
					const full = texName.startsWith('/')
					? `${cdDir}${texName}`
					: `${cdDir}/${texName}`;
					materials.add(full);
				}
			}
		}

		return materials;
	}

	_isValidMaterialName(name) {
		if (!name || name.length < 2 || name.length > 150) return false;
		if (!/^[\x20-\x7E]+$/.test(name)) return false;
		if (!/^[a-zA-Z0-9_\-/\\]+$/.test(name)) return false;

		const alnumCount = name.split('').filter((c) => /[a-zA-Z0-9]/.test(c)).length;
		if (alnumCount < name.length * 0.3) return false;

		const badPatterns = [
		'http', 'www', '.exe', '.dll', '.bat', '.cmd', 'system32',
		'program files', 'windows', 'documents', 'temp', 'debug',
		'\\x', '\x00', '\xff', 'null', 'void', 'class', 'function',
		];
		const lower = name.toLowerCase();

		if (badPatterns.some((p) => lower.includes(p))) return false;
		if (/^[.\-_\\/]/.test(name) || /[.\-_]$/.test(name)) return false;
		if (name.includes('//') || name.includes('\\\\')) return false;

		return true;
	}

	_readNullTerminatedString(data, offset) {
		if (offset >= data.length) return '';

		let end = offset;
		while (end < data.length && data[end] !== 0) {
			if (data[end] < 32 || data[end] > 126) return '';
			end++;
		}

		if (end - offset < 2) return '';

		try {
			return data.toString('ascii', offset, end);
		} catch (_) {
			return '';
		}
	}
}

module.exports = {MDLParser};
'use strict';

const fs = require('fs');
const path = require('path');
const {VMFParser} = require('../parsers/vmf');

class SoundExtractor {
	constructor(directories = []) {
		this.directories = directories;
		this.missing = new Set();
		this.extensions = ['.wav', '.mp3', '.ogg'];
		this.entityTypes = [
			'func_door', 'func_door_rotating',
			'func_button',
			'prop_door_rotating',
			'func_train', 'func_tracktrain',
			'func_tanktrain',
			'func_rotating', 'ambient_generic', 'env_speaker',
		];
		this.soundProperties = [
			// func_door & func_door_rotating
			'noise1', 'noise2',
			'closesound', 'startclosesound',
			'unlocked_sound', 'locked_sound',
			// prop_door_rotating
			'soundopenoverride', 'soundcloseoverride', 'soundmoveoverride',
			'soundunlockedoverride', 'soundlockedoverride',
			// func_train & func_tracktrain
			'sound_moving', 'sound_stopping',
			// func_tanktrain
			'MoveSound', 'StopSound',
			// func_rotating & ambient_generic & env_speaker
			'message',
		];
	}

	extractFromVmf(vmfPath) {
		const parser = new VMFParser();
		const sounds = new Set();

		if (!parser.parseFile(vmfPath)) return sounds;

		for (const entity of parser.entities) {
			const paths = this._extractFromProperties(entity.properties);
			for (const p of paths) sounds.add(p);
		}

		return sounds;
	}

	_isSoundEntity(classname) {
		const lower = classname.toLowerCase();
		return this.entityTypes.some((type) => lower === type || lower.startsWith(type));
	}

	_extractFromProperties(properties) {
		const sounds = new Set();
		const lowerProps = this.soundProperties.map((p) => p.toLowerCase());

		for (const [propName, propValue] of Object.entries(properties)) {
			if (lowerProps.includes(propName.toLowerCase()) && propValue && this._isAudioFile(propValue)) {
				let cleanPath = propValue.replace(/\\/g, '/').toLowerCase();
				if (cleanPath.startsWith('*')) cleanPath = cleanPath.slice(1);

				sounds.add(cleanPath);
			}
		}

		return sounds;
	}

	_isAudioFile(filepath) {
		if (!filepath) return false;
		return this.extensions.some((ext) => filepath.toLowerCase().endsWith(ext));
	}

	findFiles(soundPaths) {
		const foundFiles = {};

		for (const soundPath of soundPaths) {
			const filePath = this._findSingleFile(soundPath);

			if (filePath) {
				foundFiles[soundPath] = filePath;
			} else {
				this.missing.add(soundPath);
			}
		}

		return foundFiles;
	}

	_findSingleFile(soundPath) {
		const cleanPath = soundPath.toLowerCase().replace(/\\/g, '/');

		for (const gameDir of this.directories) {
			const candidates = [
				path.join(gameDir, 'sound', cleanPath),
				path.join(gameDir, cleanPath)
			];

			for (const candidate of candidates) {
				if (fs.existsSync(candidate)) return candidate;
			}

			if (cleanPath.includes('.')) {
				const base = cleanPath.replace(/\.[^.]+$/, '');

				for (const ext of this.extensions) {
					const testPath = path.join(gameDir, 'sound', base + ext);
					if (fs.existsSync(testPath)) return testPath;
				}
			}
		}

		return null;
	}

	copyToDirectory(soundFiles, outputDir, preserveStructure = true) {
		fs.mkdirSync(outputDir, {recursive: true});

		for (const filePath of Object.values(soundFiles)) {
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

	_getRelativePath(filePath) {
		const parts = filePath.replace(/\\/g, '/').split('/');
		const idx = parts.indexOf('sound');

		return idx !== -1 ? parts.slice(idx).join('/') : path.basename(filePath);
	}
}

module.exports = {SoundExtractor};
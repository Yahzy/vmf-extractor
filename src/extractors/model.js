'use strict';

const fs = require('fs');
const path = require('path');
const {VMFParser} = require('../parsers/vmf');
const {MDLParser} = require('../parsers/mdl');

class ModelExtractor {
	constructor(directories = []) {
		this.directories = directories;
		this.missing = new Set();
		this.extensions = ['.mdl', '.vvd', '.vtx', '.phy', '.ani', '.dx90.vtx', '.dx80.vtx'];
		this.entityTypes = [
			'prop_static', 'prop_dynamic', 'prop_dynamic_override',
			'prop_physics', 'prop_physics_multiplayer', 'prop_ragdoll',
			'prop_door_rotating', 'prop_button',
			'cycler', 'monster_*', 'npc_*', 'weapon_*', 'item_*',
		];
	}

	extractFromVmf(vmfPath) {
		const parser = new VMFParser();
		const models = new Set();

		if (!parser.parseFile(vmfPath)) return models;

		for (const entity of parser.entities) {
			if (this._isModelEntity(entity.classname)) {
				const modelPath = this._extractFromEntity(entity);
				if (modelPath) models.add(modelPath);
			}
		}

		return models;
	}

	_isModelEntity(classname) {
		const lower = classname.toLowerCase();
		return this.entityTypes.some((type) =>
			type.endsWith('*') ? lower.startsWith(type.slice(0, -1)) : lower === type
		);
	}

	_extractFromEntity(entity) {
		const modelProps = ['model', 'file', 'ModelName', 'gibmodel', 'deadmodel'];

		for (const prop of modelProps) {
			const value = entity.properties[prop];

			if (value && value.toLowerCase().endsWith('.mdl')) {
				return value.replace(/\\/g, '/').toLowerCase();
			}
		}

		return null;
	}

	findFiles(modelPaths) {
		const foundFiles = {};

		for (const modelPath of modelPaths) {
			const files = this._findSingleFiles(modelPath);

			if (Object.keys(files).length > 0) {
				foundFiles[modelPath] = files;
			} else {
				this.missing.add(modelPath);
			}
		}

		return foundFiles;
	}

	_findSingleFiles(modelPath) {
		const cleanPath = modelPath.toLowerCase().replace(/\\/g, '/');
		const basePath = cleanPath.endsWith('.mdl') ? cleanPath.slice(0, -4) : cleanPath;
		const files = {};

		for (const gameDir of this.directories) {
			for (const ext of this.extensions) {
				const filePath = path.join(gameDir, basePath + ext);

				if (fs.existsSync(filePath)) {
					files[ext] = filePath;
				}
			}
		}

		return files;
	}

	extractMaterials(modelFiles) {
		const materials = new Set();
		const mdlParser = new MDLParser();

		for (const files of Object.values(modelFiles)) {
			if (files['.mdl']) {
				const mats = mdlParser.extractMaterialsFromMdl(files['.mdl']);
				for (const m of mats) materials.add(m);
			}
		}

		return materials;
	}

	copyToDirectory(modelFiles, outputDir, preserveStructure = true) {
		fs.mkdirSync(outputDir, {recursive: true});

		for (const files of Object.values(modelFiles)) {
			for (const filePath of Object.values(files)) {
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
		const idx = parts.indexOf('models');

		return idx !== -1 ? parts.slice(idx).join('/') : path.basename(filePath);
	}
}

module.exports = {ModelExtractor};
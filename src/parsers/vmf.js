'use strict';

class VMFParser {
	constructor() {
		this.entities = [];
		this.brushes = [];
		this.worldBrushes = [];
		this.worldspawnProperties = {};
	}

	parseFile(vmfPath) {
		try {
			const fs = require('fs');
			const content = fs.readFileSync(vmfPath, 'utf8');
			this._parseContent(content);
			return true;
		} catch (e) {
			console.error(`Error parsing VMF file: ${e.message}`);
			return false;
		}
	}

	_parseContent(content) {
		const lines = content
		.split('\n')
		.map((l) => l.trim())
		.filter((l) => l.length > 0 && !l.startsWith('//'));

		let i = 0;
		while (i < lines.length) {
			const line = lines[i];
			if (line === 'world') {
				i = this._parseWorldSection(lines, i + 1);
			} else if (line === 'entity') {
				const [entity, nextI] = this._parseEntitySection(lines, i + 1);
				if (entity) this.entities.push(entity);
				i = nextI;
			} else {
				i++;
			}
		}
	}

	_parseWorldSection(lines, startIdx) {
		let i = startIdx;
		if (i < lines.length && lines[i] === '{') i++;

		let braceCount = 1;

		while (i < lines.length && braceCount > 0) {
			const line = lines[i];
			if (line === '{') {
				braceCount++;
			} else if (line === '}') {
				braceCount--;
			} else if (line === 'solid') {
				const [brush, nextI] = this._parseBrushSection(lines, i + 1);
				if (brush) this.worldBrushes.push(brush);
				i = nextI;
				continue;
			} else if (line.includes('"')) {
				const [key, value] = this._parsePropertyLine(line);
				if (key && value) this.worldspawnProperties[key] = value;
			}
			i++;
		}

		return i;
	}

	_parseEntitySection(lines, startIdx) {
		let i = startIdx;
		const properties = {};
		const brushes = [];

		if (i < lines.length && lines[i] === '{') i++;

		let braceCount = 1;

		while (i < lines.length && braceCount > 0) {
			const line = lines[i];
			if (line === '{') {
				braceCount++;
			} else if (line === '}') {
				braceCount--;
			} else if (line === 'solid') {
				const [brush, nextI] = this._parseBrushSection(lines, i + 1);
				if (brush) brushes.push(brush);
				i = nextI;
				continue;
			} else if (line.includes('"')) {
				const [key, value] = this._parsePropertyLine(line);
				if (key && value) properties[key] = value;
			}
			i++;
		}

		const classname = properties.classname;
		if (classname) {
			const entity = {
				classname,
				properties,
				id: properties.id || null,
			};
			this.brushes.push(...brushes);
			return [entity, i];
		}

		return [null, i];
	}

	_parseBrushSection(lines, startIdx) {
		let i = startIdx;
		const sides = [];
		let brushId = null;

		if (i < lines.length && lines[i] === '{') i++;

		let braceCount = 1;

		while (i < lines.length && braceCount > 0) {
			const line = lines[i];
			if (line === '{') {
				braceCount++;
			} else if (line === '}') {
				braceCount--;
			} else if (line === 'side') {
				const [side, nextI] = this._parseSideSection(lines, i + 1);
				if (side) sides.push(side);
				i = nextI;
				continue;
			} else if (line.includes('"id"')) {
				const [, id] = this._parsePropertyLine(line);
				brushId = id;
			}
			i++;
		}

		return sides.length > 0 ? [{id: brushId, sides}, i] : [null, i];
	}

	_parseSideSection(lines, startIdx) {
		let i = startIdx;
		const properties = {};

		if (i < lines.length && lines[i] === '{') i++;

		let braceCount = 1;

		while (i < lines.length && braceCount > 0) {
			const line = lines[i];
			if (line === '{') {
				braceCount++;
			} else if (line === '}') {
				braceCount--;
			} else if (line.includes('"')) {
				const [key, value] = this._parsePropertyLine(line);
				if (key && value) properties[key] = value;
			}
			i++;
		}

		const material = properties.material || '';
		return material ? [{material, properties}, i] : [null, i];
	}

	_parsePropertyLine(line) {
		const match = line.match(/^"([^"]*)" "([^"]*)"/);
		return match ? [match[1], match[2]] : [null, null];
	}

	getAllMaterials() {
		const materials = new Set();

		for (const brush of this.worldBrushes) {
			for (const side of brush.sides) {
				if (side.material) materials.add(side.material.toLowerCase());
			}
		}

		for (const brush of this.brushes) {
			for (const side of brush.sides) {
				if (side.material) materials.add(side.material.toLowerCase());
			}
		}

		for (const entity of this.entities) {
			if (entity.classname === 'info_overlay' && entity.properties.material) {
				materials.add(entity.properties.material.toLowerCase());
			} else if (entity.classname === 'infodecal' && entity.properties.texture) {
				materials.add(entity.properties.texture.toLowerCase());
			}
		}

		return materials;
	}

	getAllModels() {
		const models = new Set();
		const modelProps = ['model', 'file', 'ModelName', 'angles'];

		for (const entity of this.entities) {
			for (const prop of modelProps) {
				const value = entity.properties[prop];

				if (value && value.endsWith('.mdl')) {
					models.add(value.toLowerCase());
				}
			}
		}

		return models;
	}

	getAllSounds() {
		const sounds = new Set();
		const soundProps = ['message', 'sound', 'file', 'noise', 'soundfile'];
		const audioExts = ['.wav', '.mp3', '.ogg'];

		for (const entity of this.entities) {
			for (const prop of soundProps) {
				const value = entity.properties[prop];

				if (value && audioExts.some((ext) => value.toLowerCase().endsWith(ext))) {
					sounds.add(value.toLowerCase());
				}
			}
		}

		return sounds;
	}

	getSkyboxMaterials() {
		const skyboxMaterials = new Set();
		const skyname = this.worldspawnProperties.skyname;
		if (!skyname) return skyboxMaterials;

		for (const suffix of ['up', 'dn', 'lf', 'rt', 'ft', 'bk']) {
			skyboxMaterials.add(`skybox/${skyname}_${suffix}`.toLowerCase());
		}

		return skyboxMaterials;
	}
}

module.exports = {VMFParser};
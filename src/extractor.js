'use strict';

const fs = require('fs');
const path = require('path');

const {VMFParser} = require('./parsers/vmf');
const {MaterialExtractor} = require('./extractors/material');
const {ModelExtractor} = require('./extractors/model');
const {SoundExtractor} = require('./extractors/sound');

class VMFExtractor {
	constructor(contentPaths, onLog = console.log) {
		this.contentPaths = contentPaths;
		this.log = onLog;
	}

	async extract(vmfPath) {
		const vmfName  = path.basename(vmfPath, '.vmf');
		const outputDir = `extracted_${vmfName}`;

		this.log(`Starting extraction: ${vmfName}`);
		this.log(`Content paths: ${this.contentPaths.length}`);
		this.log('Parsing VMF file...');

		const parser = new VMFParser();
		if (!parser.parseFile(vmfPath)) throw new Error('Unable to parse VMF file');

		const matExtractor = new MaterialExtractor(this.contentPaths);
		const mdlExtractor = new ModelExtractor(this.contentPaths);
		const soundExtractor = new SoundExtractor(this.contentPaths);
		const stats = {};

		stats.materials = await this._extractMaterials(parser, matExtractor, outputDir);
		stats.skybox = await this._extractSkybox(parser, matExtractor, outputDir);
		stats.models = await this._extractModels(vmfPath, mdlExtractor, matExtractor, outputDir);
		stats.sounds = await this._extractSounds(vmfPath, soundExtractor, outputDir);

		this._createMissingReport(outputDir, matExtractor, mdlExtractor, soundExtractor);
		this.log(`Extraction complete! Folder: ${outputDir}`);

		return {outputDir, stats};
	}

	async _extractMaterials(parser, matExtractor, outputDir) {
		this.log('Extracting materials...');

		const materials = parser.getAllMaterials();
		if (materials.size === 0) return {found: 0, missing: 0};

		const files = matExtractor.findFiles(materials);
		if (Object.keys(files).length > 0) matExtractor.copyToDirectory(files, outputDir, true);

		const found = Object.keys(files).length;
		const missing = matExtractor.missing.size;

		this.log(`Materials: ${found} found, ${missing} missing`);

		return {found, missing};
	}

	async _extractSkybox(parser, matExtractor, outputDir) {
		this.log('Extracting skybox...');

		const skyboxMats = parser.getSkyboxMaterials();
		if (skyboxMats.size === 0) {
			this.log('Skybox: No skybox defined in worldspawn');
			return {found: 0, missing: 0};
		}

		const files = matExtractor.findFiles(skyboxMats);
		if (Object.keys(files).length > 0) matExtractor.copyToDirectory(files, outputDir, true);

		const found = Object.keys(files).length;
		const missing = skyboxMats.size - found;

		this.log(`Skybox: ${found} found, ${missing} missing`);

		return {found, missing};
	}

	async _extractModels(vmfPath, mdlExtractor, matExtractor, outputDir) {
		this.log('Extracting models...');

		const models = mdlExtractor.extractFromVmf(vmfPath);
		if (models.size === 0) return {found: 0, missing: 0, matFound: 0, matMissing: 0};

		const files = mdlExtractor.findFiles(models);
		if (Object.keys(files).length > 0) mdlExtractor.copyToDirectory(files, outputDir, true);

		const found   = Object.keys(files).length;
		const missing = mdlExtractor.missing.size;

		this.log(`Models: ${found} found, ${missing} missing`);
		this.log('Extracting materials from models...');

		const modelMats = mdlExtractor.extractMaterials(files);
		const matFiles = matExtractor.findFiles(modelMats);
		if (Object.keys(matFiles).length > 0) matExtractor.copyToDirectory(matFiles, outputDir, true);

		const matFound = Object.keys(matFiles).length;
		const matMissing = matExtractor.missing.size;

		this.log(`Model materials: ${matFound} found, ${matMissing} missing`);

		return {found, missing, matFound, matMissing};
	}

	async _extractSounds(vmfPath, soundExtractor, outputDir) {
		this.log('Extracting sounds...');

		const sounds = soundExtractor.extractFromVmf(vmfPath);
		if (sounds.size === 0) return {found: 0, missing: 0};

		const files = soundExtractor.findFiles(sounds);
		if (Object.keys(files).length > 0) soundExtractor.copyToDirectory(files, outputDir, true);

		const found = Object.keys(files).length;
		const missing = soundExtractor.missing.size;

		this.log(`Sounds: ${found} found, ${missing} missing`);

		return {found, missing};
	}

	_createMissingReport(outputDir, matExtractor, mdlExtractor, soundExtractor) {
		const missingMatCount   = matExtractor.missing.size;
		const missingMdlCount   = mdlExtractor.missing.size;
		const missingSndCount   = soundExtractor.missing.size;
		const total = missingMatCount + missingMdlCount + missingSndCount;
		const reportPath = path.join(outputDir, 'missing.txt');

		if (total === 0) {
			if (fs.existsSync(reportPath)) fs.unlinkSync(reportPath);
			this.log('All files found! No missing.txt needed.');
			return;
		}

		let content = 'VMF Content Extractor - Missing Files Report\n';
		content += '='.repeat(50) + '\n\n';

		if (missingMatCount > 0) {
			content += `MISSING MATERIALS (${missingMatCount}):\n`;
			content += '-'.repeat(30) + '\n';
			for (const m of [...matExtractor.missing].sort()) content += `materials/${m}.vmt\n`;
			content += '\n';
		}

		if (missingMdlCount > 0) {
			content += `MISSING MODELS (${missingMdlCount}):\n`;
			content += '-'.repeat(25) + '\n';
			for (const m of [...mdlExtractor.missing].sort()) content += `models/${m}\n`;
			content += '\n';
		}

		if (missingSndCount > 0) {
			content += `MISSING SOUNDS (${missingSndCount}):\n`;
			content += '-'.repeat(25) + '\n';
			for (const m of [...soundExtractor.missing].sort()) content += `sound/${m}\n`;
			content += '\n';
		}

		content += 'SUMMARY:\n' + '-'.repeat(15) + '\n';
		content += `Total missing files: ${total}\n`;
		content += `- Materials: ${missingMatCount}\n`;
		content += `- Models: ${missingMdlCount}\n`;
		content += `- Sounds: ${missingSndCount}\n`;

		try {
			fs.mkdirSync(outputDir, {recursive: true});
			fs.writeFileSync(reportPath, content, 'utf8');
			this.log(`Missing files report saved: missing.txt (${total} items)`);
		} catch (e) {
			this.log(`Error creating missing.txt: ${e.message}`);
		}
	}
}

module.exports = {VMFExtractor};
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import program from '../data/program.json' with { type: 'json' };
import committedBlocks from '../data/program-blocks.json' with { type: 'json' };
import { ProgramFile } from '#lib/data-files/program.js';
import { ProgramBlocks } from '#lib/data-files/program-weeks.js';
import { meetCard, meetCardHtml, meetWeekOf } from '#lib/plan/meet-card.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = resolve('/workspace/meet');
const workDir = resolve(tmpdir(), 'sbd-meet-card');

const weeks = ProgramBlocks.parse(committedBlocks).flatMap((block) => block.weeks);
const programData = ProgramFile.parse(program);
const card = meetCard(meetWeekOf(weeks), programData.meet.name, programData.meet.date);
const html = meetCardHtml(card);

mkdirSync(workDir, { recursive: true });
mkdirSync(outputDir, { recursive: true });

const htmlPath = resolve(workDir, 'meet-day-onepager.html');
const pdfPath = resolve(outputDir, 'meet-day-onepager.pdf');
const pngPath = resolve(outputDir, 'meet-day-onepager.png');
writeFileSync(htmlPath, html);

const chrome = ['google-chrome', 'chromium', 'chromium-browser'].find((bin) => {
	return spawnSync('which', [bin], { encoding: 'utf8' }).status === 0;
});
if (chrome === undefined) {
	throw new Error('google-chrome or chromium is required to print the one-pager');
}

const printed = spawnSync(
	chrome,
	[
		'--headless=new',
		'--disable-gpu',
		'--no-sandbox',
		'--disable-dev-shm-usage',
		'--no-pdf-header-footer',
		`--print-to-pdf=${pdfPath}`,
		`file://${htmlPath}`
	],
	{ encoding: 'utf8' }
);
if (printed.status !== 0) {
	throw new Error(`chrome failed:\n${printed.stdout}\n${printed.stderr}`);
}

const png = spawnSync(
	'pdftocairo',
	['-png', '-r', '200', '-singlefile', pdfPath, pngPath.replace(/\.png$/, '')],
	{
		encoding: 'utf8'
	}
);
if (png.status !== 0) {
	throw new Error(`pdftocairo failed:\n${png.stdout}\n${png.stderr}`);
}

if (existsSync(pngPath)) {
	console.log(`wrote ${pdfPath}`);
	console.log(`wrote ${pngPath}`);
} else {
	throw new Error(`expected PNG at ${pngPath}`);
}

// Generates audio/RECORDING_MANIFEST.md: the exact list of audio clips that WOULD be
// used if recorded, pulled from the live prompt text and current DB content
// (assets/issue_types), so it never drifts from what the code actually looks up.
// Anything not recorded here is simply synthesized live by ElevenLabs instead, this
// manifest is only useful if/when you want to replace some ElevenLabs clips with real
// human recordings for specific phrases.
// Run: npm run generate-audio-manifest

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');
const prompts = require('../src/prompts');
const { LANGUAGE_FOLDER } = require('../src/services/audio');

const LANGS = ['en', 'kn', 'hi'];

async function main() {
    const { rows: assets } = await pool.query(
        'SELECT DISTINCT asset_name FROM assets ORDER BY asset_name'
    );
    const { rows: issues } = await pool.query(
        'SELECT issue_name FROM issue_types ORDER BY id'
    );

    const maxOptions = Math.max(assets.length, issues.length, 9);

    let md = '# Audio clips (optional, ElevenLabs auto-generates anything missing)\n\n';
    md += 'Save a file at the given path (mp3 or wav) to override the ElevenLabs-generated\n';
    md += 'version of that phrase with a real recording. Nothing here is required.\n';
    md += 'Regenerate with `npm run generate-audio-manifest` after adding assets/issue types.\n\n';
    md += '## Language-neutral (spoken before the caller picks a language, save under `english/`)\n\n';
    md += `- audio/english/generic_error.(mp3|wav), "${prompts.GENERIC_ERROR_PROMPT}"\n`;
    md += `- audio/english/ticket_failed.(mp3|wav), "${prompts.TICKET_FAILED_PROMPT}"\n\n`;

    for (const lang of LANGS) {
        const folder = LANGUAGE_FOLDER[lang];
        md += `## ${folder}\n\n`;

        for (const { key, text } of prompts.allFixedPieces(lang)) {
            md += `- audio/${folder}/${key}.(mp3|wav), "${text}"\n`;
        }

        md += '\n';
        for (let i = 1; i <= maxOptions; i++) {
            const p = prompts.pressPiece(i, lang);
            md += `- audio/${folder}/${p.key}.(mp3|wav), "${p.text}"\n`;
        }

        md += '\n';
        for (let d = 0; d <= 9; d++) {
            const p = prompts.digitPiece(String(d), lang);
            md += `- audio/${folder}/${p.key}.(mp3|wav), "${p.text}"\n`;
        }

        const tkt = prompts.tktPrefixPiece();
        md += `- audio/${folder}/${tkt.key}.(mp3|wav), "${tkt.text}"\n\n`;

        md += '### Asset names, always English voice, even in kannada/hindi folders\n\n';
        for (const a of assets) {
            md += `- audio/${folder}/${prompts.slugify(a.asset_name)}.(mp3|wav), "${a.asset_name}"\n`;
        }

        md += '\n### Issue names, always English voice, even in kannada/hindi folders\n\n';
        for (const it of issues) {
            md += `- audio/${folder}/${prompts.slugify(it.issue_name)}.(mp3|wav), "${it.issue_name}"\n`;
        }
        md += '\n';
    }

    const outPath = path.join(__dirname, '..', 'audio', 'RECORDING_MANIFEST.md');
    fs.writeFileSync(outPath, md);
    console.log(`Wrote ${outPath}`);
    await pool.end();
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});

const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
process.chdir(require('node:path').resolve(__dirname, '..'));
const mode = process.argv[2];
if (!['check', 'dev', 'build'].includes(mode)) throw Error('Unknown player build mode');
if (mode !== 'check' && !['ffmpeg.exe','ffprobe.exe'].every(name => fs.existsSync('codecs/'+name)))
  throw Error('Extract the Windows-shared-tools workflow artifact into desktop/codecs first.');
for (const file of ['scripts/prepare-ci.cjs','player/fonts.cjs','player/regression.cjs'])
  execFileSync(process.execPath, [file], {stdio:'inherit'});
if (mode !== 'check') {
  execFileSync(mode === 'dev' ? 'tauri dev' : 'tauri build --bundles nsis -- --locked', {stdio:'inherit',shell:true});
}

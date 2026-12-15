// Assemble Studio in a disposable checkout. Shared/Android sources are inputs only.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { version } = require('./version.json');
const expected = require('./outputs.json');

process.chdir(path.resolve(__dirname, '..'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Invalid Studio version');
const read = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const hash = text => createHash('sha256').update(text).digest('hex');

// Apply one reviewable unified diff outside the repo. Check every output
// before copying any of them, including when Git can apply a hunk at an offset.
function integrate() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hamza-build-'));
  try {
    for (const file of Object.keys(expected)) {
      const dest = path.join(temp, file);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, read(file));
    }
    execFileSync('git', ['apply', '--no-index', '--whitespace=nowarn', '-'], {
      cwd: temp, input: read('studio/windows.patch')
    });
    const outputs = new Map();
    for (const [file, digest] of Object.entries(expected)) {
      const result = read(path.join(temp, file));
      if (hash(result) !== digest) throw Error('Review changed Studio output: ' + file + ' (' + hash(result) + ')');
      outputs.set(file, result.replaceAll('__STUDIO_VERSION__', version));
    }
    for (const [file, result] of outputs) fs.writeFileSync(file, result);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

integrate();
const config = require('../src-tauri/tauri.conf.json');
config.version = version;
config.identifier = 'com.aaz.player.studio';
if (require('../package.json').version !== version) throw Error('Player and installer versions differ');
config.productName = 'همزة';
delete config.bundle.fileAssociations;
delete config.bundle.windows.nsis.installerHooks;
config.bundle.resources = {};
for (const file of fs.readdirSync('codecs')) {
  if (/^[a-zA-Z0-9_.-]+\.(dll|exe|txt)$/.test(file)) config.bundle.resources['../codecs/' + file] = 'codecs/' + file;
}
config.app.security.csp = config.app.security.csp
  .replaceAll(' http://127.0.0.1:*', '')
  .replace('connect-src ', 'connect-src https://lrclib.net ');
const feed = {
  repo: 'ahmedzoraa0/hamza',
  updaterPublicKey: (process.env.AAZ_UPDATER_PUBLIC_KEY || '').trim(),
  preview: false
};
fs.writeFileSync('src-tauri/tauri.conf.json', JSON.stringify(config, null, 2));
fs.writeFileSync('src-tauri/src/repo_config.json', JSON.stringify(feed));
fs.copyFileSync('studio/compat.rs', 'src-tauri/src/compat.rs');
fs.copyFileSync('studio/native.rs', 'src-tauri/src/studio.rs');
for (const file of fs.readdirSync('studio')) {
  if (/\.(js|css)$/.test(file)) fs.copyFileSync('studio/' + file, 'app/' + file);
}
for (const file of ['themes', 'world', 'world-line', 'cursors']) {
  fs.rmSync('app/css/' + file + '.css', { force: true });
}

function font(family, script, weight, range) {
  const name = family === 'el-messiri' ? 'El Messiri' : family;
  const src = 'node_modules/@fontsource/' + family;
  const face = [family, script, weight, 'normal.woff2'].join('-');
  fs.copyFileSync(src + '/files/' + face, 'app/fonts/' + face);
  fs.copyFileSync(src + '/LICENSE', 'app/fonts/' + family + '.txt');
  fs.appendFileSync('app/layout.css', '\n@font-face{font-family:"' + name +
    '";src:url(./fonts/' + face + ');font-weight:' + weight +
    ';font-display:swap;unicode-range:' + range + '}');
}
const arabic = 'U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF';
for (const family of ['ibm-plex-sans-arabic', 'alexandria', 'readex-pro', 'noto-naskh-arabic']) {
  font(family, 'arabic', 400, arabic);
}
for (const weight of [400, 700]) {
  font('el-messiri', 'arabic', weight, arabic);
  font('el-messiri', 'latin', weight, 'U+0000-024F,U+1E00-1EFF,U+2000-206F');
}

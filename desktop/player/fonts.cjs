const fs = require('node:fs');
function font(family, script, weight, range) {
  const name = family === 'el-messiri' ? 'El Messiri' : family;
  const src = 'node_modules/@fontsource/' + family;
  const face = [family, script, weight, 'normal.woff2'].join('-');
  fs.copyFileSync(src + '/files/' + face, 'app/fonts/' + face);
  fs.copyFileSync(src + '/LICENSE', 'app/fonts/' + family + '.txt');
  fs.appendFileSync('app/css/layout.css', '\n@font-face{font-family:"' + name +
    '";src:url(../fonts/' + face + ');font-weight:' + weight +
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

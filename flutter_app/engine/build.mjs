import { build } from 'esbuild';
import { readFileSync as read, writeFileSync as write } from 'node:fs';
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome100', 'safari16'],
  write: false,
  legalComments: 'inline',
});
const folder = '../assets/';
const html = read('src/page.html', 'utf8')
  .replace('FONTDATA', read(folder + 'BarlowCondensed-ExtraBoldItalic.ttf').toString('base64'))
  .replace('GAMECODE', () => result.outputFiles[0].text.replaceAll('</script', '<\\/script'));
write(folder + 'game/apex.html', html);
write(folder + 'game/THREE-LICENSE.txt', read('node_modules/three/LICENSE'));

// Builds a standalone offline file from the readable source, with attribution.
const fs = require('fs'),
  path = require('path'),
  crypto = require('crypto');
let html = fs.readFileSync('Aurora.html', 'utf8');
let files = [];
const parts=JSON.parse(fs.readFileSync('workshop/parts.json','utf8'));
if (!fs.readFileSync('assets/fold.js','utf8').includes(parts.hash))throw Error('Run node workshop/fold.cjs --check for this Vela');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  files.push(src);
  return (
    '<script>\n' + fs.readFileSync(src, 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>'
  );
});
let notice = ['src/LICENSE-three.txt', 'CREDITS.md']
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n\n');
html = html.replace(
  '</html>',
  () => '<script type="text/plain" id="licenses">\n' + notice + '\n</script>\n</html>'
);
if (files.length < 10 || html.includes('<script src=')) throw Error('Unresolved dependency');
const out = 'Play Atelier.html';
fs.writeFileSync(out, html);
console.log(out, fs.statSync(out).size, crypto.createHash('sha256').update(html).digest('hex'));

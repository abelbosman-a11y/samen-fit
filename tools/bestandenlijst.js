// Writes data/bestanden.js: the files the service worker keeps for offline use.
// Run: node tools/bestandenlijst.js   (the test fails when the list is out of date)
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const MAPPEN = ['css', 'data', 'img', 'js'];
const LOSSE = ['index.html', 'manifest.webmanifest'];

function bestanden() {
  const lijst = LOSSE.slice();
  for (const m of MAPPEN) {
    for (const f of fs.readdirSync(path.join(root, m)).sort()) {
      if (m === 'data' && f === 'bestanden.js') continue;
      lijst.push(m + '/' + f);
    }
  }
  return lijst.sort();
}
function inhoud() {
  return 'var BESTANDEN = ' + JSON.stringify(bestanden(), null, 2) + ';\n';
}
if (require.main === module) fs.writeFileSync(path.join(root, 'data', 'bestanden.js'), inhoud());
module.exports = { inhoud };

const { spawnSync } = require('child_process');
const files = ['main.js', 'preload.js', 'src/ytmusic.js', 'src/server.js', 'src/resolver.js', 'src/lrc.js', 'renderer/app.mjs', 'renderer/shuffle.mjs'];
let bad = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { stdio: 'inherit' });
  console.log(`${r.status === 0 ? 'OK  ' : 'FAIL'}  ${f}`);
  if (r.status !== 0) bad++;
}
process.exit(bad ? 1 : 0);

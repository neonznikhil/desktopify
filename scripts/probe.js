/* Live end-to-end probe: metadata search/home/album + yt-dlp resolve + stream proxy range fetch. */
const ytmusic = require('../src/ytmusic');
const resolver = require('../src/resolver');
const { createServer } = require('../src/server');

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERT FAILED: ' + msg);
  console.log('  ok -', msg);
}

(async () => {
  console.log('[1] search songs');
  const s = await ytmusic.search('Never Gonna Give You Up Rick Astley', 'song');
  console.log('  items:', s.items.length, 'first:', JSON.stringify(s.items[0]).slice(0, 260));
  assert(s.items.length >= 5, 'song search returns >=5 items');
  assert(!!s.items[0].id, 'first song has video id');
  assert(!!s.items[0].title, 'first song has title');
  assert(typeof s.items[0].durationSec === 'number', 'first song has numeric duration');

  console.log('[2] search albums + open first album');
  const sa = await ytmusic.search('Rick Astley', 'album');
  const alb = sa.items.find((i) => i.kind === 'album');
  assert(!!alb, 'album search returns an album card: ' + JSON.stringify(alb).slice(0, 200));
  const album = await ytmusic.album(alb.id);
  console.log('  album:', album.title, '| tracks:', album.tracks.length);
  assert(album.tracks.length >= 3, 'album has >=3 resolved tracks');
  assert(!!album.tracks[0].id, 'album track has video id');

  console.log('[3] home feed');
  const home = await ytmusic.home();
  const homeItems = home.sections.flatMap((x) => x.items);
  console.log('  sections:', home.sections.length, 'items:', homeItems.length);
  assert(home.sections.length >= 1 && homeItems.length >= 5, 'home feed has shelves with items');

  console.log('[4] automix / up-next radio');
  const radio = await ytmusic.upNext('dQw4w9WgXcQ', true);
  console.log('  radio tracks:', radio.length, radio[1]?.title);
  assert(radio.length >= 5, 'upnext returns >=5 tracks');

  console.log('[5] yt-dlp stream resolve + range fetch');
  const url = await resolver.resolveStreamUrl('dQw4w9WgXcQ', 'high');
  assert(url.startsWith('http'), 'resolver returned a URL');
  const r = await fetch(url, { headers: { Range: 'bytes=0-1023' } });
  const buf = Buffer.from(await r.arrayBuffer());
  console.log('  upstream status:', r.status, r.headers.get('content-type'), 'bytes:', buf.length);
  assert(r.status === 206 && buf.length > 0, 'upstream serves ranged audio bytes');

  console.log('[6] local /stream proxy');
  const server = createServer();
  await new Promise((res) => server.listen(0, '127.0.0.1', res));
  const port = server.address().port;
  try {
    const pr = await fetch(`http://127.0.0.1:${port}/stream/dQw4w9WgXcQ?quality=high`, { headers: { Range: 'bytes=0-2047' } });
    const pb = Buffer.from(await pr.arrayBuffer());
    console.log('  proxy status:', pr.status, pr.headers.get('content-type'), 'bytes:', pb.length);
    assert(pr.status === 206 && pb.length > 0, 'proxy streams ranged audio');
    const api = await (await fetch(`http://127.0.0.1:${port}/api/search?q=daft%20punk&type=song`)).json();
    assert(api.items.length >= 3, 'http /api/search works');
    const lrcRes = await (await fetch(`http://127.0.0.1:${port}/api/lyrics?title=${encodeURIComponent('Never Gonna Give You Up')}&artist=${encodeURIComponent('Rick Astley')}&duration=214`)).json();
    console.log('  lyrics synced:', lrcRes.synced, 'lines:', (lrcRes.lines || []).length);
    assert((lrcRes.lines || []).length > 0, 'lyrics endpoint returns lines');
  } finally {
    server.close();
  }
  console.log('\nALL PROBE CHECKS PASSED');
})().catch((e) => { console.error('\nPROBE FAILED:', e); process.exit(1); });

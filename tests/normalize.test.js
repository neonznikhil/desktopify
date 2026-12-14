'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ym = require('../src/ytmusic');
const { parseLrc, activeLineIndex } = require('../src/lrc');
const resolver = require('../src/resolver');

test('parseDurationLabel handles m:ss and h:mm:ss, rejects junk', () => {
  assert.equal(ym.parseDurationLabel('3:34'), 214);
  assert.equal(ym.parseDurationLabel('1:02:03'), 3723);
  assert.equal(ym.parseDurationLabel('0:07'), 7);
  assert.equal(ym.parseDurationLabel('LIVE'), null);
  assert.equal(ym.parseDurationLabel(''), null);
  assert.equal(ym.parseDurationLabel(null), null);
});

test('textOf handles strings, Text objects and run arrays', () => {
  assert.equal(ym.textOf('plain'), 'plain');
  assert.equal(ym.textOf({ text: 'Hello' }), 'Hello');
  assert.equal(ym.textOf({ runs: [{ text: 'A' }, { text: ' B' }] }), 'A B');
  assert.equal(ym.textOf(null), '');
});

test('thumbOf picks the largest thumbnail in every shape youtubei uses', () => {
  assert.equal(ym.thumbOf('http://x/y.jpg'), 'http://x/y.jpg');
  assert.equal(
    ym.thumbOf([{ url: 'small', width: 60 }, { url: 'big', width: 544 }]),
    'big'
  );
  assert.equal(
    ym.thumbOf({ contents: [{ url: 'a', width: 120 }, { url: 'b', width: 60 }] }),
    'a'
  );
  assert.equal(ym.thumbOf({ url: 'single', width: 10 }), 'single');
});

test('trackFromItem normalizes a search MusicResponsiveListItem', () => {
  const item = {
    type: 'MusicResponsiveListItem',
    id: 'lYBUbBu4W08',
    title: 'Never Gonna Give You Up',
    item_type: 'song',
    duration: { text: '3:34', seconds: 214 },
    artists: [{ name: 'Rick Astley', channel_id: 'UCwZEU0wAwIyZb4x5G_KJp2w' }],
    album: { id: 'MPREb_dcYZhAh5urI', name: 'Whenever You Need Somebody' },
    thumbnail: { contents: [{ url: 't120', width: 120 }, { url: 't60', width: 60 }] },
  };
  const t = ym.trackFromItem(item);
  assert.equal(t.id, 'lYBUbBu4W08');
  assert.equal(t.title, 'Never Gonna Give You Up');
  assert.equal(t.artistText, 'Rick Astley');
  assert.equal(t.artists[0].id, 'UCwZEU0wAwIyZb4x5G_KJp2w');
  assert.equal(t.album.name, 'Whenever You Need Somebody');
  assert.equal(t.durationSec, 214);
  assert.equal(t.thumbnail, 't120');
});

test('trackFromItem fills artist/album from album-page context', () => {
  const item = { type: 'MusicResponsiveListItem', id: 'abc12345678', title: 'Album Cut', duration: { text: '2:00', seconds: 120 }, index: 3 };
  const t = ym.trackFromItem(item, { artistText: 'Some Artist', albumName: 'Some Album', albumId: 'MPREx' });
  assert.equal(t.artistText, 'Some Artist');
  assert.equal(t.album.name, 'Some Album');
});

test('trackFromItem rejects browse ids as non-playable', () => {
  assert.equal(ym.trackFromItem({ id: 'MPREb_abc', title: 'Album', duration: { seconds: 10 } }), null);
  assert.equal(ym.trackFromItem({ id: 'UCwZEU', title: 'Artist' }), null);
});

test('cardFromItem normalizes album/artist two-row cards and extracts year', () => {
  const album = ym.cardFromItem({
    id: 'MPREb_ewByopgML4F',
    title: { text: 'The Best of Me' },
    subtitle: { text: 'Album • Rick Astley • 2019' },
    item_type: 'album',
    thumbnail: [{ url: 'a', width: 226 }, { url: 'b', width: 544 }],
  });
  assert.equal(album.kind, 'album');
  assert.equal(album.title, 'The Best of Me');
  assert.equal(album.year, 2019);
  assert.equal(album.thumbnail, 'b');

  const artist = ym.cardFromItem({
    id: 'UCwZEU0wAwIyZb4x5G_KJp2w',
    flex_columns: [{ title: { text: 'Rick Astley' } }, { title: { text: 'Artist • 12.6M monthly audience' } }],
    item_type: 'artist',
    thumbnail: [{ url: 'p', width: 100 }],
  });
  assert.equal(artist.kind, 'artist');
  assert.equal(artist.title, 'Rick Astley');
});

test('PlaylistPanelVideo (automix) normalizes with video_id and string thumbnail', () => {
  const t = ym.normalizeItem({
    video_id: 'dQw4w9WgXcQ',
    title: { text: 'Never Gonna Give You Up' },
    author: 'Rick Astley',
    duration: { text: '3:34', seconds: 214 },
    artists: [{ name: 'Rick Astley', channel_id: 'UCx' }],
    thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
  });
  assert.equal(t.id, 'dQw4w9WgXcQ');
  assert.equal(t.durationSec, 214);
  assert.equal(t.thumbnail.includes('hqdefault'), true);
});

test('normalizeList flattens shelves and drops junk', () => {
  const shelf = {
    type: 'MusicShelf',
    contents: [
      { id: 'lYBUbBu4W08', title: 'Song', item_type: 'song', duration: { seconds: 10 }, artists: [], thumbnail: { contents: [{ url: 't', width: 1 }] } },
      null,
      { id: 'MPREx', title: { text: 'Alb' }, item_type: 'album', thumbnail: [] },
    ],
  };
  const out = ym.normalizeList([shelf]);
  assert.equal(out.length, 2);
  assert.equal(out[0].kind, 'track');
  assert.equal(out[1].kind, 'album');
});

test('parseLrc parses timestamps, centiseconds, multiple stamps and plain lines', () => {
  const lines = parseLrc('[ti:Title]\n[00:12.50]Hello world\n[01:03]Next line\n[02:00.5][02:10.00]Repeated\nno-timestamp line\n');
  assert.equal(lines.length, 5);
  assert.equal(lines[0].time, 12.5);
  assert.equal(lines[0].text, 'Hello world');
  assert.equal(lines[1].time, 63);
  assert.equal(lines[2].time, 120.5);
  assert.equal(lines[3].time, 130);
  assert.equal(lines[4].time, null);
  assert.equal(lines[4].text, 'no-timestamp line');
});

test('activeLineIndex follows playback time', () => {
  const lines = parseLrc('[00:10]a\n[00:20]b\n[00:30]c');
  assert.equal(activeLineIndex(lines, 0), -1);
  assert.equal(activeLineIndex(lines, 10), 0);
  assert.equal(activeLineIndex(lines, 25), 1);
  assert.equal(activeLineIndex(lines, 99), 2);
});

test('resolver buildResolveArgs carries fast-fail timeouts', () => {
  const args = resolver.buildResolveArgs('bestaudio/best', 'https://music.youtube.com/watch?v=x');
  assert.ok(args.includes('--socket-timeout'));
  assert.equal(args[args.indexOf('--socket-timeout') + 1], '10');
  assert.equal(args[args.indexOf('-f') + 1], 'bestaudio/best');
  assert.equal(args[args.length - 1], 'https://music.youtube.com/watch?v=x');
});

test('resolver quality selectors prefer audio-only formats', () => {
  for (const q of ['high', 'medium', 'low']) {
    assert.match(resolver.QUALITY_FORMATS[q], /audio/);
  }
  assert.ok(resolver.candidateCommands().length >= 2);
});

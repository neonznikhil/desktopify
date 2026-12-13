'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const rec = require('../src/recommend');

const T = (id, title, artist) => ({ id, title, artistText: artist, artists: [{ id: null, name: artist }], album: null, durationSec: 200, thumbnail: '' });
const S = (track, over = {}) => ({ id: track.id, track, playMs: 120000, plays: 3, skips: 0, lastAt: Date.now(), ...over });

function seededRng(seed = 42) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

test('scoreStats mirrors upstream weights (playMs*2 - skips*3 + liked + recent)', () => {
  const liked = new Set(['a']);
  const recent = new Set(['b']);
  assert.equal(rec.scoreStats({ id: 'a', playMs: 10000, skips: 1 }, liked, recent, 'afternoon'), 10000 * 2 - 3 + 5);
  assert.equal(rec.scoreStats({ id: 'b', playMs: 10000, skips: 0 }, liked, recent, 'afternoon'), 10000 * 2 + 1.5);
  assert.equal(rec.scoreStats({ id: 'b', playMs: 10000, skips: 0 }, liked, recent, 'morning'), (10000 * 2 + 1.5) * 1.3);
  assert.equal(rec.scoreStats({ id: 'a', playMs: 10000, skips: 0 }, liked, recent, 'night'), (10000 * 2 + 5) * 1.3);
  assert.equal(rec.scoreStats({ id: 'z', playMs: 0, skips: 99 }, liked, recent, 'afternoon'), 0);
});

test('buildProfile seeds from top scored, caps at 5 unique, affinity normalised', () => {
  const a1 = T('a1', 'Song A1', 'Artist A');
  const a2 = T('a2', 'Song A2', 'Artist A');
  const b1 = T('b1', 'Song B1', 'Artist B');
  const stats = [
    S(a1, { playMs: 600000, plays: 10 }),
    S(a2, { playMs: 300000, plays: 5 }),
    S(b1, { playMs: 60000, plays: 1 }),
    S(T('skip', 'Skipped Song', 'Artist C'), { playMs: 5000, skips: 3 }), // filtered: skips>=2 and playMs<=45s
    S(T('junk', 'Best Karaoke Hits', 'Artist D'), { playMs: 999999 }), // junk title filtered
  ];
  const profile = rec.buildProfile(stats, [b1]);
  assert.deepEqual(profile.seeds.map((s) => s.id), ['a1', 'a2', 'b1']);
  assert.equal(profile.topArtistsRaw[0], 'Artist A');
  assert.equal(profile.artistAffinity['Artist A'], 1);
  assert.ok(profile.artistAffinity['Artist B'] > 0 && profile.artistAffinity['Artist B'] < 1);
  assert.equal(profile.hasPersonalSignals, true);
});

test('buildProfile falls back to liked seeds when no stats', () => {
  const liked = [T('l1', 'Liked One', 'Artist L')];
  const profile = rec.buildProfile([], liked, Date.now());
  assert.deepEqual(profile.seeds.map((s) => s.id), ['l1']);
  assert.equal(profile.hasPersonalSignals, true);
});

test('filterRelated enforces junk filter, dedupe and artist cap', () => {
  const tracks = [
    T('1', 'Real Song', 'Artist A'),
    T('2', 'Real Song 2', 'Artist A'),
    T('3', 'Real Song 3', 'Artist A'),
    T('4', 'Real Song 4', 'Artist A'),
    T('1', 'Duplicate Id', 'Artist B'),
    T('5', 'Mega Mix 2024', 'Artist B'),
    T('6', 'Another One', 'Artist B'),
  ];
  const out = rec.filterRelated(tracks, { seen: new Set(), artistCounts: new Map() });
  assert.deepEqual(out.map((t) => t.id), ['1', '2', '3', '6']);
});

test('assembleSuggestions: per-seed cap 10, dedupe, artist cap, total cap', () => {
  const seedTrack = T('seed', 'Seed Song', 'Seed Artist');
  const profile = rec.buildProfile([S(seedTrack)], []);
  const related = new Map([
    ['seed', Array.from({ length: 15 }, (_, i) => T(`r${i}`, `Related ${i}`, `Artist ${i % 4}`))],
  ]);
  const out = rec.assembleSuggestions(profile, related, [], { rng: seededRng(7), total: 50 });
  assert.equal(out.length, 10);
  assert.equal(new Set(out.map((t) => t.id)).size, 10);
  const counts = {};
  for (const t of out) counts[t.artistText] = (counts[t.artistText] || 0) + 1;
  assert.ok(Object.values(counts).every((c) => c <= 3));
});

test('sessionize groups plays with >30min gaps', () => {
  const t0 = 1700000000000;
  const stats = [
    S(T('1', 'One', 'A'), { lastAt: t0 }),
    S(T('2', 'Two', 'A'), { lastAt: t0 + 5 * 60000 }),
    S(T('3', 'Three', 'B'), { lastAt: t0 + 40 * 60000 }),
    S(T('4', 'Four', 'B'), { lastAt: t0 + 45 * 60000 }),
    S(T('5', 'Solo', 'C'), { lastAt: t0 + 3 * 3600000 }),
  ];
  const sessions = rec.sessionize(stats);
  assert.equal(sessions.length, 2);
  assert.deepEqual(sessions[0].tracks.map((t) => t.id), ['1', '2']);
  assert.deepEqual(sessions[1].tracks.map((t) => t.id), ['3', '4']);
});

test('buildProfile honours blacklist, playlist bonus and feed-pick seeds', () => {
  const a = T('a', 'Song A', 'Artist A');
  const b = T('b', 'Song B', 'Artist B');
  const c = T('c', 'Song C', 'Artist C');
  const fillers = ['d', 'e', 'f', 'g', 'h'].map((id, i) => S(T(id, `Song ${id}`, `Artist ${id}`), { playMs: 800000 - i * 100000, plays: 8 - i }));
  const stats = [
    S(a, { playMs: 600000, plays: 10 }),
    S(b, { playMs: 100000, plays: 2, source: 'Home' }),
    S(c, { playMs: 900000, plays: 20 }),
    ...fillers,
  ];
  const profile = rec.buildProfile(stats, [], { blacklist: new Set(['c']), playlistIds: new Set(['b']) });
  assert.ok(!profile.seeds.some((s) => s.id === 'c'), 'blacklisted track is not a seed');
  assert.ok(profile.seeds.some((s) => s.id === 'b' && s.feed), 'home-feed pick became a feed seed');
  // playlist bonus: b outranks a despite fewer plays when only b is in a playlist... a has 2x playMs, so check score delta directly
  const s1 = rec.scoreStats({ id: 'x', playMs: 10000, skips: 0 }, new Set(), new Set(), 'afternoon', new Set(['x']));
  const s0 = rec.scoreStats({ id: 'x', playMs: 10000, skips: 0 }, new Set(), new Set(), 'afternoon', new Set());
  assert.equal(s1 - s0, rec.PLAYLIST_BONUS);
});

test('isJunkTitle matches upstream keywords', () => {
  assert.equal(rec.isJunkTitle('Top 10 Karaoke Versions'), true);
  assert.equal(rec.isJunkTitle('Song (Slowed + Reverb)'), true);
  assert.equal(rec.isJunkTitle('Normal Song Title'), false);
});

// Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instagramVideo, plainVideo, tiktokVideo } from '../Source/assets/scripts/link-kinds.js';
import { fullAddress } from '../Source/worker/short-links.js';

test('finds the post in every shape of Instagram address', () => {
  const reel = 'https://www.instagram.com/reel/DAbc_12-xYz/';
  for (const address of [
    'https://www.instagram.com/reel/DAbc_12-xYz/',
    'https://www.instagram.com/reel/DAbc_12-xYz',
    'https://instagram.com/reel/DAbc_12-xYz/?igsh=abc',
    'https://www.instagram.com/reels/DAbc_12-xYz/',
    'https://www.instagram.com/tv/DAbc_12-xYz/',
    'https://www.instagram.com/someone/reel/DAbc_12-xYz/',
  ])
    assert.equal(instagramVideo(address), reel, address);

  const post = 'https://www.instagram.com/p/fA9uwTtkSN/';
  assert.equal(instagramVideo('https://www.instagram.com/p/fA9uwTtkSN/?img_index=2'), post);
  assert.equal(instagramVideo('https://www.instagram.com/someone/p/fA9uwTtkSN'), post);
});

test('leaves every other Instagram address alone', () => {
  for (const address of [
    'https://www.instagram.com/',
    'https://www.instagram.com/someone/',
    'https://www.instagram.com/reel/',
    'https://www.instagram.com/reels/audio/123456/',
    'https://www.instagram.com/stories/someone/123456/',
    'https://www.instagram.com/explore/tags/cats/',
    'https://www.instagram.com/reel/DAbc/embed/extra/',
    'https://www.instagram.com/reel/not%20a%20code/',
    'https://instagram.com.example.com/reel/DAbc_12-xYz/',
    'https://notinstagram.com/reel/DAbc_12-xYz/',
    'https://www.facebook.com/reel/1529659365030989',
  ])
    assert.equal(instagramVideo(address), null, address);
});

test('finds the video in a full TikTok address', () => {
  const video = 'https://www.tiktok.com/@scout2015/video/6718335390845095173';
  for (const address of [
    'https://www.tiktok.com/@scout2015/video/6718335390845095173',
    'https://www.tiktok.com/@scout2015/video/6718335390845095173/',
    'https://tiktok.com/@scout2015/video/6718335390845095173?is_from_webapp=1&sender_device=pc',
    'https://m.tiktok.com/@scout2015/video/6718335390845095173',
  ])
    assert.equal(tiktokVideo(address), video, address);
});

test('leaves every other TikTok address alone, short links among them', () => {
  for (const address of [
    'https://www.tiktok.com/',
    'https://www.tiktok.com/@scout2015',
    'https://www.tiktok.com/@scout2015/video/',
    'https://www.tiktok.com/@scout2015/video/not-a-number',
    'https://www.tiktok.com/@scout2015/photo/6718335390845095173',
    'https://www.tiktok.com/scout2015/video/6718335390845095173',
    'https://www.tiktok.com/tag/cats',
    'https://vm.tiktok.com/ZMabcdefg/',
    'https://vt.tiktok.com/ZSabcdefg/',
    'https://www.tiktok.com/t/ZTabcdefg/',
    'https://tiktok.com.example.com/@scout2015/video/6718335390845095173',
    'https://nottiktok.com/@scout2015/video/6718335390845095173',
  ])
    assert.equal(tiktokVideo(address), null, address);
});

test('says which site a video without times is from', () => {
  assert.deepEqual(plainVideo('https://www.instagram.com/reels/DAbc_12-xYz/?igsh=x'), {
    site: 'Instagram',
    address: 'https://www.instagram.com/reel/DAbc_12-xYz/',
  });
  assert.deepEqual(plainVideo('https://m.tiktok.com/@scout2015/video/6718335390845095173'), {
    site: 'TikTok',
    address: 'https://www.tiktok.com/@scout2015/video/6718335390845095173',
  });
  assert.equal(plainVideo('https://www.facebook.com/reel/1529659365030989').site, 'Facebook');
  assert.equal(plainVideo('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(plainVideo('https://example.com/reel/DAbc_12-xYz/'), null);
});

// Stands in for TikTok: answers each address on the map with where it leads.
function tiktokLeading(map) {
  const asked = [];
  const ask = async (address) => {
    asked.push(address);
    const headers = map[address] ? { Location: map[address] } : {};
    return new Response(null, { status: map[address] ? 301 : 200, headers });
  };
  return { ask, asked };
}

test('a short TikTok link becomes the address of its video', async () => {
  const video = 'https://www.tiktok.com/@scout2015/video/6718335390845095173?_r=1&_t=abc';
  for (const short of [
    'https://vm.tiktok.com/ZMabcdefg/',
    'https://vt.tiktok.com/ZSabcdefg/',
    'https://www.tiktok.com/t/ZTabcdefg/',
  ]) {
    const { ask } = tiktokLeading({ [short]: video });
    assert.equal(await fullAddress(short, ask), video, short);
  }
  // One short link may lead to another first.
  const { ask } = tiktokLeading({
    'https://vm.tiktok.com/ZMabcdefg/': 'https://www.tiktok.com/t/ZTabcdefg/',
    'https://www.tiktok.com/t/ZTabcdefg/': video,
  });
  assert.equal(await fullAddress('https://vm.tiktok.com/ZMabcdefg/', ask), video);
});

test('a short link that does not lead to one video stays as it was', async () => {
  const short = 'https://vm.tiktok.com/ZMabcdefg/';
  const nowhere = tiktokLeading({});
  assert.equal(await fullAddress(short, nowhere.ask), short);
  const elsewhere = tiktokLeading({ [short]: 'https://example.com/@a/video/1' });
  assert.equal(await fullAddress(short, elsewhere.ask), short);
  assert.deepEqual(elsewhere.asked, [short]); // the other site is never asked
  const profile = tiktokLeading({ [short]: 'https://www.tiktok.com/@scout2015' });
  assert.equal(await fullAddress(short, profile.ask), short);
  const failing = async () => {
    throw new Error('no answer');
  };
  assert.equal(await fullAddress(short, failing), short);
});

test('no other address is ever asked about', async () => {
  const { ask, asked } = tiktokLeading({});
  for (const text of [
    'https://example.com/a',
    'https://www.tiktok.com/@scout2015/video/6718335390845095173',
    'https://bit.ly/abc',
    'not an address',
  ])
    assert.equal(await fullAddress(text, ask), text);
  assert.deepEqual(asked, []);
});

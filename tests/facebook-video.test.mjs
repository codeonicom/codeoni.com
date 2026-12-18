// Run with:  node --test tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { facebookVideo } from '../Source/assets/scripts/link-kinds.js';

test('finds the video in every shape of Facebook video address', () => {
  const reel = 'https://www.facebook.com/reel/1529659365030989/';
  assert.equal(facebookVideo('https://www.facebook.com/reel/1529659365030989'), reel);
  assert.equal(facebookVideo('https://m.facebook.com/reel/1529659365030989/?mibextid=abc'), reel);

  const watch = 'https://www.facebook.com/watch/?v=10153231379946729';
  assert.equal(facebookVideo('https://www.facebook.com/watch/?v=10153231379946729&x=1'), watch);
  assert.equal(facebookVideo('https://facebook.com/watch?v=10153231379946729'), watch);

  const onPage = 'https://www.facebook.com/facebook/videos/10153231379946729/';
  assert.equal(
    facebookVideo('https://www.facebook.com/facebook/videos/10153231379946729/'),
    onPage
  );
  assert.equal(
    facebookVideo('https://www.facebook.com/facebook/videos/how-to-share/10153231379946729/'),
    onPage
  );
});

test('leaves every other address alone', () => {
  for (const address of [
    'https://www.facebook.com/facebook',
    'https://www.facebook.com/facebook/posts/123',
    'https://www.facebook.com/watch/',
    'https://www.facebook.com/reel/not-a-number',
    'https://facebook.com.example.com/reel/1529659365030989',
    'https://notfacebook.com/reel/1529659365030989',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
  ])
    assert.equal(facebookVideo(address), null, address);
});

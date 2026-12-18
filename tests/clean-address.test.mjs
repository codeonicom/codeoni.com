// Run with:  node --test tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanAddress, youtubeVideoId, siteOf } from '../Source/worker/clean-address.js';

const cleaned = (text) => cleanAddress(text).url;

test('removes tracking parameters and keeps the rest', () => {
  const result = cleanAddress(
    'https://example.com/post?id=7&utm_source=x&utm_medium=y&fbclid=abc&page=2'
  );
  assert.equal(result.url, 'https://example.com/post?id=7&page=2');
  assert.deepEqual(result.removed, ['utm_source', 'utm_medium', 'fbclid']);
});

test('leaves a clean address alone', () => {
  const result = cleanAddress('https://example.com/a/b?q=cache+keys#section-2');
  assert.equal(result.url, 'https://example.com/a/b?q=cache+keys#section-2');
  assert.deepEqual(result.removed, []);
});

test('drops the question mark when nothing is left after it', () => {
  assert.equal(cleaned('https://example.com/post?utm_campaign=spring'), 'https://example.com/post');
  assert.equal(cleaned('https://example.com/post?gclid=1#top'), 'https://example.com/post#top');
});

test('matches tracking names in any letter case', () => {
  assert.equal(
    cleaned('https://example.com/?UTM_Source=x&FBCLID=y&keep=1'),
    'https://example.com/?keep=1'
  );
});

test('removes highlighted-text fragments but keeps real anchors', () => {
  assert.equal(cleaned('https://example.com/a#:~:text=hello'), 'https://example.com/a');
  assert.equal(cleaned('https://example.com/a#install'), 'https://example.com/a#install');
});

test('lowercases the site name and removes sign-in details', () => {
  assert.equal(cleaned('https://user:pass@EXAMPLE.com/Path'), 'https://example.com/Path');
});

test('writes every shape of YouTube address one way', () => {
  const expected = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  for (const address of [
    'https://youtu.be/dQw4w9WgXcQ?si=abcdef',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s&feature=share',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ?start=10',
    'https://www.youtube.com/live/dQw4w9WgXcQ'
  ])
    assert.equal(cleaned(address), expected, address);
});

test('reports what was removed from a YouTube address', () => {
  assert.deepEqual(cleanAddress('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s&si=x').removed, [
    't',
    'si'
  ]);
});

test('keeps YouTube pages that are not one video', () => {
  assert.equal(
    cleaned('https://www.youtube.com/playlist?list=PL123&si=x'),
    'https://www.youtube.com/playlist?list=PL123'
  );
  assert.equal(youtubeVideoId('https://www.youtube.com/@somechannel'), null);
  assert.equal(youtubeVideoId('https://example.com/watch?v=dQw4w9WgXcQ'), null);
});

test('refuses anything that is not a web address', () => {
  for (const text of [
    '',
    'hello',
    'javascript:alert(1)',
    'ftp://example.com/file',
    'data:text/html,hi',
    'file:///etc/passwd'
  ]) {
    assert.equal(cleanAddress(text), null, text);
  }
});

test('trims spaces around a pasted address', () => {
  assert.equal(cleaned('  https://example.com/a  '), 'https://example.com/a');
});

test('names the site without www', () => {
  assert.equal(siteOf('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'youtube.com');
  assert.equal(siteOf('https://web.dev/articles/x'), 'web.dev');
});

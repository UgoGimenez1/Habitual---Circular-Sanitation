import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, serialize, slugify, toHtml, trackedUrl } from '../content/format.mjs';

const piece = { titulo: 'Baño: "seco"', resumen: 'Año \\ nuevo', fecha: '2026-01-02', tema: 'agua', imagen: '', cuerpo: 'Hola\n\n---\n\nChau' };

test('what the studio writes, the website reads back unchanged', () => assert.deepEqual(parse(serialize(piece)), piece));
test('Windows line endings are accepted', () => assert.equal(parse(serialize(piece).replace(/\n/g, '\r\n')).titulo, piece.titulo));
test('incomplete pieces are rejected', () => {
  assert.throws(() => parse(serialize({ ...piece, titulo: '' })), /titulo/);
  assert.throws(() => parse(serialize({ ...piece, tema: 'constructor' })), /tema/);
});
test('slugs drop accents', () => assert.equal(slugify('¿Cómo funciona un baño?'), 'como-funciona-un-bano'));
test('tracked links keep a site subfolder', () =>
  assert.equal(trackedUrl('https://x.org/sub/', 'a', 'instagram'), 'https://x.org/sub/notas/a.html?utm_source=instagram&utm_medium=social&utm_campaign=a'));
test('markdown is escaped and unsafe links stay text', () => {
  assert.equal(toHtml('<img onerror=x>'), '<p>&lt;img onerror=x&gt;</p>');
  assert.doesNotMatch(toHtml('[x](javascript:alert(1))'), /<a/);
  assert.equal(toHtml('- uno\n- **dos**'), '<ul><li>uno</li><li><strong>dos</strong></li></ul>');
});

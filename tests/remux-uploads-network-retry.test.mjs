import test from 'node:test';
import assert from 'node:assert/strict';
import * as remux from '../remux-uploads.mjs';

const { cmsCall } = remux;

// Замок бага: карточка #745ba682-0e49-41a3-812f-962239b26376
// Случай карточки: сеть обрывается после долгого распознавания перед PUT субтитров.
test('Случай карточки: повторяет оборванный PUT и сохраняет субтитры', async () => {
  let calls = 0;
  const fetchImpl = async (_url, init) => {
    calls++;
    assert.equal(init.method, 'PUT');
    if (calls === 1) throw new TypeError('fetch failed');
    return { ok: true, status: 200 };
  };
  assert.equal(typeof remux.s3Put, 'function');
  await remux.s3Put('captions/umxyf0dnd-horizontal.vtt', Buffer.from('WEBVTT\n'), 'text/vtt', fetchImpl);
  assert.equal(calls, 2);
});

test('Другой случай класса: повторяет оборванный GET другого видео', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    if (calls === 1) throw new TypeError('fetch failed');
    return { ok: true, status: 200, arrayBuffer: async () => Buffer.from('video') };
  };
  assert.equal(typeof remux.s3Get, 'function');
  assert.equal((await remux.s3Get('videos/another-upload.mp4', fetchImpl)).toString(), 'video');
  assert.equal(calls, 2);
});

test('Нормальный случай: успешный запрос не повторяется', async () => {
  let calls = 0;
  const payload = await cmsCall(async () => {
    calls++;
    return { ok: true, status: 200, text: async () => '{"assets":[]}' };
  }, { origin: 'https://siliconvalleyinvestclub.com', key: 'test', method: 'GET', path: '/api/internal/video-pipeline/assets' });
  assert.deepEqual(payload, { assets: [] });
  assert.equal(calls, 1);
});

test('Отсутствующий исходник остаётся no_source без повторов', async () => {
  let calls = 0;
  await assert.rejects(() => remux.s3Get('videos/missing-upload.mp4', async () => {
    calls++;
    return { ok: false, status: 404 };
  }), /^Error: S3 GET 404$/);
  assert.equal(calls, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { interviewVideo, captionsPlan } from './interview-captions-plan.mjs';

const hero = (id, extra = '') => `<main><figure class="sa-hero"><video class="sa-video" playsinline poster="/p.jpg"
        src="/svic-video/${id}.mp4?f=1" data-svic-vid="${id}" data-svic-single="1" data-svic-yt="${id}"${extra}></video></figure></main>`;
const CC = ' data-caption-url="/svic-captions/full-x.en.vtt" data-caption-language="en"';

test('an interview shown by the site player without captions is on the list', () => {
  for (const id of ['hPDQpBAvY_Y', 'Aq6mtdnN84Q', 'y9UTFs4fCQU']) {
    assert.deepEqual(interviewVideo(hero(id)), { id, captions: false });
    assert.deepEqual(captionsPlan([{ html: hero(id) }]).missing, [id]);
  }
});

test('captions already on the page are not fetched again', () => {
  assert.deepEqual(interviewVideo(hero('wFQ1T-h8OX8', CC)), { id: 'wFQ1T-h8OX8', captions: true });
  assert.deepEqual(captionsPlan([{ html: hero('wFQ1T-h8OX8', CC) }]).missing, []);
});

test('our own upload is not a YouTube video', () => {
  assert.equal(interviewVideo('<video data-svic-vid="umxyf0dnd-horizontal" src="/svic-video/a.mp4"></video>'), null);
  assert.equal(interviewVideo('<p>no video</p>'), null);
});

test('a list that sees no videos is a failure, not «everything is in place»', () => {
  assert.equal(captionsPlan([]).blind, true);
  assert.equal(captionsPlan([{ html: '<p>new markup</p>' }, { html: '<p>new markup</p>' }]).blind, true);
  assert.equal(captionsPlan([{ html: null }, { html: null }, { html: hero('hPDQpBAvY_Y') }]).blind, true);
  assert.equal(captionsPlan([{ html: hero('hPDQpBAvY_Y') }, { html: '<p>text interview</p>' }]).blind, false);
});

test('the workflow fetches captions on its own, not only together with a new recording', () => {
  const y = readFileSync(new URL('../.github/workflows/interview-full.yml', import.meta.url), 'utf8');
  assert.match(y, /node scripts\/interview-captions-plan\.mjs\n/);
  assert.match(y, /steps\.cc\.outputs\.ids != ''[\s\S]*--skip-download[\s\S]*--write-auto-subs/);
});

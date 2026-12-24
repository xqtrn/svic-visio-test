#!/usr/bin/env node
// Интервью без титров: список роликов, чьи титры надо забрать с YouTube (23.12.2026).
//
// Прежний список строился по вставке плеера YouTube в теле статьи. С октября шапку
// интервью рисует сам сайт тегом <video data-svic-single data-svic-yt="<id>">, вставки
// нет — список выходил пустым, прогон писал «все интервью уже у нас» и заканчивался
// зелёным, а новые интервью оставались без кнопки CC. Судим по тому, что видит
// зритель: ролик на странице есть, адреса титров на нём нет — титры нужны.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { postLinks, SITE } from './iv-covers-plan.mjs';

// → { id, captions } у страницы с записью интервью; null — ролика YouTube на ней нет
export function interviewVideo(html) {
  for (const [tag] of String(html || '').matchAll(/<video\b[^>]*>/g)) {
    const id = (tag.match(/\bdata-svic-yt="([A-Za-z0-9_-]{11})"/)
      || (/\bdata-svic-single="1"/.test(tag) && tag.match(/\bdata-svic-vid="([A-Za-z0-9_-]{11})"/)) || [])[1];
    if (id) return { id, captions: /\bdata-caption-url="[^"]+"/.test(tag) };
  }
  return null;
}

// pages: [{ html }]; html === null — страница не открылась
export function captionsPlan(pages) {
  const missing = new Set();
  let withVideo = 0, unread = 0;
  for (const p of pages) {
    if (p.html === null) { unread++; continue; }
    const v = interviewVideo(p.html);
    if (!v) continue;
    withVideo++;
    if (!v.captions) missing.add(v.id);
  }
  // Раздел есть, а роликов не видно почти ни на одной странице — ослепла проверка
  // (сменилась разметка, сайт не отвечает). Это красный прогон, не «всё на месте».
  return { missing: [...missing], withVideo, unread, blind: pages.length === 0 || withVideo * 2 < pages.length };
}

async function page(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (interview-captions)' }, signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.text();
    } catch { /* повтор ниже */ }
    await new Promise((ok) => setTimeout(ok, 1500 * (i + 1)));
  }
  return null;
}

async function cmdPlan() {
  const urls = postLinks(await page(SITE + '/interviews/') || '');
  const pages = [];
  for (let i = 0; i < urls.length; i += 5) {
    pages.push(...await Promise.all(urls.slice(i, i + 5).map(async (u) => ({ html: await page(SITE + u + '/') }))));
  }
  const plan = captionsPlan(pages);
  console.error(`интервью: ${urls.length} · с роликом: ${plan.withVideo} · не открылось: ${plan.unread} · без титров: ${plan.missing.length}`);
  if (plan.blind) { console.error('FATAL: ролики на страницах интервью не распознаны — разметка сменилась или сайт не отвечает'); process.exit(1); }
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `ids=${plan.missing.join(' ')}\n`);
  console.log(plan.missing.join(' '));
}

// Без слова-команды: iv-covers-plan.mjs читает argv и при импорте, «plan» запустил бы и его.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await cmdPlan();

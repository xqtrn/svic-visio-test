import test from 'node:test';
import assert from 'node:assert/strict';
import { settleYtInfo } from '../scripts/date-lum.mjs';

// Замок бага: карточка #11591e20-e0bb-4b4b-bd69-2f8b8a8349d2
// У страницы нет player URL, и превью YouTube нет: это снятый ролик, не
// временный yt-info. Дата иначе остаётся белой, а сторож держит дыру.
// Позднее «No player URL» не затирает более ранний вердикт «ролика нет».
// Превью на месте — экстрактор споткнулся, ролик жив, повтор остаётся.
const noPlayer = (id) => ({
  error: `ERROR: [youtube] ${id}: No player URL available; please report this issue`,
  client: 'tv_simply',
});

test('Замок бага: карточка #11591e20-e0bb-4b4b-bd69-2f8b8a8349d2 — нет плеера и нет превью значит ролик снят', () => {
  // Случай карточки: ни один клиент не нашёл player URL, превью нет.
  const card = settleYtInfo([noPlayer('abcdefghijk')], { playerPage: false });
  assert.equal(card.unavailable, true);
  assert.equal(card.info, undefined);

  // Другой случай класса: другой id, та же ошибка и нет превью.
  const other = settleYtInfo([noPlayer('zzzzzzzzzzz')], { playerPage: false });
  assert.equal(other.unavailable, true);

  // Более раннее «ролика нет» не затирается поздним «No player URL».
  const buried = settleYtInfo([
    { error: 'ERROR: [youtube] aaaaaaaaaaa: Video unavailable', client: 'web_safari' },
    noPlayer('aaaaaaaaaaa'),
  ], { playerPage: true });
  assert.equal(buried.unavailable, true);

  // Нормальный случай: превью есть — экстрактор споткнулся, ролик не хороним.
  const live = settleYtInfo([noPlayer('ccccccccccc')], { playerPage: true });
  assert.equal(live.unavailable, false);

  // Нормальный случай: сведения о живом ролике по-прежнему не unavailable.
  const ok = settleYtInfo([{ info: { duration: 40, formats: [] }, client: 'tv_simply' }]);
  assert.equal(ok.info.duration, 40);
  assert.equal(ok.unavailable, undefined);
});

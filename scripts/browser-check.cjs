const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const base = '/ontheroad-104km/';
const root = path.resolve(process.argv[2] || '_site');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };

function testAudio() {
  const samples = 8000 * 4;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write('RIFF');
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(8000, 24);
  buffer.writeUInt32LE(16000, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples * 2, 40);
  return buffer;
}

async function main() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (!url.pathname.startsWith(base)) return res.writeHead(404).end();
    const file = path.resolve(root, url.pathname.slice(base.length) || 'index.html');
    if (!file.startsWith(root + path.sep)) return res.writeHead(404).end();
    try {
      const data = await fs.readFile(file);
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' }).end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const host = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.RADIO_BROWSER || undefined });
    for (const [name,width,height] of [['desktop',1440,900],['tesla-landscape',1280,720],['mobile',390,844]]) {
      const page = await browser.newPage({ viewport: { width, height }, locale: 'zh-CN' });
      const problems = [];
      page.on('pageerror', error => problems.push(error.message));
      page.on('response', res => {
        if (res.url().startsWith(host + base) && res.status() >= 400) problems.push(res.url());
      });
      let streamed = 0, failDirect = false;
      await page.route('**/*', async route => {
        if (route.request().url().startsWith(host + base)) return route.continue();
        if (route.request().resourceType() === 'media') {
          if (failDirect && route.request().url().includes('lhttp.qtfm.cn/live/15318317/')) return route.abort();
          streamed += 1;
          return route.fulfill({ contentType: 'audio/wav', body: testAudio(), headers: { 'Access-Control-Allow-Origin': '*' } });
        }
        await route.abort();
      });
      await page.goto(host + base + '?archive=2026-12-16&date=2026-12-16', { waitUntil: 'domcontentloaded' });
      await page.locator('.calendar-pair .archive-month').nth(1).waitFor();
      await page.locator('.discovery-item').first().waitFor();
      assert.equal(await page.locator('.calendar-pair .archive-month').count(), 2);
      assert.doesNotMatch(await page.locator('body').innerText(), /\b(?:Daddy|Amanda)\b/i);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), name + ': horizontal overflow');
      await page.locator('#radio-english').click();
      await page.locator('#radio-directory').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#radio-play').count(), 0);
      assert.equal(await page.locator('#radio-directory a').count(), 0);
      assert.ok(await page.locator('#radio-directory-cnr').isEnabled());
      assert.equal(await page.locator('#radio-directory button:disabled').count(), 3);
      const bbc = page.locator('#bbc-episodes button');
      await bbc.first().waitFor();
      assert.equal(await bbc.count(), 2);
      const beforePlay = page.url();
      // Mock HLS transport with a controlled silent WAV, without contacting a real broadcaster.
      await page.evaluate(testUrl => {
        class FakeHls {
          static isSupported() { return true; }
          static Events = { MANIFEST_PARSED: 'manifest', ERROR: 'error' };
          on(event, fn) { if (event === 'manifest') this.ready = fn; }
          loadSource(url) { window.__testCnrSource = url; }
          attachMedia(audio) { audio.src = testUrl; this.ready(); }
          destroy() {}
        }
        window.Hls = FakeHls;
        const originalCanPlayType = HTMLMediaElement.prototype.canPlayType;
        HTMLMediaElement.prototype.canPlayType = function(type) {
          return type === 'application/vnd.apple.mpegurl' ? '' : originalCanPlayType.call(this, type);
        };
      }, 'data:audio/wav;base64,' + testAudio().toString('base64'));
      const cnr = page.locator('#radio-directory-cnr');
      await cnr.click();
      await page.waitForFunction(() => document.querySelector('#__104km_radio_audio').currentTime > 0.2);
      assert.equal(await page.locator('#__104km_radio_audio').getAttribute('src'), 'https://lhttp.qtfm.cn/live/15318317/64k.mp3');
      await cnr.click();
      failDirect = true;
      await cnr.click();
      await page.waitForFunction(() => window.__testCnrSource === window.radio104kmConfig.cnrStream);
      await page.waitForFunction(() => document.querySelector('#__104km_radio_audio').currentTime > 0.2);
      failDirect = false;
      assert.equal(await cnr.getAttribute('aria-pressed'), 'true');
      await bbc.first().click();
      assert.equal(await cnr.getAttribute('aria-pressed'), 'false');
      await page.waitForFunction(() => document.querySelector('#bbc-episodes audio').currentTime > 0.2);
      await bbc.nth(1).click();
      await page.waitForFunction(() => document.querySelectorAll('#bbc-episodes audio')[1].currentTime > 0.2);
      assert.ok(await page.locator('#bbc-episodes audio').first().evaluate(el => el.paused));
      await bbc.nth(1).click();
      assert.equal(page.url(), beforePlay);
      assert.equal(page.context().pages().length, 1);
      assert.equal(await page.locator('#radio-directory a').count(), 0);
      await page.locator('#radio-english').click();
      const audio = page.locator('.discovery-item audio[controls]').first();
      await audio.waitFor();
      await audio.evaluate(element => element.play());
      await page.waitForFunction(() => [...document.querySelectorAll('.discovery-item audio')].some(el => el.currentTime > 0.2));
      assert.ok(streamed > 0);
      assert.equal(await page.locator('.discovery-item audio[controls]').first().getAttribute('preload'), 'metadata');
      if (process.env.RADIO_SCREENSHOTS) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(process.env.RADIO_SCREENSHOTS, name + '.png') });
      }
      await page.getByRole('link', { name: /2026-12-17 有内容/ }).click();
      const embed = page.locator('iframe.podcast-embed').last();
      await embed.waitFor();
      assert.equal(await embed.getAttribute('src'), 'https://embed.podcasts.apple.com/cn/episode/1000806755777');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
      await page.goto(host + base + '?archive=2026-10-15&date=2026-10-15', { waitUntil: 'domcontentloaded' });
      await page.locator('.calendar-pair .archive-month').nth(1).waitFor();
      await page.locator('.discovery-item').first().waitFor();
      assert.match(await page.locator('body').innerText(), /历史上的今天/);
      assert.equal(await page.locator('.daily-course').count(), 0);
      await page.goto(host + base + '?archive=2026-12-26&date=2026-12-26', { waitUntil: 'domcontentloaded' });
      await page.locator('.daily-course summary').waitFor();
      await page.locator('.anniversary').waitFor();
      assert.match(await page.locator('.anniversary').innerText(), /2024-12-26/);
      assert.equal(await page.locator('.daily-course iframe').count(), 0);
      await page.locator('.daily-course summary').click();
      const lecture = page.locator('.daily-course iframe');
      await lecture.waitFor();
      assert.match(await lecture.getAttribute('src'), /bvid=BV1Lx41117ds&page=1&autoplay=0/);
      await page.locator('.daily-course select').selectOption('11');
      assert.match(await lecture.getAttribute('src'), /page=12&autoplay=0/);
      await page.locator('.daily-course summary').click();
      await lecture.waitFor({ state: 'detached' });
      await page.locator('.video-toggle').click();
      assert.match(await page.locator('.discovery-video-item iframe').getAttribute('src'), /player\.bilibili\.com/);
      await page.locator('.video-toggle').click();
      assert.equal(await page.locator('.discovery-video-item iframe').getAttribute('src'), null);
      const historyAudio = page.locator('.anniversary + .comp-podcast-card audio');
      await historyAudio.evaluate(el => el.play());
      await page.locator('.anniversary + .comp-podcast-card .playback-time').filter({hasText:'本机已听'}).waitFor();
      await historyAudio.evaluate(el => el.pause());
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2));
      await page.locator('#nav-next').click();
      await page.locator('.daily-course summary').filter({hasText:'第 2 讲'}).waitFor();
      assert.match(page.url(), /archive=2026-12-27&date=2026-12-27/);
      await page.goto(host + base + '?archive=2027-01-02&date=2027-01-02', { waitUntil: 'domcontentloaded' });
      await page.locator('.anniversary').waitFor();
      assert.equal(await page.locator('.daily-course').count(), 1);
      assert.equal(await page.locator('iframe[src*="youtube"], a[href*="youtube"]').count(), 0);
      assert.match(await page.locator('.anniversary').innerText(), /2025-01-02/);
      await page.goto(host + base + '?archive=2026-12-31&date=2026-12-31', { waitUntil: 'domcontentloaded' });
      const fallback = page.locator('.podcast-fallback');
      await fallback.waitFor();
      const urlBeforeFallback = page.url();
      await fallback.click();
      assert.equal(await page.locator('.podcast-fallback-wrap iframe').getAttribute('src'), 'https://embed.podcasts.apple.com/cn/episode/1000808571920');
      await fallback.click();
      assert.equal(await page.locator('.podcast-fallback-wrap iframe').count(), 0);
      assert.equal(page.url(), urlBeforeFallback);
      assert.deepEqual(problems, []);
      console.log(name + ': calendar, layout, archive, station directory and audio progress passed');
      await page.close();
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

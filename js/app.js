/* ============================================
   104KM — Phase 3C
   Main app logic
   ============================================ */

(function() {
  'use strict';

  // ========================================================
  // PHASE 1: Time helpers (Asia/Shanghai)
  // ========================================================
  function shanghaiNow() {
    const now = new Date();
    // Shanghai is UTC+8, fixed (no DST since 1991)
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60 * 1000;
    return new Date(utcMs + 8 * 60 * 60 * 1000);
  }

  function shanghaiTimeToMinutes(t) {
    if (!t) return 0;
    const parts = t.split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  function getClockMinutes() {
    const sh = shanghaiNow();
    return sh.getHours() * 60 + sh.getMinutes();
  }

  function todayISO() {
    const d = shanghaiNow();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  function formatDisplayDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const days = ['SUN','MON','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
    const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    return `${days[date.getDay()]} · ${months[m-1]} ${d}`;
  }

  // ========================================================
  // PHASE 2: Item state (localStorage)
  // ========================================================
  var STATE_KEY = '***';

  function getState() {
    try { return JSON.parse(localStorage.getItem(STATE_KEY)) || {}; } catch(e) { return {}; }
  }
  function saveState(state) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch(e) {}
  }
  function makeItemKey(dateKey, item) {
    return dateKey + '|' + (item.title || '').replace(/\s+/g, ' ').trim();
  }
  function getItemState(dateKey, item) {
    var state = getState();
    var key = makeItemKey(dateKey, item);
    return state[key] || 'none';
  }
  function setItemState(dateKey, item, newState) {
    var state = getState();
    var key = makeItemKey(dateKey, item);
    if (newState === 'none') { delete state[key]; }
    else { state[key] = newState; }
    saveState(state);
  }

  // ========================================================
  // PHASE 3: Item actionability
  // ========================================================
  function isActionable(item) {
    if (!item) return false;
    var url = item.url;
    if (!url) return false;
    if (typeof url !== 'string' || (!url.startsWith('http://') && !url.startsWith('https://'))) return false;
    if (item.verified !== true) return false;
    if (item.loginRequired === true) return false;
    return true;
  }
  function isActionableUrl(url, item) {
    if (!url) return false;
    if (typeof url !== 'string' || (!url.startsWith('http://') && !url.startsWith('https://'))) return false;
    if (item) {
      if (item.verified !== true) return false;
      if (item.loginRequired === true) return false;
    }
    return true;
  }

  // ========================================================
  // Map external URLs to inline embed URLs
  // Returns {type: 'iframe'|'audio', src: string} or null
  function getEmbedUrl(url, item) {
    if (!url || typeof url !== 'string') return null;

    // Bilibili video
    var biliBV = url.match(/bilibili\.com\/video\/(BV[a-zA-Z0-9]+)/);
    if (biliBV) {
      return { type: 'iframe', src: 'https://player.bilibili.com/player.html?bvid=' + biliBV[1] + '&autoplay=0&high_quality=1&danmaku=0' };
    }

    // YouTube
    var yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
    if (yt) {
      return { type: 'iframe', src: 'https://www.youtube.com/embed/' + yt[1] + '?autoplay=0' };
    }

    // Apple Podcasts embed (may require login — fallback button shown)
      var apple = url.match(/^https?:\/\/podcasts\.apple\.com\/([a-z-]+)\/(podcast\/[^?#]+(?:\?[^#]*)?)/i);
      if (apple) {
        return { type: 'iframe', src: 'https://embed.podcasts.apple.com/' + apple[1] + '/' + apple[2] };
      }

    // Xiaoyuzhou — no public embed; play via the episode's m4a mirror if available, else open in new tab
    if (/xiaoyuzhoufm\.com/.test(url)) {
      if (item && item.audio) {
        return { type: 'audio', src: item.audio };
      }
      return null;
    }

    // Direct audio URL from item data (e.g. .m4a)
    if (item && item.audio) {
      return { type: 'audio', src: item.audio };
    }

    return null;
  }

  // Show inline player modal (supports iframe and audio types)
  function showInlinePlayer(embedConfig, title, originalUrl) {
    closeInlinePlayer();
    var overlay = document.createElement('div');
    overlay.className = 'inline-player-overlay';
    overlay.id = 'inline-player';
    var externalLink = originalUrl
      ? '<a href="' + originalUrl + '" target="_blank" rel="noopener noreferrer" class="inline-player-external">在原站打开 ↗</a>'
      : '';
    var body = '';
    if (embedConfig.type === 'audio') {
      // HTML5 audio player for podcast-like content
      body = '<div class="inline-player-audio-wrap">' +
             '<audio id="__104km_inline_audio" controls autoplay src="' + embedConfig.src + '" preload="metadata"></audio>' +
             '<div class="inline-player-hint">▲ 顶部控件可播放/暂停/拖动</div>' +
             '</div>';
    } else {
      // iframe for video / embed
      body = '<div class="inline-player-frame-wrap" id="__104km_frame_wrap">' +
             '<iframe id="__104km_frame"' +
             ' src="' + embedConfig.src + '"'
             + ' allowfullscreen="true" allow="autoplay; encrypted-media; fullscreen"'
             + ' frameborder="0" scrolling="no"'
             + ' onload="window.__104km_frameLoaded(this)"' +
             + ' onerror="window.__104km_frameFailed(this)"></iframe>' +
             '<div class="inline-player-frame-fallback" id="__104km_frame_fallback" style="display:none">' +
             '<div class="inline-player-frame-fallback-msg">无法加载内置播放页</div>' +
             '<a href="' + (originalUrl || embedConfig.src) + '" target="_blank" rel="noopener noreferrer" class="inline-player-frame-fallback-btn">↗ 在原站打开</a>' +
             '</div>' +
             '</div>';
    }
    overlay.innerHTML = '' +
      '<div class="inline-player-backdrop" onclick="window.__104km_closeInlinePlayer()"></div>' +
      '<div class="inline-player-modal">' +
        '<button class="inline-player-close" onclick="window.__104km_closeInlinePlayer()" aria-label="关闭">×</button>' +
        '<div class="inline-player-title">' + (title || '正在播放') + '</div>' +
        body +
        '<div class="inline-player-footer">' + externalLink + '</div>' +
      '</div>';
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    setTimeout(function() {
      document.addEventListener('keydown', escHandler);
    }, 0);
  }
  function escHandler(e) { if (e.key === 'Escape') closeInlinePlayer(); }
  function closeInlinePlayer() {
    var existing = document.getElementById('inline-player');
    if (existing) existing.remove();
    document.body.style.overflow = '';
    document.removeEventListener('keydown', escHandler);
  }
  window.__104km_closeInlinePlayer = closeInlinePlayer;

  // Detect iframe load failure — show fallback button instead of blank player
  window.__104km_frameLoaded = function(iframe) {
    try {
      // If the iframe loaded but is empty (Apple Podcasts login wall, etc.), detect via contentWindow
      var doc;
      try { doc = iframe.contentWindow.document; } catch(e) { /* cross-origin, ignore */ }
      // Cross-origin iframes: we can't inspect content, assume OK
    } catch(e) {}
  };
  window.__104km_frameFailed = function(iframe) {
    var wrap = document.getElementById('__104km_frame_wrap');
    var fallback = document.getElementById('__104km_frame_fallback');
    if (fallback) fallback.style.display = 'flex';
    if (iframe) iframe.style.display = 'none';
    if (wrap) wrap.style.minHeight = '80px';
  };

  // ========================================================
  // Action button (state-aware)
  // ========================================================
  function makeAction(url, label, extraClass, dateKey, item) {
    var itemState = getItemState(dateKey, item);
    var itemKey = makeItemKey(dateKey, item);
    var extra = extraClass ? ' ' + extraClass : '';

    var isActionableItem = isActionable(item);
    var effectiveUrl = (isActionableItem && url) ? url : null;

    if (itemState === 'done') {
      return '<span class="btn-action done-badge' + extra + '" data-datekey="' + dateKey + '" data-itemkey="' + itemKey + '" onclick="window.__104km_cycle(event, this)">✓ DONE</span>';
    }


    if (!effectiveUrl) {
      return '<span class="btn-action' + extra + '" data-datekey="' + dateKey + '" data-itemkey="' + itemKey + '" onclick="window.__104km_cycle(event, this)">✓ DONE</span>';
    }
    return '<span class="btn-action primary' + extra + '" data-datekey="' + dateKey + '" data-itemkey="' + itemKey + '" data-url="' + effectiveUrl + '" onclick="window.__104km_cycle(event, this)">▶ ' + label + '</span>';
  }

  function makeTalk(url, label, item) {
    var effectiveUrl = isActionableUrl(url, item) ? url : null;
    if (!effectiveUrl) return '';
    return '<a href="' + url + '" target="_blank" rel="noopener noreferrer" class="btn-action school-btn">▶ ' + label + '</a>';
  }

  // Expose for components.js (must be set BEFORE init() runs render)
  window.makeAction = makeAction;
  window.makeTalk = makeTalk;
  window.isActionable = isActionable;
  window.isActionableUrl = isActionableUrl;
  window.getItemState = getItemState;
  window.setItemState = setItemState;
  window.makeItemKey = makeItemKey;
  window.applyOverride = function(items, dateKey) { return items; }; // stub
  window.getActiveOverride = function() { return null; }; // stub
  window.shanghaiTimeToMinutes = shanghaiTimeToMinutes;

  // ========================================================
  // RADIO PLAY (CNR1 中国之声)
  // ========================================================
  var __hlsLoading = null;

  function loadHlsForRadio() {
    if (window.Hls) return Promise.resolve();
    if (__hlsLoading) return __hlsLoading;
    __hlsLoading = new Promise(function(resolve, reject) {
      // Try local lib/ first (most reliable), then CDN fallbacks
      var candidates = [
        'https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js',
        'https://unpkg.com/hls.js@1.5.13/dist/hls.min.js',
        'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js'
      ];
      var i = 0;
      function tryNext() {
        if (i >= candidates.length) { reject(new Error('All HLS.js sources failed')); return; }
        var script = document.createElement('script');
        script.src = candidates[i++];
        var done = false;
        var timeout = setTimeout(function() { finish(false); }, 8000);
        function finish(ok) {
          if (done) return;
          done = true; clearTimeout(timeout);
          script.onload = script.onerror = null;
          if (ok && window.Hls) resolve();
          else { script.remove(); tryNext(); }
        }
        script.onload = function() { finish(true); };
        script.onerror = function() { finish(false); };
        document.head.appendChild(script);
      }
      tryNext();
    });
    __hlsLoading = __hlsLoading.catch(function(error) { __hlsLoading = null; throw error; });
    return __hlsLoading;
  }

  // Keep listening intent separate from transport state: only the user stops retries.
  var cnrStream = (window.radio104kmConfig || {}).cnrStream || '';
  var cnrOfficial = 'https://www.cnr.cn/';
  var radioAudio = null, radioHls = null, radioWanted = false, radioRun = 0;
  var radioRetry = null, radioWatch = null, radioAttempts = 0;
  var radioProgressAt = 0, radioLastTime = -1, radioHealthySince = 0;
  var radioNetworkFailed = false, radioParsed = false, radioHardRetry = false;
  var radioLastCheck = 0, radioSoftAt = 0;
  function radioBufferedAhead() {
    if (!radioAudio) return 0;
    for (var i = 0; i < radioAudio.buffered.length; i++) {
      if (radioAudio.currentTime >= radioAudio.buffered.start(i) - 0.1 && radioAudio.currentTime < radioAudio.buffered.end(i))
        return radioAudio.buffered.end(i) - radioAudio.currentTime;
    }
    return 0;
  }
  function radioState(state) {
    var btn = document.getElementById('radio-play');
    if (!cnrStream) return;
    btn.classList.toggle('is-playing', state === 'playing');
    btn.classList.toggle('is-error', state === 'error');
    btn.setAttribute('aria-pressed', String(radioWanted));
    var label = state === 'loading' ? '连接中 · 点此停止' : state === 'playing' ? '停止中国之声' : state === 'blocked' ? '点击播放中国之声' : state === 'error' ? '重试中国之声' : '播放中国之声';
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.querySelector('.radio-label').textContent = state === 'loading' ? '连接中…' : state === 'blocked' ? '点击播放中国之声' : state === 'error' ? '重试中国之声' : '中国之声';
    var dirStatus = document.getElementById('radio-directory-status');
    if (dirStatus) {
      dirStatus.textContent = state === 'playing' ? '当前：中国之声 · 正在播放'
        : state === 'loading' ? '当前：中国之声 · 连接中…'
        : state === 'error' ? '当前：中国之声 · 连接失败（可重试）'
        : state === 'blocked' ? '当前：中国之声 · 等待点击播放'
        : '当前：中国之声 · 未播放';
    }
    var dirCnr = document.getElementById('radio-directory-cnr');
    if (dirCnr) {
      dirCnr.textContent = state === 'playing' ? '停止' : state === 'loading' ? '取消' : state === 'error' ? '重试' : '播放';
    }
  }
  function releaseRadio() {
    radioRun++; // Invalidate promises and HLS events from the previous connection.
    if (radioHls) { radioHls.destroy(); radioHls = null; }
    if (radioAudio) {
      radioAudio.pause(); radioAudio.removeAttribute('src'); radioAudio.load();
    }
  }
  function stopRadio(failed) {
    radioWanted = false;
    clearTimeout(radioRetry); radioRetry = null;
    clearInterval(radioWatch); radioWatch = null;
    radioAttempts = 0; radioHealthySince = 0;
    radioNetworkFailed = false; radioSoftAt = 0;
    releaseRadio();
    radioState(failed ? 'error' : 'idle');
  }
  function retryRadio(hard) {
    if (!radioWanted) return;
    if (hard && radioRetry !== null && !radioHardRetry) { clearTimeout(radioRetry); radioRetry = null; }
    if (radioRetry !== null) return;
    radioHealthySince = 0;
    if (radioAudio.paused || radioBufferedAhead() < 0.5) radioState('loading');
    // Do not destroy playable buffers on a network error or an offline event.
    if (navigator.onLine === false) return;
    radioHardRetry = !!hard;
    var run = radioRun;
    var delay = Math.min(30000, 1000 * Math.pow(2, Math.min(radioAttempts++, 5)));
    radioRetry = setTimeout(function() {
      radioRetry = null;
      if (!radioWanted || run !== radioRun || navigator.onLine === false) return;
      if (!hard && radioHls) {
        try {
          radioNetworkFailed = false; radioSoftAt = Date.now();
          if (radioParsed) radioHls.startLoad();
          else radioHls.loadSource(cnrStream);
          if (radioAudio.paused) resumeRadio();
        } catch (_) { retryRadio(true); }
      } else {
        // Cancel a pending rebuild if playback recovered on its own.
        if (!radioAudio.error && !radioAudio.paused && Date.now() - radioProgressAt < 6000) return;
        releaseRadio(); connectRadio();
      }
    }, delay);
  }
  function resumeRadio() {
    var run = radioRun;
    try {
      var pending = radioAudio.play();
      if (pending) pending.catch(function(error) {
        if (!radioWanted || run !== radioRun) return;
        if (error.name === 'NotAllowedError') { stopRadio(false); radioState('blocked'); }
        else if (error.name !== 'AbortError') retryRadio(!radioHls);
      });
    } catch (_) { retryRadio(!radioHls); }
  }
  function connectRadio() {
    if (!radioWanted) return;
    if (navigator.onLine === false) { radioState('loading'); return; }
    var run = ++radioRun, recoveredMedia = false;
    radioProgressAt = Date.now(); radioLastTime = -1; radioHealthySince = 0;
    radioLastCheck = Date.now(); radioSoftAt = 0; radioParsed = false; radioNetworkFailed = false;
    radioState('loading');
    var url = cnrStream;
    function active() { return radioWanted && run === radioRun; }
    function fail(error) {
      if (!active()) return;
      if (error && error.name === 'NotAllowedError') {
        stopRadio(false); radioState('blocked');
      } else if (!error || error.name !== 'AbortError') { retryRadio(!radioHls); }
    }
    function play() {
      if (!active()) return;
      try { var pending = radioAudio.play(); if (pending) pending.catch(fail); }
      catch (error) { fail(error); }
    }
    function nativeFallback() {
      if (!active()) return;
      if (!radioAudio.canPlayType('application/vnd.apple.mpegurl')) { stopRadio(true); return; }
      radioAudio.src = url; play();
    }
    // Chromium may advertise native HLS but leave only one short segment buffered.
    // Prefer the measured MSE player; retain native HLS where MSE is unsupported.
    loadHlsForRadio().then(function() {
      if (!active()) return;
      if (!window.Hls || !window.Hls.isSupported()) { nativeFallback(); return; }
      radioHls = new window.Hls({
        lowLatencyMode: false,
        liveSyncDurationCount: 4,
        liveMaxLatencyDurationCount: 8,
        maxBufferLength: 60,
        backBufferLength: 30,
        playlistLoadPolicy: { default: {
          maxTimeToFirstByteMs: 15000, maxLoadTimeMs: 20000,
          timeoutRetry: { maxNumRetry: 6, retryDelayMs: 1000, maxRetryDelayMs: 4000 },
          errorRetry: { maxNumRetry: 6, retryDelayMs: 1000, maxRetryDelayMs: 4000 }
        } },
        // Proxy retries can take about 12s. Do not abort it at HLS's 10s TTFB.
        fragLoadPolicy: { default: {
          maxTimeToFirstByteMs: 15000, maxLoadTimeMs: 25000,
          timeoutRetry: { maxNumRetry: 6, retryDelayMs: 1000, maxRetryDelayMs: 8000 },
          errorRetry: { maxNumRetry: 6, retryDelayMs: 1000, maxRetryDelayMs: 8000 }
        } }
      });
      radioHls.on(window.Hls.Events.MANIFEST_PARSED, function() { if (active()) { radioParsed = true; play(); } });
      radioHls.on(window.Hls.Events.ERROR, function(event, data) {
        if (!active() || !data.fatal) return;
        if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR && !recoveredMedia) {
          recoveredMedia = true;
          try { radioHls.recoverMediaError(); play(); } catch (error) { fail(error); }
        } else {
          radioNetworkFailed = data.type === window.Hls.ErrorTypes.NETWORK_ERROR;
          retryRadio(!radioNetworkFailed);
        }
      });
      radioHls.loadSource(url); radioHls.attachMedia(radioAudio);
    }).catch(function() { nativeFallback(); });
  }
  function checkRadio() {
    if (!radioWanted) return;
    var now = Date.now(), time = radioAudio.currentTime;
    var gap = now - radioLastCheck; radioLastCheck = now;
    // A native sliding timeline can move backwards; any real movement counts.
    if (!radioAudio.paused && Math.abs(time - radioLastTime) > 0.05 && radioLastTime >= 0) {
      radioLastTime = time; radioProgressAt = now;
      radioSoftAt = 0;
      if (!radioHealthySince) radioHealthySince = now;
      if (now - radioHealthySince >= 30000) radioAttempts = 0;
      radioState('playing');
    } else {
      radioLastTime = time;
      radioHealthySince = 0;
      // After a suspended/throttled tab, first allow a fresh observation window.
      if (gap > 10000) { radioProgressAt = now; return; }
      if (navigator.onLine === false) return;
      if (now - radioProgressAt >= 15000 && !radioSoftAt && radioRetry === null) {
        radioSoftAt = now;
        if (radioHls) retryRadio(false);
        else resumeRadio();
      }
      if (now - radioProgressAt >= 45000) retryRadio(true);
    }
  }
  function initRadio() {
    var btn = document.getElementById('radio-play');
    if (!btn) return;
    btn.removeAttribute('onclick');
    if (!cnrStream) {
      btn.title = '中国之声官方入口 · 新窗口';
      btn.setAttribute('aria-label', btn.title);
      btn.querySelector('.radio-label').textContent = '中国之声 ↗';
    }
    ['radio-station-panel','radio-station-panel-phone'].forEach(function(id) {
      var panel = document.getElementById(id); if (panel) panel.remove();
    });
    radioAudio = document.createElement('audio');
    radioAudio.id = '__104km_radio_audio'; radioAudio.preload = 'none';
    document.body.appendChild(radioAudio);
    radioAudio.addEventListener('playing', function() {
      if (!radioWanted) { radioAudio.pause(); return; }
      document.querySelectorAll('audio').forEach(function(other) { if (other !== radioAudio) other.pause(); });
      radioState('playing');
    });
    // A transport pause is not a request to stop. The button / other media are.
    radioAudio.addEventListener('error', function() {
      // Let HLS classify/recover media errors first; native errors need reload.
      if (radioWanted && radioAudio.error && !radioHls) retryRadio(true);
    });
    radioAudio.addEventListener('ended', function() { if (radioWanted) retryRadio(true); });
    document.addEventListener('play', function(event) {
      if (event.target !== radioAudio && /^(AUDIO|VIDEO)$/.test(event.target.tagName) && radioWanted) stopRadio(false);
    }, true);
    window.addEventListener('online', function() {
      if (!radioWanted) return;
      // Resume the loader without detaching media or throwing away its buffer.
      if (radioHls) {
        if (radioNetworkFailed || radioAudio.paused || radioBufferedAhead() < 5) retryRadio(false);
      } else if (!radioAudio.getAttribute('src') || radioAudio.error) retryRadio(true);
      else if (radioAudio.paused) resumeRadio();
    });
    document.addEventListener('visibilitychange', function() {
      if (!document.hidden) checkRadio();
    });
    window.addEventListener('pageshow', checkRadio);
    if (cnrStream) radioState('idle');
    function startRadio() {
      if (!cnrStream) { window.open(cnrOfficial, '_blank', 'noopener,noreferrer'); return; }
      radioWanted = true; radioAttempts = 0;
      radioWatch = setInterval(checkRadio, 2000);
      connectRadio();
    }
    btn.addEventListener('click', function() {
      if (radioWanted) { stopRadio(false); return; }
      startRadio();
    });
    setupRadioDirectory();
    function setupRadioDirectory() {
      var englishBtn = document.getElementById('radio-english');
      var directory = document.getElementById('radio-directory');
      if (!directory) {
        directory = document.createElement('div');
        directory.id = 'radio-directory';
        directory.className = 'radio-directory';
        directory.hidden = true;
        directory.setAttribute('role', 'region');
        directory.setAttribute('aria-label', '广播电台');
        directory.innerHTML =
          '<div class="radio-directory-header"><span>广播电台</span><button type="button" class="radio-directory-close" id="radio-directory-close" aria-label="关闭">×</button></div>' +
          '<div class="radio-directory-status" id="radio-directory-status" role="status">BBC 节目回听</div>' +
          '<div class="radio-directory-list">' +
            '<div id="bbc-episodes" class="radio-directory-list"></div>' +
            '<div class="radio-directory-status">直播与新闻 · 官方网站</div>' +
            '<div class="radio-directory-row"><div><strong>中国之声 CNR1</strong><span>中国之声</span></div><button type="button" class="radio-directory-cnr-btn" id="radio-directory-cnr">' + (cnrStream ? '播放' : '官方入口 ↗') + '</button></div>' +
            '<a class="radio-directory-row" data-radio-external="BBC World Service English" href="https://www.bbc.com/audio/play/live/bbc_world_service" target="_blank" rel="noopener noreferrer"><strong>BBC World Service English</strong><span class="radio-directory-arrow">直播 ↗</span></a>' +
            '<a class="radio-directory-row" data-radio-external="BBC Radio 4" href="https://www.bbc.com/audio/play/live/bbc_radio_fourfm" target="_blank" rel="noopener noreferrer"><strong>BBC Radio 4</strong><span class="radio-directory-arrow">直播 ↗</span></a>' +
            '<a class="radio-directory-row" data-radio-external="NPR News Now" href="https://podcasts.apple.com/us/podcast/npr-news-now/id121493675" target="_blank" rel="noopener noreferrer"><div><strong>NPR News Now</strong><span>5 分钟新闻 · 每小时更新 · 查看最新一期（站外）</span></div><span class="radio-directory-arrow" aria-hidden="true">↗</span></a>' +
          '</div>';
        document.body.appendChild(directory);
      }
      var episodes = document.getElementById('bbc-episodes');
      var status = document.getElementById('radio-directory-status');
      var loading = false;
      function loadBbcEpisodes() {
        if (loading || episodes.childElementCount) return;
        loading = true;
        status.textContent = '正在加载 BBC 节目…';
        // Use the same publisher media as the archive, without copying URLs into the UI.
        var date = '2026-12-16';
        fetch(ARCHIVE_URL_PREFIX + date + '.json').then(function (resp) {
          if (!resp.ok) throw Error('BBC programmes unavailable');
          return resp.json();
        }).then(function (data) {
          var items = data.days[date].discoveryPrograms.filter(function (item) {
            return item.id.startsWith('bbc:') && item.audio;
          });
          if (!items.length) throw Error('No BBC programmes');
          items.forEach(function (item) {
            var row = document.createElement('div');
            row.className = 'radio-directory-row';
            row.innerHTML = '<div><strong></strong><span></span></div>' +
              '<button type="button" class="radio-episode-btn" aria-pressed="false">▶ 播放</button>';
            row.querySelector('strong').textContent = item.title;
            row.querySelector('span').textContent = item.source + ' · ' + item.duration;
            var playButton = row.querySelector('button');
            playButton.setAttribute('aria-label', '播放 ' + item.title);
            var audio = document.createElement('audio');
            audio.preload = 'none';
            audio.controls = true;
            audio.hidden = true;
            audio.setAttribute('aria-label', '收听 ' + item.title);
            var timeout;
            function setPlaying(playing) {
              playButton.setAttribute('aria-pressed', String(playing));
              playButton.textContent = playing ? '暂停' : '▶ 播放';
              playButton.setAttribute('aria-label', (playing ? '暂停 ' : '播放 ') + item.title);
            }
            function unavailable() {
              clearTimeout(timeout);
              setPlaying(false);
              status.textContent = '音频连接失败，请重试或查看原节目。';
              fallback.hidden = false;
            }
            var fallback = document.createElement('a');
            fallback.href = item.url;
            fallback.target = '_blank';
            fallback.rel = 'noopener noreferrer';
            fallback.textContent = '查看原节目 ↗';
            fallback.hidden = true;
            audio.addEventListener('play', function () {
              document.querySelectorAll('audio').forEach(function (other) {
                if (other !== audio) other.pause();
              });
              setPlaying(true);
              status.textContent = '正在连接…';
              clearTimeout(timeout);
              timeout = setTimeout(function () {
                if (audio.paused || audio.currentTime > 0) return;
                audio.pause();
                audio.removeAttribute('src');
                audio.load();
                unavailable();
              }, 15000);
            });
            audio.addEventListener('playing', function () {
              clearTimeout(timeout);
              status.textContent = '正在播放 · ' + item.title;
              fallback.hidden = true;
            });
            audio.addEventListener('pause', function () {
              clearTimeout(timeout);
              setPlaying(false);
              if (!audio.error && fallback.hidden) status.textContent = 'BBC 节目回听';
            });
            audio.addEventListener('error', unavailable);
            playButton.addEventListener('click', function () {
              if (!audio.paused) { audio.pause(); return; }
              fallback.hidden = true;
              audio.hidden = false;
              if (!audio.src || audio.error) audio.src = item.audio;
              audio.play().catch(function (error) {
                if (error.name !== 'AbortError') unavailable();
              });
            });
            episodes.append(row, audio, fallback);
          });
          status.textContent = 'BBC 节目回听';
        }).catch(function () {
          status.textContent = 'BBC 节目暂时无法加载，请重新打开面板。';
        }).finally(function () { loading = false; });
      }
      function closeDirectory() {
        directory.hidden = true;
        if (englishBtn) englishBtn.setAttribute('aria-expanded', 'false');
      }
      if (englishBtn) {
        englishBtn.addEventListener('click', function(event) {
          event.stopPropagation();
          directory.hidden = !directory.hidden;
          englishBtn.setAttribute('aria-expanded', String(!directory.hidden));
          if (!directory.hidden) loadBbcEpisodes();
        });
      }
      var closeBtn = document.getElementById('radio-directory-close');
      if (closeBtn) closeBtn.addEventListener('click', closeDirectory);
      var dirCnr = document.getElementById('radio-directory-cnr');
      if (dirCnr) dirCnr.addEventListener('click', function() {
        if (!cnrStream) { window.open(cnrOfficial, '_blank', 'noopener,noreferrer'); return; }
        if (radioWanted) stopRadio(false); else startRadio();
      });
      directory.querySelectorAll('a[data-radio-external]').forEach(function(link) {
        link.addEventListener('click', function() {
          if (radioWanted) stopRadio(false);
          episodes.querySelectorAll('audio').forEach(function (audio) { audio.pause(); });
          closeDirectory();
        });
      });
      document.addEventListener('click', function(event) {
        if (directory.hidden) return;
        if (event.target.closest && (event.target.closest('#radio-directory') || event.target.closest('#radio-english'))) return;
        closeDirectory();
      });
      document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape' && !directory.hidden) closeDirectory();
      });
      radioState(radioWanted ? (radioAudio && !radioAudio.paused ? 'playing' : 'loading') : 'idle');
    }
    // A date change reloads this document. Attempt only once per tab session,
    // including failed/blocked attempts; never defer playback to a date click.
    var firstVisit = false;
    try {
      firstVisit = sessionStorage.getItem('104km-radio-entry-v1') !== '1';
      sessionStorage.setItem('104km-radio-entry-v1', '1');
    } catch (error) {
      // Without session storage, same-site navigation must still stay silent.
      try {
        var referrer = new URL(document.referrer);
        firstVisit = referrer.origin !== location.origin || !referrer.pathname.startsWith(location.pathname.replace(/[^/]*$/, ''));
      } catch (_) { firstVisit = true; }
    }
    if (firstVisit && cnrStream) startRadio();
  }

  // ========================================================
  // DATA LOAD
  // ========================================================
  var weekData = null;
  var currentDate = null;
  var isPreview = false;
  var isArchive = false;
  var ARCHIVE_URL_PREFIX = 'data/weeks/';

  function loadWeekData() {
    return fetch('data/week.json?v=4&t=' + Date.now())
      .then(function(resp) {
        if (!resp.ok) throw new Error('Failed to load week data');
        return resp.json();
      })
      .then(function(data) {
        weekData = data;
        return true;
      })
      .catch(function(e) {
        console.error('Error loading week data:', e);
        return false;
      });
  }

  // ========================================================
  // TIME-BASED NOW / NEXT / LATER
  // ========================================================
  function computeNowNextLater(items, dateKey) {
    if (!items || items.length === 0) return { now: null, next: null, later: [] };
    var nowMinutes = getClockMinutes();
    var now = null;
    var next = null;
    var later = [];
    var pastCount = 0;

    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var startStr = item.start || '00:00';
      var endStr = item.end || null;
      var startMin = shanghaiTimeToMinutes(startStr);
      var endMin = endStr ? shanghaiTimeToMinutes(endStr) : null;

      if (now) {
        later.push(item);
      } else if (nowMinutes >= startMin && (endMin === null || nowMinutes < endMin)) {
        now = item;
      } else if (nowMinutes < startMin) {
        if (!next) { next = item; } else { later.push(item); }
      } else {
        pastCount++;
      }
    }
    if (!now && !next && pastCount > 0) {
      now = items[Math.min(pastCount - 1, items.length - 1)];
      later = items.slice(pastCount);
    }
    if (!now && items.length > 0) {
      now = items[items.length - 1];
      later = [];
    }
    return { now: now, next: next, later: later };
  }

  // ========================================================
  // RENDER: LATER
  // ========================================================
  function renderLater(laterItems) {
    if (!laterItems || laterItems.length === 0) return '';
    const itemsHTML = laterItems.map(item => {
      const typeLabel = item.type === 'podcast' ? 'PODCAST'
        : item.type === 'conversation' ? 'TALK'
        : item.type === 'article' ? 'READ'
        : item.type === 'free' ? 'FREE' : '';
      const modeLabel = item.mode === 'primary' ? '频道一'
        : item.mode === 'together' ? 'TOGETHER' : 'FREE';
      return '<div class="later-item"><span class="later-time">' + item.start + '</span><span class="later-mode ' + item.mode + '">' + modeLabel + '</span><span class="later-type">' + typeLabel + '</span></div>';
    }).join('<span class="later-slash">·</span>');

    return '<div class="later-strip"><span class="later-label">LATER</span><div class="later-items">' + itemsHTML + '</div></div>';
  }

  // ========================================================
  // RENDER: DISCOVERY TODAY
  // ========================================================
  function renderDiscoveryToday(discoveryToday, dateKey) {
    if (!discoveryToday) return '';
    if (window.__104km_renderByType && (discoveryToday.type === 'school' || discoveryToday.type === 'event' || discoveryToday.type === 'psychology' || discoveryToday.type === 'interesting')) {
      var item = {
        type: discoveryToday.type === 'psychology' ? 'school' : discoveryToday.type,
        title: discoveryToday.title,
        course: discoveryToday.course,
        prompt: discoveryToday.prompt,
        hint: discoveryToday.hint,
        url: discoveryToday.url,
        why: discoveryToday.prompt,
        day: discoveryToday.course || ''
      };
      return window.__104km_renderByType(item, dateKey);
    }
    if (discoveryToday.type === 'mini_game' && window.__104km_render.mini_game) {
      var gameId = discoveryToday.gameId || (dateKey + '_discovery_today');
      var totalRounds = (discoveryToday.rounds || []).length;
      return window.__104km_render.mini_game(discoveryToday, dateKey, { currentRound: 0 });
    }
    var courseLabel = discoveryToday.course
      ? '<div class="discovery-today-course">' + discoveryToday.course.toUpperCase() + '</div>' : '';
    var talkLink = makeTalk(discoveryToday.url, 'TALK ABOUT IT →', discoveryToday);
    return '<div class="discovery-today-card">' + courseLabel +
      '<div class="discovery-today-title">' + discoveryToday.title + '</div>' +
      '<div class="discovery-today-prompt">' + discoveryToday.prompt + '</div>' +
      (talkLink ? '<div class="comp-actions">' + talkLink + '</div>' : '') +
      '</div>';
  }

  // ========================================================
  // RENDER: DISCOVERY WORLD (interesting list)
  // ========================================================
  function renderDiscoveryWorld(discovery, dateKey) {
    if (!discovery) return '';
    var a = discovery;
    var interestingCard = '';
    if (a.weekly && a.weekly.interesting && a.weekly.interesting.length > 0) {
      var i = a.weekly.interesting[0];
      if (window.__104km_render.interesting) {
        interestingCard = window.__104km_render.interesting(i, dateKey);
      }
    }
    var schoolsCard = '';
    if (a.weekly && a.weekly.school && a.weekly.school.length > 0) {
      schoolsCard = a.weekly.school.map(function(s) {
        return '<div class="card-base" style="background:#fffdf8;color:#1a1a1a;border-radius:10px;padding:12px 14px;margin-bottom:8px;"><div style="font-size:0.7rem;color:#7a5c3a;letter-spacing:0.1em;text-transform:uppercase;font-weight:600;">' + (s.subject || '') + '</div><div style="font-size:0.88rem;font-weight:600;margin:4px 0;">' + (s.topic || s.title || '') + '</div><div style="font-size:0.75rem;color:#555;">' + (s.concept || s.prompt || '') + '</div></div>';
      }).join('');
    }
    return interestingCard + schoolsCard;
  }

  // ========================================================
  // RENDER: ALL
  // ========================================================
  function render(dateKey) {
    if (!weekData) return;
    document.querySelectorAll('.discovery-content').forEach(function (el) { el.remove(); });
    document.body.classList.remove('discovery-edition');
    if (window.mountEditionHistory) window.mountEditionHistory(dateKey);

    const segments = weekData.days && weekData.days[dateKey];
    if (!segments) {
      // Empty / not found
      document.getElementById('header-day').textContent = formatDisplayDate(dateKey);
      document.getElementById('header-week').textContent = (weekData.week && weekData.week.label) || '';
      return;
    }

    const items = segments.primary || [];
    const isEmpty = items.length === 0;
    document.body.classList.toggle('is-quiet-day', isEmpty);

    document.getElementById('header-day').textContent = formatDisplayDate(dateKey);
    document.getElementById('header-week').textContent = (weekData.week && weekData.week.label) || '';

    var previewEl = document.getElementById('preview-date-label');
    if (isPreview) {
      previewEl.textContent = 'PREVIEW: ' + formatDisplayDate(dateKey);
      previewEl.classList.add('visible');
    } else {
      previewEl.classList.remove('visible');
    }

    if (segments.editionType === 'discovery-radio' && window.renderDiscoveryEdition) {
      window.renderDiscoveryEdition(segments, dateKey);
      updateNavigation();
      return;
    }

    var timeSlots = computeNowNextLater(items, dateKey);

    // Now
    var nowCard = '';
    if (timeSlots.now && window.__104km_renderByType) {
      nowCard = window.__104km_renderByType(timeSlots.now, dateKey, {showNextHeader: false});
    } else if (timeSlots.now) {
      nowCard = '<div class="now-section"><div class="now-eyebrow"><span class="now-label">NOW</span></div><div class="now-title">' + timeSlots.now.title + '</div></div>';
    }
    set('now-render', nowCard);
    set('phone-now-render', nowCard);
    set('desktop-now-render', nowCard);

    // Next
    var nextCard = '';
    if (timeSlots.next && window.__104km_renderByType) {
      nextCard = window.__104km_renderByType(timeSlots.next, dateKey, {showNextHeader: true});
    }
    set('next-render', nextCard);
    set('phone-next-render', nextCard);

    // Later
    var laterHTML = timeSlots.later.length > 0 ? renderLater(timeSlots.later) : '';
    set('later-render', laterHTML);
    set('phone-later-render', laterHTML);
    set('desktop-later-render', laterHTML);

    // Discovery today
    var discoveryToday = (weekData.days[dateKey] && weekData.days[dateKey].discoveryToday) || null;
    var discoveryTodayHTML = renderDiscoveryToday(discoveryToday, dateKey);
    set('discovery-today-render', discoveryTodayHTML);
    set('phone-discovery-today-render', discoveryTodayHTML);
    set('desktop-discovery-today-render', discoveryTodayHTML);

    // Discovery World
    // Daily selections must not replace the shared content on historical dates.
    var dailyWorld = segments.discoveryWorld;
    var discoveryWorldHTML = Array.isArray(dailyWorld)
      ? dailyWorld.map(function(item) {
          return window.__104km_render.interesting(item, dateKey);
        }).join('')
      : renderDiscoveryWorld(weekData.discovery, dateKey);
    set('discovery-world-render', discoveryWorldHTML);
    set('phone-discovery-world-render', discoveryWorldHTML);
    set('desktop-discovery-world-render', discoveryWorldHTML);

    // Nav arrows
    var prevBtn = document.getElementById('nav-prev');
    var nextBtn = document.getElementById('nav-next');
    if (prevBtn) {
      prevBtn.disabled = false;
      prevBtn.removeAttribute('disabled');
    }
    if (nextBtn) {
      nextBtn.disabled = false;
      nextBtn.removeAttribute('disabled');
    }
  }

  function set(id, html) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }

  // ========================================================
  // CYCLE STATE on action button click
  // ========================================================
  window.__104km_cycle = function(event, el) {
    event.preventDefault();
    event.stopPropagation();
    var dateKey = el.getAttribute('data-datekey');
    var itemKey = el.getAttribute('data-itemkey');
    var url = el.getAttribute('data-url') || '';
    if (!dateKey || !itemKey) return;

    var state = getState();
    var current = state[itemKey] || 'none';
    var next;

    if (current === 'none') {
      next = url ? 'playing' : 'done';
    } else if (current === 'playing') {
      next = 'done';
    } else {
      next = 'none';
    }

    if (next === 'none') {
      delete state[itemKey];
    } else {
      state[itemKey] = next;
    }
    saveState(state);

    if (url && current === 'none') {
      // Try to find the matching item from current data context
      var embedConfig = getEmbedUrl(url, findItemByUrl(url));
      if (embedConfig) {
        var card = el.closest('.card-base');
        var titleEl = card ? card.querySelector('.podcast-title, .video-title, .interesting-title, .now-title, .next-title, .discovery-today-title, .article-title') : null;
        var titleText = titleEl ? titleEl.textContent : '';
        showInlinePlayer(embedConfig, titleText, url);
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    }

    render(dateKey);
  };

  // Find an item in week data by URL (used to look up audio m4a URL for inline player)
  function findItemByUrl(targetUrl) {
    if (!weekData || !targetUrl) return null;
    function search(items) {
      if (!items || !Array.isArray(items)) return null;
      for (var i = 0; i < items.length; i++) {
        if (items[i] && items[i].url === targetUrl) return items[i];
      }
      return null;
    }
    if (weekData.days) {
      var dayKeys = Object.keys(weekData.days);
      for (var d = 0; d < dayKeys.length; d++) {
        var day = weekData.days[dayKeys[d]];
        var found = search(day.primary);
        if (found) return found;
      }
    }
    if (weekData.discovery) {
      var am = weekData.discovery;
      if (am.weekly) {
        var f = search(am.weekly.interesting) || search([am.weekly.music]);
        if (f) return f;
      }
      var f2 = search(am.interesting);
      if (f2) return f2;
    }
    return null;
  }

  // ========================================================
  // PREV / NEXT DATE navigation
  // ========================================================
  var calendarDates;
  function updateNavigation() {
    document.getElementById('nav-prev').disabled = !getAdjacentDate('prev');
    document.getElementById('nav-next').disabled = !getAdjacentDate('next');
  }
  window.updateEditionNavigation = function (dates) {
    calendarDates = dates.sort();
    updateNavigation();
  };
  function getDaysInOrder() {
    if (calendarDates) return calendarDates;
    if (!weekData || !weekData.days) return [];
    return Object.keys(weekData.days).sort();
  }
  function getAdjacentDate(direction) {
    var current = currentDate || todayISO();
    var dates = getDaysInOrder();
    if (dates.length === 0) return null;
    var idx = dates.indexOf(current);
    if (idx === -1) {
      if (direction === 'prev') {
        var before = dates.filter(function(d) { return d < current; });
        return before.length > 0 ? before[before.length - 1] : null;
      } else {
        var after = dates.filter(function(d) { return d > current; });
        return after.length > 0 ? after[0] : null;
      }
    }
    if (direction === 'prev' && idx > 0) return dates[idx - 1];
    if (direction === 'next' && idx < dates.length - 1) return dates[idx + 1];
    return null;
  }

  // ========================================================
  // ---------- TOAST (for MEMORIES / SETTINGS / menu) ----------
  function showToast(msg) {
    var existing = document.getElementById('__104km_toast');
    if (existing) existing.remove();
    var t = document.createElement('div');
    t.id = '__104km_toast';
    t.textContent = msg;
    t.style.cssText = 'position:fixed;top:60px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.88);color:#fff8e0;padding:8px 16px;border-radius:20px;font-size:0.85rem;z-index:9999;backdrop-filter:blur(6px);border:1px solid rgba(231,200,110,0.3);box-shadow:0 4px 12px rgba(0,0,0,0.4);';
    document.body.appendChild(t);
    setTimeout(function() { if (t.parentNode) t.remove(); }, 2500);
  }

  function initToastButtons() {
    var btns = document.querySelectorAll('.toast-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function(e) {
        e.preventDefault();
        var msg = this.getAttribute('data-toast') || '功能开发中';
        showToast(msg);
      });
    }
  }

  // INIT
  // ========================================================
  // Keep the document and live radio alive while changing dated editions.
  var editionLoad = 0;
  var committedUrl = window.location.href;
  function navigateEdition(href, historyMode) {
    var url = new URL(href, window.location.href);
    var params = url.searchParams;
    var archive = params.get('archive');
    var requestedDate = params.get('date') || archive;
    var run = ++editionLoad;
    var app = document.getElementById('app');
    app.setAttribute('aria-busy', 'true');
    var source = archive ? ARCHIVE_URL_PREFIX + encodeURIComponent(archive) + '.json?v=20261105-reorder' : 'data/week.json?v=20261105-reorder&t=' + Date.now();
    return fetch(source, { cache: 'no-cache' }).then(function(resp) {
      if (!resp.ok) throw Error('Edition unavailable');
      return resp.json();
    }).then(function(data) {
      if (run !== editionLoad) return;
      var date = requestedDate || todayISO();
      if (!requestedDate && data.days && !data.days[date]) {
        var dates = Object.keys(data.days).sort();
        date = dates.filter(function(d) { return d <= date; }).pop() || dates[0];
      }
      if (!data.days || !data.days[date]) throw Error('Edition unavailable');
      // Only edition players are replaced; the radio element stays in body.
      app.querySelectorAll('audio,video').forEach(function(media) { media.pause(); });
      weekData = data;
      currentDate = date;
      isArchive = !!archive;
      isPreview = !isArchive && (!!requestedDate || date !== todayISO());
      document.body.classList.toggle('is-archive', isArchive);
      document.querySelector('.brand-name').textContent = '104km';
      document.querySelector('.brand-tagline').textContent = 'Roads. Ideas. Us.';
      document.title = '104km · ' + date;
      render(date);
      if (historyMode === 'push') window.history.pushState(null, '', url.href);
      committedUrl = url.href;
      if (historyMode) window.scrollTo(0, 0);
    }).catch(function(error) {
      if (run !== editionLoad) return;
      // Preserve the current edition and radio when a request fails.
      if (historyMode === 'pop') window.history.replaceState(null, '', committedUrl);
      showToast('该日期暂时无法加载，请重试');
      console.error('Edition navigation:', error);
    }).finally(function() {
      if (run === editionLoad) app.removeAttribute('aria-busy');
    });
  }
  function init() { navigateEdition(window.location.href); }

  function adjacentEdition(direction) {
    var date = getAdjacentDate(direction);
    if (!date) return;
    var url = new URL(window.location.href);
    if (calendarDates) url.searchParams.set('archive', date);
    url.searchParams.set('date', date);
    navigateEdition(url.href, 'push');
  }
  var prevBtn = document.getElementById('nav-prev');
  if (prevBtn) prevBtn.addEventListener('click', function() { adjacentEdition('prev'); });
  var nextBtn = document.getElementById('nav-next');
  if (nextBtn) nextBtn.addEventListener('click', function() { adjacentEdition('next'); });

  document.addEventListener('click', function(event) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    var link = event.target.closest && event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    var url = new URL(link.href, window.location.href);
    var normalize = function(path) { return path.replace(/index\.html$/, '').replace(/\/$/, ''); };
    if (url.origin !== window.location.origin || normalize(url.pathname) !== normalize(window.location.pathname) || url.hash) return;
    if (Array.from(url.searchParams.keys()).some(function(key) { return key !== 'date' && key !== 'archive'; })) return;
    event.preventDefault();
    navigateEdition(url.href, 'push');
  });
  window.addEventListener('popstate', function() { navigateEdition(window.location.href, 'pop'); });

  // Expose for tests
  window._test_isActionable = isActionable;
  window._test_isActionableUrl = isActionableUrl;
  window._test_shanghaiNow = shanghaiNow;

  window.onerror = function(msg, src, line, col, err) {
    var app = document.getElementById('app');
    if (app) {
      app.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:60vh;gap:12px;text-align:center;padding:40px;"><div style="font-size:1.1rem;color:#f0f0f0">104KM load error</div><div style="font-size:0.8rem;color:#888;font-style:italic">' + (msg || 'unknown') + '</div></div>';
    }
  };

  try {
    init();
    initRadio();
    initToastButtons();
  } catch(e) {
    window.onerror(e.message, '', 0, 0, e);
  }
})();

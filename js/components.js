/* ============================================
   104KM — Components (card renderers)
   ============================================ */

(function() {
  'use strict';

  window.__104km_render = window.__104km_render || {};

  // Defensive: ensure window.makeAction exists (will be overridden by app.js)
  if (typeof window.makeAction !== 'function') {
    window.makeAction = function() { return ''; };
  }

  function imgWithFallback(src, alt, cls, w, h) {
    if (!src) return '<div class="' + cls + '-fallback" style="width:' + (w||80) + 'px;height:' + (h||80) + 'px;background:#1a1a1a;display:flex;align-items:center;justify-content:center;font-size:0.7rem;color:#888;">' + (alt || '') + '</div>';
    return '<img src="' + src + '" alt="' + (alt || '') + '" class="' + cls + '" width="' + (w||80) + '" height="' + (h||80) + '" loading="lazy" />';
  }

  // Safe accessor — never throws ReferenceError
  function safeMakeAction() {
    try {
      if (typeof window.makeAction === 'function') {
        return window.makeAction.apply(null, arguments);
      }
    } catch(e) {
      console.warn('makeAction failed:', e);
    }
    return '';  // no-op fallback
  }

  // ================================================================
  // F. MUSIC CARD / PODCAST CARD
  // ================================================================
  window.__104km_render.podcast = function(item, dateKey, extra) {
    extra = extra || {};
    var artwork = item.artwork ? imgWithFallback(item.artwork, 'PODCAST', 'podcast-artwork', 80, 80) : '';
    var whyHTML = item.why ? '<div class="comp-why">' + item.why + '</div>' : '';
    var duration = item.duration ? '<span class="comp-duration">' + item.duration + '</span>' : '';
    var actionBtn = safeMakeAction(item.url, item.playLabel || 'PLAY', 'podcast-play-btn', dateKey, item);
    if (item.externalPlayback && item.url) {
      var playUrl = String(item.url).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      actionBtn = '<a href="' + playUrl + '" target="_blank" rel="noopener noreferrer" class="btn-action primary podcast-play-btn">▶ 在 Apple Podcasts 播放 ↗</a>';
    }
    if (item.textOnly) actionBtn = '';

    var headerHTML = '';
    if (item.url) {
      headerHTML = '<div class="podcast-header">' + artwork + '</div>';
    }

    var audioHTML = '';
    // Only accept episode players from the supported provider, never an arbitrary iframe.
    if (/^https:\/\/embed\.podcasts\.apple\.com\/[a-z]{2}\/episode\/\d+$/.test(item.embedUrl)) {
      audioHTML = '<div class="comp-podcast-audio-wrap">' +
        '<iframe class="podcast-embed" src="' + item.embedUrl + '" title="Apple 播客播放器" loading="lazy" allow="autoplay"></iframe>' +
        '</div>';
      actionBtn = '';
    } else if (item.audio) {
      var audioSrc = item.audio;
      try {
        var audioUrl = new URL(audioSrc, location.href);
        if (audioUrl.host === 'media.xyzcdn.net' && !item.directAudio) {
          audioSrc = '/audio-proxy?url=' + encodeURIComponent(item.audio);
        }
      } catch (e) { /* keep original src if URL parse fails */ }
      audioHTML = '<div class="comp-podcast-audio-wrap">' +
        '<audio controls preload="metadata" src="' + audioSrc + '">' +
        '</audio>' +
        '<div class="comp-podcast-audio-hint">▶ 播放 · 拖动进度条</div>' +
        '</div>';
      if (/^https:\/\/embed\.podcasts\.apple\.com\/[a-z]{2}\/episode\/\d+$/.test(item.fallbackEmbedUrl)) {
        audioHTML += '<button type="button" class="btn-action podcast-fallback" data-src="' + item.fallbackEmbedUrl + '" aria-expanded="false">备用播放器（Apple）</button><div class="comp-podcast-audio-wrap podcast-fallback-wrap" hidden></div>';
      }
      actionBtn = '';
    }

    return '<div class="comp-podcast-card card-base ' + (extra.extraClass || '') + '">' +
      '<div class="podcast-body">' +
        headerHTML +
        '<div class="podcast-info">' +
          (item.source ? '<div class="podcast-source">' + item.source + '</div>' : '') +
          '<div class="podcast-title">' + item.title + '</div>' +
          whyHTML +
          '<div class="comp-actions">' +
            actionBtn +
            duration +
          '</div>' +
        '</div>' +
      '</div>' +
      audioHTML +
    '</div>';
  };

  // ================================================================
  // C. VIDEO CARD
  // ================================================================
  window.__104km_render.video = function(item, dateKey) {
    var artwork = item.artwork ? imgWithFallback(item.artwork, 'VIDEO', 'video-thumbnail', 320, 180) : '';
    var whyHTML = item.why ? '<div class="comp-why">' + item.why + '</div>' : '';
    var descHTML = item.description ? '<div class="comp-video-desc"><pre>' + item.description + '</pre></div>' : '';
    var actionBtn = safeMakeAction(item.url, 'WATCH', 'video-watch-btn', dateKey, item);

    // Inline Bilibili embed — direct iframe in the card (no modal)
    var inlineEmbed = '';
    if (item.url && /bilibili\.com\/video\/(BV[a-zA-Z0-9]+)/.test(item.url)) {
      var bv = item.url.match(/bilibili\.com\/video\/(BV[a-zA-Z0-9]+)/)[1];
      inlineEmbed = '<div class="comp-video-embed-wrap">' +
        '<iframe src="https://player.bilibili.com/player.html?bvid=' + bv + '&autoplay=0&high_quality=1&danmaku=0"' +
        ' allowfullscreen="true" allow="encrypted-media; fullscreen"' +
        ' frameborder="0" scrolling="no"></iframe>' +
        '</div>';
    }

    return '<div class="comp-video-card card-base">' +
      '<div class="video-info">' +
        (item.source ? '<div class="video-source">' + item.source + '</div>' : '') +
        '<div class="video-title">' + item.title + '</div>' +
        whyHTML +
        descHTML +
        '<div class="comp-actions">' +
          actionBtn +
        '</div>' +
      '</div>' +
      inlineEmbed +
    '</div>';
  };

  // ================================================================
  // D. AP / SCHOOL CARD
  // ================================================================
  window.__104km_render.school = function(item, dateKey) {
    var courseLabel = item.course ? '<div class="school-course">' + item.course.toUpperCase() + '</div>' : '';
    var hintHTML = item.hint ? '<div class="school-hint">💡 ' + item.hint + '</div>' : '';
    var talkBtn = '';
    if (item.url && item.url.startsWith('http')) {
      talkBtn = '<a href="' + item.url + '" target="_blank" rel="noopener noreferrer" class="btn-action school-btn">PREP →</a>';
    }
    return '<div class="comp-school-card card-base">' +
      '<div class="school-paper">' +
        courseLabel +
        '<div class="school-title">' + item.title + '</div>' +
        (item.prompt ? '<div class="school-prompt">' + item.prompt + '</div>' : '') +
        hintHTML +
        '<div class="comp-actions">' + talkBtn + '</div>' +
      '</div>' +
    '</div>';
  };

  // ================================================================
  // H. INTERESTING / DISCOVERY CARD
  // ================================================================
  window.__104km_render.interesting = function(item, dateKey) {
    var categoryLabel = item.category ? '<div class="interesting-category">' + item.category + '</div>' : '';
    var actionBtn = item.url ? safeMakeAction(item.url, 'EXPLORE', 'interesting-btn', dateKey, item) : '';
    if (item.externalOnly && item.url) {
      actionBtn = window.makeTalk(item.url, '外部打开', item);
    }

    // Inline Bilibili embed — iframe directly in the card
    var inlineEmbed = '';
    if (!item.externalOnly && item.url && /bilibili\.com\/video\/(BV[a-zA-Z0-9]+)/.test(item.url)) {
      var bv = item.url.match(/bilibili\.com\/video\/(BV[a-zA-Z0-9]+)/)[1];
      inlineEmbed = '<div class="comp-video-embed-wrap">' +
        '<iframe src="https://player.bilibili.com/player.html?bvid=' + bv + '&autoplay=0&high_quality=1&danmaku=0"' +
        ' allowfullscreen="true" allow="encrypted-media; fullscreen"' +
        ' frameborder="0" scrolling="no"></iframe>' +
        '</div>';
    }

    return '<div class="comp-interesting-card card-base">' +
      categoryLabel +
      '<div class="interesting-title">' + item.title + '</div>' +
      (item.description ? '<div class="interesting-desc">' + item.description + '</div>' : '') +
      (item.why ? '<div class="comp-why">' + item.why + '</div>' : '') +
      '<div class="comp-actions">' + actionBtn + '</div>' +
      inlineEmbed +
    '</div>';
  };

  // ================================================================
  // F. MUSIC CARD (alias for podcast)
  // ================================================================
  window.__104km_render.music = function(item, dateKey) {
    return window.__104km_render.podcast(item, dateKey, {extraClass: 'comp-music-card'});
  };

  // ================================================================
  // I. FREE
  // ================================================================
  window.__104km_render.free = function(item) {
    return '<div class="comp-free-card card-base">' +
      '<div class="free-label">FREE</div>' +
      (item.title ? '<div class="free-title">' + item.title + '</div>' : '') +
      (item.description ? '<div class="free-desc">' + item.description + '</div>' : '') +
    '</div>';
  };

  // ================================================================
  // Router by type
  // ================================================================
  window.__104km_renderByType = function(item, dateKey, extra) {
    if (!item || !item.type) return '';
    var fn = window.__104km_render[item.type];
    if (typeof fn === 'function') {
      try { return fn(item, dateKey, extra); }
      catch(e) { console.warn('Render error for type ' + item.type + ':', e); return ''; }
    }
    return '';
  };

})();

(function () {
  'use strict';
  function esc(s) { var e = document.createElement('span'); e.textContent = s || ''; return e.innerHTML; }
  function additionalLink(link) {
    var external = /^https?:\/\//i.test(link.url);
    return '<a class="btn-action discovery-external discovery-source-link" href="' + esc(link.url) + '"' + (external ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(link.label) + '</a>';
  }
  function length(items) { if (items.some(function(i) { return !Number.isFinite(i.durationSeconds); })) return ''; var s = items.reduce(function (n, i) { return n + i.durationSeconds; }, 0); return s ? Math.floor(s / 3600) + ' 小时 ' + Math.floor(s % 3600 / 60) + ' 分' : ''; }
  function conciseDescription(value) {
    var s = String(value || '').split(/\s*回听依据[：:]|\s*日期与来源已于/, 1)[0];
    if (/收藏迁入|研究站收藏迁入|不作为[“"]?历史上的今天|活动日与上传日尚未确认|没有完成全片收听/.test(s)) return '';
    return s.replace(/\s*[·，,；;]?\s*未完整收听/g, '').trim();
  }
  function alternatesBlock(item) {
    var list = item.alternateVersions || [];
    if (!list.length) return '';
    return '<div class="discovery-alternates"><p class="discovery-alternates-label">同一场节目的其他 ' + list.length + ' 个上传版本</p><ul>' + list.map(function (v) {
      var meta = [v.source, v.duration].filter(Boolean).join(' · ');
      return '<li><a href="' + esc(v.url) + '" target="_blank" rel="noopener noreferrer">' + esc(v.title) + '</a>' + (meta ? '<span class="discovery-alternates-meta">' + esc(meta) + '</span>' : '') + (v.parts ? '<span class="discovery-alternates-meta">' + esc(v.parts) + '</span>' : '') + '</li>';
    }).join('') + '</ul></div>';
  }
  function videoCard(item) {
    var description = item.seriesId === 'xuzidong-modern-public-2016' ? '' : conciseDescription(item.description);
    var audio = item.audio ? '<div class="comp-podcast-audio-wrap"><audio controls preload="metadata" src="' + esc(item.audio) + '"></audio></div>' : '';
    return '<div class="comp-video-card card-base"><div class="video-info"><div class="video-source">' + esc(item.source) + '</div><h3 class="video-title">' + esc(item.title) + '</h3>' + (item.why && !/^从原研究站收藏中回听/.test(item.why) ? '<p class="comp-why">' + esc(item.why) + '</p>' : '') + (description ? '<p>' + esc(description) + '</p>' : '') + (item.playlist && item.playlist.length ? '<label class="playlist-label">选择分集 <select class="collection-playlist" aria-label="选择 ' + esc(item.title) + ' 的分集">' + item.playlist.map(function(p) { return '<option value="' + esc(p.embedUrl) + '" data-url="' + esc(p.url) + '">P' + p.page + ' · ' + esc(p.title) + ' · ' + esc(p.duration) + '</option>'; }).join('') + '</select></label>' : '') + alternatesBlock(item) + (item.temporalNote ? '<p class="edition-provenance">' + esc(item.temporalNote) + '</p>' : '') + '</div>' + audio + (item.embedUrl ? '<div class="comp-video-embed-wrap"><iframe title="' + esc(item.title) + '" src="' + esc(item.embedUrl) + '" loading="lazy" allow="fullscreen; encrypted-media" allowfullscreen></iframe></div>' : '') + '</div>';
  }
  function column(name, theme, items, date) {
    if (/^按已核验日期的对应月日回听/.test(theme)) theme = '';
    return '<section class="discovery-column' + (items.filter(function(i) { return i.type === 'video'; }).length > 1 ? ' discovery-video-grid' : '') + '" aria-label="' + name + '">' +
      (theme ? '<p class="discovery-theme">' + esc(theme === '研究站收藏迁入 · 原视频与完整分集' ? '视频收藏' : theme) + '</p>' : '') + (length(items) ? '<p class="discovery-total">' + length(items) + '</p>' : '') +
      items.map(function (item) {
        var category = (item.category || '').replace(/^收藏回听 · .+$/, '收藏回听');
        var dateBasis = item.dateBasis === '当前播放版本首次上线日（原始节目日期待核实）' ? '视频上线' : item.dateBasis;
        var card = item.type === 'video' ? videoCard(item) : window.__104km_render.podcast(item, date);
        return '<article class="discovery-item' + (item.type === 'video' ? ' discovery-video-item' : '') + '">' + (category && !/编辑安排/.test(item.category || '') ? '<div class="discovery-category">' + esc(category) + '</div>' : '') +
          card +
          ((item.scheduleBasisDate || item.originalPublishedDate) ? '<div class="discovery-origin">' + esc(dateBasis && !/^用户指定/.test(dateBasis) ? dateBasis : '原始发布') + ' · ' + esc(item.scheduleBasisDate || item.originalPublishedDate) + '</div>' : '') +
          (item.url ? '<a class="btn-action discovery-external discovery-source-link" href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer">' + esc(item.linkLabel || '查看节目来源 ↗') + '</a>' : '') + (item.links || []).filter(function (link) { return !/^排期日期出处/.test(link.label); }).map(additionalLink).join('') + '</article>';
      }).join('') + '</section>';
  }
  window.renderDiscoveryEdition = function (day, date, supplement) {
    if (!supplement) {
    document.body.classList.add('discovery-edition');
    document.querySelector('.brand-name').textContent = '104KM';
    document.querySelector('.brand-tagline').textContent = 'On the Road';
    document.getElementById('header-week').textContent = day.theme;
    document.title = '104km radio · ' + date;
    // initRadio already attaches the click listener. Avoid toggling twice.
    document.getElementById('radio-play').removeAttribute('onclick');
    }
    var app = document.getElementById('app');
    var section = document.createElement('div');
    section.className = 'discovery-content' + (supplement ? ' discovery-supplement' : '');
    section.innerHTML = '' +
      (supplement ? '<h2>' + esc(day.theme) + '</h2>' : '') + '<div class="discovery-columns"' + (!day.discoveryPrograms.length ? ' style="grid-template-columns:minmax(0,1fr)"' : '') + '>' + column('主题节目', day.primaryTheme, day.primary, date) + (day.discoveryPrograms.length ? column('发现更多', day.discoveryTheme, day.discoveryPrograms, date) : '') + '</div>' +
      '<p><a class="btn-action discovery-external discovery-library-link" href="video-library.html">全部研究站视频收藏 ↗</a></p>' + (day.conversation && !/^(每条均注明排期依据|按需选择；原节目日期、后期播放版本与日期证据分别记录)/.test(day.conversation) ? '<p class="discovery-conversation">' + esc(day.conversation) + '</p>' : '') + '<a class="btn-action discovery-external discovery-home-link" href="./">返回电台首页</a>';
    app.appendChild(section);
    section.querySelectorAll('.collection-playlist').forEach(function(select) { select.addEventListener('change',function() { var article=select.closest('article'); article.querySelector('iframe').src=select.value; var link=article.querySelector('.discovery-external'); link.href=select.selectedOptions[0].dataset.url; }); });
    // Preserve the existing station selector and audio behavior.
    var panel = document.getElementById('radio-station-panel');
    if (panel) app.insertBefore(panel, app.firstChild);
    section.querySelectorAll('.podcast-embed').forEach(function (frame) {
      frame.title = '收听 ' + frame.closest('article').querySelector('.podcast-title').textContent;
    });
    section.querySelectorAll('audio').forEach(function (audio) {
      var article = audio.closest('article');
      audio.setAttribute('aria-label', '收听 ' + article.querySelector('.podcast-title, .video-title').textContent);
      var hint = article.querySelector('.comp-podcast-audio-hint');
      if (hint) {
        audio.addEventListener('error', function () {
          hint.textContent = '音频暂时无法加载，请重试或查看原节目。';
          hint.setAttribute('role', 'status');
        });
        audio.addEventListener('playing', function () {
          hint.textContent = '▶ 播放 · 拖动进度条';
        });
      }
      audio.addEventListener('play', function () {
        document.querySelectorAll('audio').forEach(function (other) { if (other !== audio) other.pause(); });
      });
    });
  };
})();

(function () {
  'use strict';
  var dailyStart = '2026-12-26';
  var course;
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
  function isYouTube(item) { return /^https:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\//i.test(item.url || item.sourceUrl || ''); }
  function videoPlayer(item, date) {
    if (isYouTube(item)) return '';
    if (!item.embedUrl) return '';
    var lazy = date >= dailyStart && !(item.playlist && item.playlist.length);
    var source = (lazy ? ' data-src="' : ' src="') + esc(item.embedUrl) + '"';
    return (lazy ? '<button class="btn-action video-toggle" aria-expanded="false" type="button">▶ 观看视频</button>' : '') +
      '<div class="comp-video-embed-wrap"' + (lazy ? ' hidden' : '') + '><iframe title="' + esc(item.title) +
      '"' + source + ' loading="lazy" allow="fullscreen; encrypted-media" allowfullscreen></iframe></div>';
  }
  function videoCard(item, date) {
    var description = item.seriesId === 'xuzidong-modern-public-2016' ? '' : conciseDescription(item.description);
    var audio = item.audio ? '<div class="comp-podcast-audio-wrap"><audio controls preload="metadata" src="' + esc(item.audio) + '"></audio></div>' : '';
    return '<div class="comp-video-card card-base"><div class="video-info"><div class="video-source">' + esc(item.source) + '</div><h3 class="video-title">' + esc(item.title) + '</h3>' + (item.why && !/^从原研究站收藏中回听/.test(item.why) ? '<p class="comp-why">' + esc(item.why) + '</p>' : '') + (date >= dailyStart && item.duration ? '<span class="video-duration">' + esc(item.duration) + '</span>' : '') + (description ? '<p>' + esc(description) + '</p>' : '') + (item.playlist && item.playlist.length ? '<label class="playlist-label">选择分集 <select class="collection-playlist" aria-label="选择 ' + esc(item.title) + ' 的分集">' + item.playlist.map(function(p) { return '<option value="' + esc(p.embedUrl) + '" data-url="' + esc(p.url) + '">P' + p.page + ' · ' + esc(p.title) + ' · ' + esc(p.duration) + '</option>'; }).join('') + '</select></label>' : '') + alternatesBlock(item) + (item.temporalNote ? '<p class="edition-provenance">' + esc(item.temporalNote) + '</p>' : '') + '</div>' + audio + videoPlayer(item, date) + '</div>';
  }
  function dateLabel(item, date) {
    var original = item.originalPublishedDate;
    if (date >= dailyStart && original && original < date && original.slice(5) === date.slice(5) &&
        (item.type === 'podcast' || (item.publicationEvidence && item.publicationEvidence.originalDateVerified))) {
      var event = item.type === 'video' ? '活动' : '首发';
      return '<div class="discovery-category anniversary">历史上的今天 · ' + esc(original) + ' ' + event + '</div>';
    }
    if (date >= dailyStart && item.type === 'video' && item.versionPublishedDate && !original) {
      return '<div class="discovery-category">B站上线 · ' + esc(item.versionPublishedDate) + '</div>';
    }
    return '';
  }
  function column(name, theme, items, date) {
    if (/^按已核验日期的对应月日回听/.test(theme)) theme = '';
    return '<section class="discovery-column' + (items.filter(function(i) { return i.type === 'video'; }).length > 1 ? ' discovery-video-grid' : '') + '" aria-label="' + name + '">' +
      (theme ? '<p class="discovery-theme">' + esc(theme === '研究站收藏迁入 · 原视频与完整分集' ? '视频收藏' : theme) + '</p>' : '') + (length(items) ? '<p class="discovery-total">' + length(items) + '</p>' : '') +
      items.map(function (item) {
        var category = (item.category || '').replace(/^收藏回听 · .+$/, '收藏回听');
        var dateBasis = item.dateBasis === '当前播放版本首次上线日（原始节目日期待核实）' ? '视频上线' : item.dateBasis;
        var card = item.type === 'video' ? videoCard(item, date) : window.__104km_render.podcast(item, date);
        var label = dateLabel(item, date);
        return '<article class="discovery-item' + (item.type === 'video' ? ' discovery-video-item' : '') + '">' + (label || (category && !/编辑安排/.test(item.category || '') ? '<div class="discovery-category">' + esc(category) + '</div>' : '')) +
          card +
          (!label && (item.scheduleBasisDate || item.originalPublishedDate) ? '<div class="discovery-origin">' + esc(dateBasis && !/^用户指定/.test(dateBasis) ? dateBasis : '原始发布') + ' · ' + esc(item.scheduleBasisDate || item.originalPublishedDate) + '</div>' : '') +
          (item.url ? '<a class="btn-action discovery-external discovery-source-link" href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer">' + esc(isYouTube(item) ? '在 YouTube 观看 ↗' : (item.linkLabel || '查看节目来源 ↗')) + '</a>' : '') + (item.links || []).filter(function (link) { return !/^排期日期出处/.test(link.label); }).map(additionalLink).join('') + '</article>';
      }).join('') + '</section>';
  }
  function mountCourse(section, date) {
    var details = document.createElement('details');
    details.className = 'daily-course';
    details.innerHTML = '<summary>许子东 · 中国现代文学公开课</summary><div class="course-body"></div>';
    section.prepend(details);
    var body = details.querySelector('.course-body');
    var summary = details.querySelector('summary');
    if (!course) {
      course = fetch('data/series/xuzidong-modern-public-2016.json').then(function (response) {
        if (!response.ok) throw Error('Course unavailable');
        return response.json();
      });
    }
    course.then(function (series) {
      var lectures = series.schedule;
      var offset = (Date.parse(date) - Date.parse(dailyStart)) / 86400000;
      var index = offset < lectures.length ? offset : 0;
      var select = document.createElement('select');
      select.className = 'collection-playlist';
      select.setAttribute('aria-label', '选择许子东公开课分讲');
      lectures.forEach(function (item, i) {
        var topic = item.title.replace(/^许子东讲中国现代文学\d+\s*/, '');
        select.add(new Option('第 ' + (i + 1) + ' 讲 · ' + topic, String(i)));
      });
      select.selectedIndex = index;
      summary.textContent = '许子东 · 中国现代文学公开课　' + (offset < lectures.length ? '第 ' + (index + 1) + ' 讲' : '全 12 讲');
      var note = document.createElement('p');
      var video = document.createElement('div');
      video.className = 'comp-video-embed-wrap';
      var link = document.createElement('a');
      link.textContent = '在 B 站打开本讲 ↗';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      body.append(select, note, video, link);
      function showLecture() {
        var lecture = lectures[select.selectedIndex];
        note.textContent = lecture.duration + ' · ' + lecture.why.replace(/\s*本讲请点下方原站入口播放。$/, '');
        link.href = series.sourceUrl + '?p=' + lecture.seriesOrder;
        video.replaceChildren();
        if (!details.open) return;
        var frame = document.createElement('iframe');
        frame.title = lecture.title;
        frame.allowFullscreen = true;
        frame.src = 'https://player.bilibili.com/player.html?bvid=BV1Lx41117ds&page=' +
          lecture.seriesOrder + '&autoplay=0&danmaku=0';
        video.appendChild(frame);
      }
      details.addEventListener('toggle', showLecture);
      select.addEventListener('change', showLecture);
      showLecture();
    }).catch(function () {
      course = null;
      body.innerHTML = '<a href="https://www.bilibili.com/video/BV1Lx41117ds/" target="_blank" rel="noopener noreferrer">打开 B 站 12 讲合集 ↗</a>';
    });
  }
  function trackPlayback(audio, item) {
    if (!item || !item.id) return;
    var key = '104km-played-v1:' + item.id;
    var saved = 0;
    try { saved = Number(localStorage.getItem(key)) || 0; } catch (_) {}
    var label = document.createElement('span');
    label.className = 'playback-time';
    audio.after(label);
    var previous = 0;
    function update() {
      var ranges = audio.played;
      var played = 0;
      for (var i = 0; i < ranges.length; i++) played += ranges.end(i) - ranges.start(i);
      var total = Math.floor(saved + played);
      if (total === previous) return;
      previous = total;
      label.textContent = '本机已听 ' + Math.floor(total / 60) + ' 分 ' + total % 60 + ' 秒';
      try { localStorage.setItem(key, String(total)); } catch (_) {}
    }
    ['timeupdate', 'pause', 'ended'].forEach(function (event) { audio.addEventListener(event, update); });
    update();
  }
  window.renderDiscoveryEdition = function (day, date, supplement) {
    if (!supplement) {
    document.body.classList.add('discovery-edition');
    document.querySelector('.brand-name').textContent = '104KM';
    document.querySelector('.brand-tagline').textContent = 'On the Road';
    document.getElementById('header-week').textContent = day.theme;
    document.title = '104km radio · ' + date;
    }
    var app = document.getElementById('app');
    var primary = day.primary;
    var discovery = day.discoveryPrograms;
    if (date >= dailyStart) {
      function available(item) {
        return !isYouTube(item) || item.type === 'video';
      }
      primary = primary.filter(available);
      discovery = discovery.filter(available);
      if (!primary.length && discovery.length) {
        primary = discovery;
        discovery = [];
      }
      if (supplement && !primary.length) return;
      if (supplement && !app.querySelector('.discovery-columns')) {
        supplement = false;
        document.getElementById('header-week').textContent = day.theme;
      }
    }
    var section = document.createElement('div');
    section.className = 'discovery-content' + (supplement ? ' discovery-supplement' : '');
    var evening = discovery.filter(function(item) { return item.category === '晚间放映室'; });
    discovery = discovery.filter(function(item) { return item.category !== '晚间放映室'; });
    var hasPrograms = primary.length || discovery.length || evening.length;
    section.innerHTML = !hasPrograms ? '' :
      (supplement ? '<h2>' + esc(day.theme) + '</h2>' : '') + '<div class="discovery-columns"' + (!discovery.length ? ' style="grid-template-columns:minmax(0,1fr)"' : '') + '>' + column('主题节目', day.primaryTheme, primary, date) + (discovery.length ? column('发现更多', day.discoveryTheme, discovery, date) : '') + '</div>' +
      (evening.length ? '<h2>晚间放映室</h2><p>YouTube 使用原站链接 · 其他平台按授权播放</p>' + column('晚间放映室', '', evening, date) : '') +
      (supplement && date >= dailyStart ? '' : '<p><a class="btn-action discovery-external discovery-library-link" href="video-library.html">全部研究站视频收藏 ↗</a></p>' + (day.conversation && !/^(每条均注明排期依据|按需选择；原节目日期、后期播放版本与日期证据分别记录)/.test(day.conversation) ? '<p class="discovery-conversation">' + esc(day.conversation) + '</p>' : '') + '<a class="btn-action discovery-external discovery-home-link" href="./">返回电台首页</a>');
    if (date >= dailyStart && !supplement && !app.querySelector('.daily-course')) mountCourse(section, date);
    app.appendChild(section);
    section.querySelectorAll('.video-toggle').forEach(function (button) {
      var container = button.nextElementSibling;
      var frame = container.querySelector('iframe');
      button.addEventListener('click', function () {
        container.hidden = !container.hidden;
        button.setAttribute('aria-expanded', String(!container.hidden));
        button.textContent = container.hidden ? '▶ 观看视频' : '收起视频';
        if (container.hidden) frame.removeAttribute('src');
        else { document.querySelectorAll('audio,video').forEach(function(media) { media.pause(); }); section.querySelectorAll('.video-toggle[aria-expanded=true]').forEach(function(other) { if (other !== button) other.click(); }); frame.src = frame.dataset.src; }
      });
    });
    section.querySelectorAll('.collection-playlist').forEach(function(select) { select.addEventListener('change',function() { var article=select.closest('article'); article.querySelector('iframe').src=select.value; var link=article.querySelector('.discovery-external'); link.href=select.selectedOptions[0].dataset.url; }); });
    // Preserve the existing station selector and audio behavior.
    var panel = document.getElementById('radio-station-panel');
    if (panel) app.insertBefore(panel, app.firstChild);
    section.querySelectorAll('.podcast-embed').forEach(function (frame) {
      frame.title = '收听 ' + frame.closest('article').querySelector('.podcast-title').textContent;
    });
    section.querySelectorAll('.podcast-fallback').forEach(function(button) {
      var wrap = button.nextElementSibling;
      var article = button.closest('article');
      var audio = article.querySelector('audio');
      button.addEventListener('click', function() {
        var open = button.getAttribute('aria-expanded') === 'true';
        button.setAttribute('aria-expanded', String(!open));
        button.textContent = open ? '备用播放器（Apple）' : '关闭备用播放器';
        wrap.hidden = open;
        if (open) { wrap.replaceChildren(); return; }
        var radio = document.querySelector('#radio-directory-cnr[aria-pressed=true]');
        if (radio) radio.click();
        document.querySelectorAll('audio').forEach(function(other) { other.pause(); });
        var frame = document.createElement('iframe');
        frame.className = 'podcast-embed';
        frame.title = '备用 Apple 播客播放器';
        frame.allow = 'autoplay';
        frame.src = button.dataset.src;
        wrap.appendChild(frame);
      });
      document.addEventListener('play', function(event) {
        if (/^(AUDIO|VIDEO)$/.test(event.target.tagName) && button.getAttribute('aria-expanded') === 'true') button.click();
      }, true);
    });
    var mediaItems = primary.concat(discovery).filter(function (item) { return item.audio && !item.embedUrl; });
    section.querySelectorAll('audio').forEach(function (audio, index) {
      if (date >= dailyStart) trackPlayback(audio, mediaItems[index]);
      var article = audio.closest('article');
      audio.setAttribute('aria-label', '收听 ' + article.querySelector('.podcast-title, .video-title').textContent);
      var hint = article.querySelector('.comp-podcast-audio-hint');
      if (hint) {
        audio.addEventListener('error', function () {
          hint.textContent = article.querySelector('.podcast-fallback') ? '原音源连接失败，请试用备用播放器。' : '音频暂时无法加载，请重试或查看原节目。';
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

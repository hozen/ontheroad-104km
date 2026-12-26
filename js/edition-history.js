(function () {
  'use strict';
  var key = '104km-completed-editions-v1', completed = {}, current, month, manifest, version = 0, storageOK = true;
  try { completed = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (_) { storageOK = false; }
  if (typeof completed !== 'object' || Array.isArray(completed)) completed = {};
  function iso(y, m, d) { return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }
  function el(tag, text, cls) { var n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; }
  function panel(y, m) {
    var section = el('section', '', 'archive-month');
    section.setAttribute('aria-label', y + '年' + (m + 1) + '月');
    section.appendChild(el('h3', y + '年' + (m + 1) + '月'));
    var grid = el('div', '', 'calendar-grid');
    ['一','二','三','四','五','六','日'].forEach(function (s) { grid.appendChild(el('span', s, 'calendar-weekday')); });
    var offset = (new Date(y, m, 1).getDay() + 6) % 7;
    for (var i = 0; i < offset; i++) { var blank = el('span'); blank.setAttribute('aria-hidden', 'true'); grid.appendChild(blank); }
    var count = new Date(y, m + 1, 0).getDate();
    for (var d = 1; d <= count; d++) {
      var date = iso(y, m, d), entry = manifest.editions[date], node;
      if (entry) {
        node = el('a', d + (completed[date] ? ' ✓' : ' ·'), 'calendar-date has-edition' + (completed[date] ? ' is-complete' : ''));
        node.href = '?archive=' + encodeURIComponent(entry.archive) + '&date=' + date;
        node.setAttribute('aria-label', date + (completed[date] ? ' 已听完' : ' 有内容') + (entry.supplement ? '，含补充收听' : ''));
        if (date === current) node.setAttribute('aria-current', 'date');
      } else { node = el('span', String(d), 'calendar-date empty-date'); node.setAttribute('aria-label', date + ' 暂无内容'); }
      grid.appendChild(node);
    }
    section.appendChild(grid); return section;
  }
  function draw() {
    var host = document.getElementById('edition-history'); host.replaceChildren();
    host.appendChild(el('h2', '通勤日历'));
    host.appendChild(el('p', '· 有内容　✓ 已听完　无标记的日期暂无内容', 'history-note'));
    if (manifest.editions[current]) {
      var button = el('button', completed[current] ? '✓ 本期已听完 · 点击撤销' : '将本期标记为已听完', 'btn-action completion-toggle');
      button.type = 'button'; button.setAttribute('aria-pressed', String(!!completed[current]));
      button.addEventListener('click', function () {
        if (completed[current]) delete completed[current]; else completed[current] = true;
        try { localStorage.setItem(key, JSON.stringify(completed)); storageOK = true; } catch (_) { storageOK = false; }
        draw();
      }); host.appendChild(button);
    }
    host.appendChild(el('p', storageOK ? '完成标记仅保存在当前浏览器，可随时撤销。' : '浏览器无法保存标记；本次状态在刷新后可能丢失。', 'history-note'));
    var nav = el('div', '', 'calendar-navigation');
    var prev = el('button', '← 前两个月', 'btn-action'), next = el('button', '后两个月 →', 'btn-action');
    prev.type = next.type = 'button'; prev.disabled = month <= manifest.startMonth;
    var last = Object.keys(manifest.editions).sort().pop().slice(0, 7);
    var right = new Date(month + '-01T12:00:00'); right.setMonth(right.getMonth() + 1);
    next.disabled = iso(right.getFullYear(), right.getMonth(), 1).slice(0,7) >= last;
    function move(delta) { var dt = new Date(month + '-01T12:00:00'); dt.setMonth(dt.getMonth() + delta); month = iso(dt.getFullYear(),dt.getMonth(),1).slice(0,7); if (month < manifest.startMonth) month = manifest.startMonth; draw(); }
    prev.onclick = function () { move(-2); }; next.onclick = function () { move(2); };
    nav.append(prev,next); host.appendChild(nav);
    var pair = el('div','','calendar-pair'), left = new Date(month + '-01T12:00:00');
    pair.append(panel(left.getFullYear(),left.getMonth()),panel(right.getFullYear(),right.getMonth())); host.appendChild(pair);
  }
  var indexPromise;
  window.mountEditionHistory = function (date) {
    current = date; var run = ++version;
    var host = document.getElementById('edition-history');
    if (!host) { host = el('footer','','edition-history'); host.id = 'edition-history'; document.querySelector('.page-wrapper').appendChild(host); }
    if (!indexPromise) indexPromise = fetch('data/archive-index.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw Error(); return r.json(); });
    indexPromise.then(function (data) {
      if (run !== version) return;
      manifest = data;
      window.updateEditionNavigation(Object.keys(manifest.editions));
      var dt = new Date(date + 'T12:00:00'); dt.setMonth(dt.getMonth() - 1,1);
      month = iso(dt.getFullYear(),dt.getMonth(),1).slice(0,7); if (month < data.startMonth) month = data.startMonth;
      draw();
      if (data.editions[date] && data.editions[date].supplement) {
        return fetch('data/supplements/' + date + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw Error('supplement'); return r.json(); }).then(function (supplement) {
          if (run === version) window.renderDiscoveryEdition(supplement.days[date],date,true);
        }).catch(function () { if (run === version) host.prepend(el('p','补充节目暂未加载，请刷新重试。')); });
      }
    }).catch(function () { if (run === version) host.textContent = '日历暂未加载，请刷新重试。'; indexPromise = null; });
  };
})();

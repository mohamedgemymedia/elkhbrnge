/* ===== «الخبرنجي» — site behaviour (animations, search, nav) ===== */
(function () {
  'use strict';
  var AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ar(s) { return String(s).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- entrance animations ---------- */
  var items = $$('.reveal');
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
    /* anything already above the fold shows instantly */
    requestAnimationFrame(function () {
      items.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.9) { el.classList.add('in'); io.unobserve(el); }
      });
    });
  }

  /* ---------- sticky header shadow ---------- */
  var hdr = $('#hdr');
  if (hdr) {
    var onScroll = function () { hdr.classList.toggle('stuck', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- mobile drawer ---------- */
  var drawer = $('#drawer'), menuBtn = $('#menuBtn');
  if (drawer && menuBtn) {
    var open = function () { drawer.classList.add('open'); document.body.style.overflow = 'hidden'; };
    var close = function () { drawer.classList.remove('open'); document.body.style.overflow = ''; };
    menuBtn.addEventListener('click', open);
    $$('[data-close]', drawer).forEach(function (b) { b.addEventListener('click', close); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* ---------- reading progress ---------- */
  var bar = $('#progress');
  if (bar) {
    var tick = function () {
      var h = document.documentElement;
      var max = h.scrollHeight - h.clientHeight;
      bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
    };
    tick();
    window.addEventListener('scroll', tick, { passive: true });
    window.addEventListener('resize', tick);
  }

  /* ---------- relative times stay fresh ---------- */
  function rel(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(iso));
    if (!m) return '';
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    var d = Math.max(0, Date.now() - t), min = Math.floor(d / 60000);
    if (min < 1) return 'الآن';
    if (min < 60) return 'منذ ' + ar(min) + ' دقيقة';
    var h = Math.floor(min / 60);
    if (h < 24) return h === 1 ? 'منذ ساعة' : h === 2 ? 'منذ ساعتين' : 'منذ ' + ar(h) + ' ساعات';
    var dd = Math.floor(h / 24);
    if (dd === 1) return 'منذ يوم';
    if (dd === 2) return 'منذ يومين';
    if (dd < 30) return 'منذ ' + ar(dd) + ' أيام';
    return ar(+m[3]) + ' ' + MONTHS[+m[2] - 1] + ' ' + ar(+m[1]);
  }
  $$('[data-rel]').forEach(function (el) {
    var t = rel(el.getAttribute('data-rel'));
    if (t) el.textContent = t;
  });

  /* ---------- today's date ---------- */
  var today = $('#today');
  if (today) {
    var n = new Date();
    today.textContent = DAYS[n.getDay()] + ' ' + ar(n.getDate()) + ' ' + MONTHS[n.getMonth()] + ' ' + ar(n.getFullYear());
  }

  /* ---------- toast ---------- */
  var toastEl = $('#toast'), toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  /* ---------- copy link ---------- */
  var copyBtn = $('#copyLink');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var url = location.href;
      var done = function () { toast('تم نسخ لينك الخبر'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, fallback);
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { toast('انسخ اللينك من شريط المتصفح'); }
        document.body.removeChild(ta);
      }
    });
  }

  /* ---------- search ---------- */
  var out = $('#out');
  if (out) {
    var input = $('#q'), form = $('#searchForm'), all = null, loading = false;
    var norm = function (s) {
      return String(s || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '')
        .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();
    };
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };
    var hl = function (text, q) {
      var t = norm(text), i = t.indexOf(q);
      if (i < 0) return esc(text);
      return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
    };
    var load = function () {
      if (all || loading) return Promise.resolve(all);
      loading = true;
      return fetch('data/feed.json', { cache: 'no-cache' })
        .then(function (r) { return r.json(); })
        .then(function (d) { all = d.articles || []; loading = false; return all; })
        .catch(function () { all = []; loading = false; return all; });
    };
    var render = function (q) {
      load().then(function (list) {
        var nq = norm(q).trim();
        var hits = !nq ? list.slice(0, 12) : list.filter(function (a) { return norm(a.text + ' ' + a.title + ' ' + a.description).indexOf(nq) > -1; });
        if (!hits.length) {
          out.innerHTML = '<div class="empty"><b>مفيش نتايج عن «' + esc(q) + '»</b><span>جرّب كلمة أقصر أو شوف الأقسام من فوق.</span></div>';
          return;
        }
        out.innerHTML =
          '<div class="sec-head" style="margin-top:6px"><h2 class="sec-title">' + (nq ? ar(hits.length) + ' نتيجة' : 'أحدث الأخبار') + '</h2></div>' +
          hits.map(function (a, i) {
            return '<a class="result reveal in" href="articles/' + esc(a.slug) + '.html">' +
              (a.hero ? '<img src="' + esc(a.hero) + '" alt="' + esc(a.title) + '" loading="lazy" width="300" height="200">' : '') +
              '<div style="flex:1"><h3>' + (nq ? hl(a.title, nq) : esc(a.title)) + '</h3>' +
              '<p>' + (nq ? hl(a.description, nq) : esc(a.description)) + '</p>' +
              '<div class="meta"><span>' + esc(a.sectionName) + '</span><span class="sep"></span><time datetime="' + esc(a.date) + '" data-rel="' + esc(a.date) + '">' + rel(a.date) + '</time></div></div></a>';
          }).join('');
      });
    };
    var params = new URLSearchParams(location.search);
    var initial = params.get('q') || '';
    input.value = initial;
    render(initial);
    var timer;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var v = input.value;
      timer = setTimeout(function () {
        render(v);
        var u = new URL(location.href);
        if (v) u.searchParams.set('q', v); else u.searchParams.delete('q');
        history.replaceState(null, '', u);
      }, 220);
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(input.value); });
  }
})();

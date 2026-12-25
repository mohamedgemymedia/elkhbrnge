/* ===== «الخبرنجي» admin — editor + one-commit publish ===== */
import { buildAll, bodyHtml, slugify, esc, fmtDateTime } from '../assets/js/render.js';

const LS = 'mansheet.cfg.v2';
const $ = (s) => document.querySelector(s);
const el = (t, c, h) => { const n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; return n; };
const b64 = (str) => { const bytes = new TextEncoder().encode(str); let bin = ''; bytes.forEach((b) => { bin += String.fromCharCode(b); }); return btoa(bin); };
const nowLocal = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const localIso = (v) => { const d = new Date(v); const off = -d.getTimezoneOffset(); const s = off >= 0 ? '+' : '-'; const p = (n) => String(Math.floor(Math.abs(n))).padStart(2, '0'); return `${v}:00${s}${p(off / 60)}:${p(off % 60)}`; };

let cfg = null, site = null, articles = [], baseline = null, current = null, heroData = null, inlineState = [], busy = false, repoEmpty = false;

/* ---------- data ---------- */
const DEF_SITE = {
  name: 'الخبرنجي', tagline: 'حواديت الناس وأخبارهم', description: '', baseUrl: '', logoLetter: 'ع', author: 'إعداد الخبرنجي',
  subscribeUrl: '', sections: [{ slug: 'egypt', name: 'أخبار مصر' }],
};

async function loadData() {
  const bust = '?t=' + Date.now();
  try { const r = await fetch('../data/site.json' + bust, { cache: 'no-store' }); site = r.ok ? await r.json() : null; } catch (e) { site = null; }
  if (!site) site = { ...DEF_SITE };
  if (cfg && cfg.baseUrl && !cfg.local) site.baseUrl = cfg.baseUrl;
  try {
    const r = await fetch('../data/articles.json' + bust, { cache: 'no-store' });
    repoEmpty = !r.ok;
    articles = r.ok ? await r.json() : [];
  } catch (e) { repoEmpty = true; articles = []; }
  if (!Array.isArray(articles)) articles = [];
  articles.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  baseline = repoEmpty ? {} : snapshotFiles();
}

function snapshotFiles(list) {
  const map = {};
  try { buildAll(site, list || articles).forEach((f) => { map[f.path] = f.content; }); } catch (e) { console.warn(e); }
  return map;
}

function imagePaths(a) {
  const out = [];
  if (a.hero && a.hero.src && String(a.hero.src).indexOf(`img/${a.slug}-`) === 0) { out.push(a.hero.src); out.push(String(a.hero.src).replace(/\.jpe?g$/i, '-w700.jpg')); }
  (a.inline || []).forEach((i) => { if (i.src && String(i.src).indexOf(`img/${a.slug}-`) === 0) out.push(i.src); });
  return out;
}

/* ---------- config ---------- */
function showSetup(msg) {
  $('#setup').classList.remove('hidden');
  $('#app').classList.add('hidden');
  $('#bar').classList.add('hidden');
  if (msg) $('#cfgStatus').textContent = msg;
}

function applyCfg() {
  $('#repo').value = (cfg && cfg.repo) || 'mansheet/mansheet.github.io';
  $('#branch').value = (cfg && cfg.branch) || 'main';
  $('#token').value = (cfg && cfg.token) || '';
  $('#baseUrl').value = (cfg && cfg.baseUrl) || 'https://mansheet.github.io/';
  $('#siteName').value = (cfg && cfg.siteName) || 'الخبرنجي';
}

$('#cfgBtn').addEventListener('click', () => { applyCfg(); showSetup(); });

$('#saveCfg').addEventListener('click', async () => {
  const repo = $('#repo').value.trim();
  const branch = $('#branch').value.trim() || 'main';
  const token = $('#token').value.trim();
  const baseUrl = $('#baseUrl').value.trim();
  const siteName = $('#siteName').value.trim() || 'الخبرنجي';
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return ($('#cfgStatus').textContent = 'اكتب الريبو بالشكل owner/repo');
  if (!token) return ($('#cfgStatus').textContent = 'مفيش توكن — من غيره مفيش نشر. اعمل Fine-grained token على الريبو ده بصلاحية Contents: Read and write والصقه فوق.');
  $('#cfgStatus').textContent = 'بختبر الاتصال…';
  try {
    const r = await fetch(`${(cfg && cfg.apiBase) || 'https://api.github.com'}/repos/${repo}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error((await r.json()).message || r.status);
    const j = await r.json();
    cfg = { repo, branch, token, baseUrl: baseUrl.replace(/\/?$/, '/'), siteName, local: false };
    localStorage.setItem(LS, JSON.stringify(cfg));
    $('#cfgStatus').textContent = `تمام ✓ متصل بـ ${j.full_name} (${j.private ? 'خاص' : 'عام'})`;
    setTimeout(() => start(), 500);
  } catch (e) {
    $('#cfgStatus').textContent = 'فشل الاتصال: ' + e.message + ' — راجع اسم الريبو، والفرع، وصلاحية Contents: Read and write.';
  }
});

$('#localMode').addEventListener('click', () => {
  cfg = { repo: 'local/dev', branch: 'main', token: '', baseUrl: 'http://127.0.0.1:8811/', siteName: 'الخبرنجي', local: true };
  localStorage.setItem(LS, JSON.stringify(cfg));
  start();
});

async function start() {
  $('#setup').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#bar').classList.remove('hidden');
  $('#repoLabel').textContent = cfg.local ? 'وضع محلي (اختبار بدون توكن)' : cfg.repo + ' · ' + cfg.branch;
  if (repoEmpty && !cfg.local) {
    setState('الريبو فاضي', 'red');
    $('#pubStatus').textContent = 'الريبو لسه مفيهوش أي ملف، يعني فرع ' + cfg.branch + ' مش موجود أصلًا.\n' +
      'أول رفع (seed) لازم يكون من نسخة الموقع الكاملة (HTML + assets + صور + README) — بعد كده كل النشر بيتم من هنا عادي.\n' +
      'استخدم «نشر الموقع كامل» لو الملفات الأساسية متاحة، أو نفّذ سكربت الـseed بالتوكن.';
  }
  await loadData();
  fillSections();
  fillLogSections();
  renderList();
  resetEditor();
}

/* ---------- list ---------- */
function sectionLabel(slug) {
  const s = (site.sections || []).find((x) => x.slug === slug);
  return s ? s.name : slug;
}

function renderList() {
  const box = $('#list');
  box.innerHTML = '';
  $('#count').textContent = articles.length + ' خبر';
  if (!articles.length) { box.appendChild(el('div', 'card empty', 'مفيش أخبار لسه. اضغط «+ خبر جديد» وابدأ.')); return; }
  articles.forEach((a) => {
    const row = el('div', 'item');
    row.innerHTML = `<img src="../${esc((a.hero || {}).src || '')}" alt="" loading="lazy">
      <div class="t"><h4>${esc(a.title)}</h4>
      <div class="m"><span class="pill">${esc(sectionLabel(a.section))}</span>
      ${a.breaking ? '<span class="pill red">جديد</span>' : ''}${a.featured ? '<span class="pill">مميز</span>' : ''}
      ${a.published === false ? '<span class="pill gray">مسودة</span>' : ''}
      <span>${esc(fmtDateTime(a.date))}</span><span>· ${(a.inline || []).length} صورة داخل النص</span></div></div>
      <div class="acts"><button class="btn ghost sm" data-edit>تعديل</button><button class="btn danger sm" data-del>حذف</button></div>`;
    row.querySelector('[data-edit]').addEventListener('click', () => openArticle(a));
    row.querySelector('[data-del]').addEventListener('click', () => removeArticle(a));
    box.appendChild(row);
  });
  renderLog();
}

/* ---------- السجل ---------- */
function renderLog() {
  const rows = $('#logRows');
  if (!rows) return;
  const q = ($('#logSearch') ? $('#logSearch').value : '').trim().toLowerCase();
  const sec = $('#logSection') ? $('#logSection').value : '';
  const list = articles
    .filter((a) => (!sec || a.section === sec) && (!q || String(a.title || '').toLowerCase().includes(q)))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const base = ((cfg && cfg.baseUrl) || (site && site.baseUrl) || '').replace(/\/?$/, '/');
  $('#logCount').textContent = list.length + ' خبر';
  rows.innerHTML = list.map((a) => {
    const pub = a.published !== false;
    const live = pub && base ? `${base}articles/${a.slug}.html` : '';
    const prev = live
      ? `<a class="btn ghost sm" href="${esc(live)}" target="_blank" rel="noopener">معاينة</a>`
      : `<button class="btn ghost sm" disabled title="الخبر لسه مسودة — مفيش صفحة منشورة">معاينة</button>`;
    return `<tr data-id="${esc(a.id)}">
      <td class="when" data-l="التاريخ">${esc(fmtDateTime(a.date))}</td>
      <td class="ttl" data-l="العنوان">${esc(a.title)}</td>
      <td data-l="القسم"><span class="pill">${esc(sectionLabel(a.section))}</span></td>
      <td data-l="الحالة">${pub ? '<span class="pill green">منشور</span>' : '<span class="pill gray">مسودة</span>'}</td>
      <td class="when" data-l="آخر تحديث">${esc(fmtDateTime(a.updated || a.date))}</td>
      <td class="acts" data-l="إجراءات">
        <div class="rowacts">${prev}<button class="btn ghost sm" data-edit>تعديل</button><button class="btn danger sm" data-del>حذف</button></div>
      </td>
    </tr>`;
  }).join('');
  rows.querySelectorAll('tr[data-id]').forEach((tr) => {
    const a = articles.find((x) => x.id === tr.dataset.id);
    if (!a) return;
    tr.querySelector('[data-edit]').addEventListener('click', () => { showTab('editor'); openArticle(a); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    tr.querySelector('[data-del]').addEventListener('click', () => removeArticle(a));
  });
  $('#logEmpty').classList.toggle('hidden', list.length > 0);
  const table = $('.logtable');
  if (table) table.classList.toggle('hidden', list.length === 0);
}

function fillLogSections() {
  const sel = $('#logSection');
  if (!sel || sel.dataset.done) return;
  (site.sections || []).forEach((s) => sel.appendChild(new Option(s.name, s.slug)));
  sel.dataset.done = '1';
}

function showTab(name) {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  $('#editorView').classList.toggle('hidden', name !== 'editor');
  $('#logView').classList.toggle('hidden', name !== 'log');
  if (name === 'log') { fillLogSections(); renderLog(); }
}

document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
['#logSection', '#logSearch'].forEach((sel) => { const n = $(sel); if (n) n.addEventListener('input', renderLog); if (n) n.addEventListener('change', renderLog); });

/* ---------- editor ---------- */
function fillSections() {
  const sel = $('#fSection');
  sel.innerHTML = '';
  (site.sections || []).forEach((s) => sel.appendChild(new Option(s.name, s.slug)));
}

function resetEditor() {
  current = null; heroData = null; inlineState = [];
  $('#edTitle').textContent = 'خبر جديد';
  $('#edHint').textContent = 'املأ البيانات وبعدها اضغط نشر.';
  $('#fTitle').value = ''; $('#fDesc').value = ''; $('#fBody').value = '';
  $('#fAuthor').value = site.author || 'إعداد الخبرنجي';
  $('#fDate').value = nowLocal();
  $('#fSlug').value = ''; delete $('#fSlug').dataset.touched; $('#slugPreview').textContent = '';
  $('#fHeroCap').value = ''; $('#fHero').value = '';
  $('#heroPrev').outerHTML = '<div id="heroPrev" class="ph">مفيش صورة</div>';
  $('#fBreaking').checked = false; $('#fFeatured').checked = false; $('#fPublished').checked = true;
  $('#fTags').value = '';
  $('#deleteBtn').classList.add('hidden');
  $('#pubStatus').textContent = '';
  renderInline(); updateCounts();
  $('#previewCard').classList.add('hidden');
  $('#editorCard').classList.remove('hidden');
}

function openArticle(a) {
  current = a;
  $('#edTitle').textContent = 'تعديل خبر';
  $('#edHint').textContent = 'التعديلات مش بتظهر على الموقع غير بعد النشر.';
  $('#fTitle').value = a.title || '';
  $('#fDesc').value = a.description || '';
  $('#fBody').value = a.body || '';
  $('#fAuthor').value = a.author || site.author || '';
  $('#fDate').value = String(a.date || '').slice(0, 16);
  $('#fSlug').value = a.slug || ''; $('#fSlug').dataset.touched = '1';
  $('#fSection').value = a.section || (site.sections[0] || {}).slug;
  $('#fHeroCap').value = (a.hero || {}).caption || '';
  $('#fBreaking').checked = !!a.breaking;
  $('#fFeatured').checked = !!a.featured;
  $('#fPublished').checked = a.published !== false;
  $('#fTags').value = (a.tags || []).join(', ');
  $('#deleteBtn').classList.remove('hidden');
  $('#pubStatus').textContent = '';
  heroData = null;
  setHeroPreview((a.hero || {}).src);
  inlineState = (a.inline || []).map((i) => ({ src: i.src, caption: i.caption || '', after: Number(i.after) || 0, dataUrl: null }));
  renderInline(); updateCounts();
  updateSlugPreview();
  $('#previewCard').classList.add('hidden');
  $('#editorCard').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setHeroPreview(src) {
  const box = $('#heroPrev');
  if (src) { box.outerHTML = `<img id="heroPrev" src="${esc(src.startsWith('data:') ? src : '../' + src)}" alt="">`; }
  else { box.outerHTML = '<div id="heroPrev" class="ph">مفيش صورة</div>'; }
}

$('#fHero').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  heroData = await fileToJpeg(f, 1400, 700);
  setHeroPreview(heroData.full);
});

async function fileToJpeg(file, maxW, smallW) {
  const bmp = await createImageBitmap(file);
  const draw = (w) => {
    const h = Math.round(bmp.height * (w / bmp.width));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    return c.toDataURL('image/jpeg', w > 900 ? 0.82 : 0.76);
  };
  const full = draw(Math.min(maxW, bmp.width));
  const small = smallW ? draw(Math.min(smallW, bmp.width)) : null;
  return { full, small };
}

function renderInline() {
  const box = $('#inlineList');
  box.innerHTML = '';
  inlineState.forEach((im, idx) => {
    const wrap = el('div', 'inline-item');
    const maxP = countParagraphs();
    wrap.innerHTML = `<div class="head"><span class="pill">صورة ${idx + 1}</span>
      <span class="spacer"></span><button class="btn danger sm" data-rm>حذف الصورة</button></div>
      <div class="imgbox">
        ${im.dataUrl || im.src ? `<img src="${esc(im.dataUrl || '../' + im.src)}" alt="">` : '<div class="ph">مفيش صورة</div>'}
        <div style="flex:1">
          <input type="file" data-file accept="image/*">
          <input type="text" data-cap placeholder="تعليق الصورة (بيظهر تحت الصورة)" value="${esc(im.caption)}" style="margin-top:8px">
          <div style="display:flex;gap:8px;align-items:center;margin-top:8px">
            <span style="font-size:12px;font-weight:700;color:#3b4557">مكانها بعد الفقرة رقم</span>
            <input type="number" data-after min="0" max="${maxP}" value="${im.after}" style="width:80px;text-align:center">
            <span class="hint" style="margin:0">من ${maxP} فقرة (٠ = قبل النص)</span>
          </div>
        </div>
      </div>`;
    wrap.querySelector('[data-file]').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      im.dataUrl = (await fileToJpeg(f, 1400, null)).full;
      renderInline();
    });
    wrap.querySelector('[data-cap]').addEventListener('input', (e) => { im.caption = e.target.value; });
    wrap.querySelector('[data-after]').addEventListener('input', (e) => { im.after = Math.max(0, +e.target.value || 0); });
    wrap.querySelector('[data-rm]').addEventListener('click', () => { inlineState.splice(idx, 1); renderInline(); updateCounts(); });
    box.appendChild(wrap);
  });
}

$('#addImg').addEventListener('click', () => {
  inlineState.push({ src: '', caption: '', after: Math.min(1, countParagraphs()), dataUrl: null });
  renderInline(); updateCounts();
});

function countParagraphs() {
  return String($('#fBody').value || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
    .filter((t) => !/^##\s+/.test(t) && !/^>\s+/.test(t)).length;
}

function updateCounts() {
  $('#pCount').textContent = countParagraphs();
  $('#imgCount').textContent = inlineState.length;
}

$('#fBody').addEventListener('input', updateCounts);
$('#fTitle').addEventListener('input', () => { if (!current || !$('#fSlug').dataset.touched) $('#fSlug').value = slugify($('#fTitle').value); updateSlugPreview(); });
$('#fSlug').addEventListener('input', (e) => { e.target.dataset.touched = '1'; updateSlugPreview(); });
$('#fSlug').addEventListener('blur', (e) => { e.target.value = slugify(e.target.value); updateSlugPreview(); });

function updateSlugPreview() {
  const s = slugify($('#fSlug').value || $('#fTitle').value || 'news');
  $('#slugPreview').textContent = (cfg && cfg.baseUrl ? cfg.baseUrl : '/') + 'articles/' + s + '.html';
}

/* ---------- read form ---------- */
function readForm() {
  const title = $('#fTitle').value.trim();
  const slug = slugify($('#fSlug').value || title);
  const a = {
    id: current ? current.id : 'a' + Date.now().toString(36),
    slug, title,
    description: $('#fDesc').value.trim(),
    lead: $('#fDesc').value.trim(),
    section: $('#fSection').value,
    date: $('#fDate').value ? localIso($('#fDate').value) : localIso(nowLocal()),
    updated: new Date().toISOString(),
    author: $('#fAuthor').value.trim() || site.author || 'إعداد الخبرنجي',
    hero: { src: (current && current.hero && current.hero.src) || '', caption: $('#fHeroCap').value.trim() },
    body: $('#fBody').value.replace(/\r/g, '').trim(),
    inline: inlineState.map((i) => ({ src: i.src || '', caption: i.caption || '', after: Number(i.after) || 0 })),
    breaking: $('#fBreaking').checked,
    featured: $('#fFeatured').checked,
    published: $('#fPublished').checked,
    views: (current && current.views) || 0,
    tags: $('#fTags').value.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean),
  };
  return a;
}

/* ---------- static assets (for a full publish / restore) ---------- */
const STATIC_FILES = [
  'assets/css/site.css', 'assets/js/site.js', 'assets/js/render.js',
  'assets/fonts/fonts.css', 'assets/fonts/cairo-arabic.woff2', 'assets/fonts/cairo-latin.woff2', 'assets/fonts/cairo-latin-ext.woff2',
  'favicon.svg', 'img/logo-512.png', 'img/logo-180.png', 'README.md', '.nojekyll',
];
const bufB64 = (buf) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };

async function collectStatic(list) {
  const paths = STATIC_FILES.slice();
  (list || []).forEach((a) => {
    const src = (a.hero || {}).src;
    if (src && !/^https?:/.test(src)) { paths.push(src, String(src).replace(/\.jpe?g$/i, '-w700.jpg')); }
    (a.inline || []).forEach((i) => { if (i.src && !/^https?:/.test(i.src)) paths.push(i.src); });
  });
  const seen = new Set(); const out = [];
  for (const p of paths) {
    if (seen.has(p)) continue; seen.add(p);
    try {
      const r = await fetch('../' + p, { cache: 'no-store' });
      if (!r.ok) continue;
      out.push({ path: p, base64: bufB64(await r.arrayBuffer()) });
    } catch (e) { /* missing on this server: skip */ }
  }
  return out;
}

/* ---------- دمج مع اللايف ----------
   النشر من اللوحة بيدمج مع data/articles.json اللي على اللايف بدل ما يستبدله:
   أي خبر موجود على اللايف ومش في قايمة اللوحة بيفضل زي ما هو، والخبر اللي
   بيتكتب دلوقتي بس هو اللي بيتغلب على نسخة اللايف. */


/* ---------- publish ---------- */
function setState(txt, cls) {
  const p = $('#statePill'); p.textContent = txt; p.className = 'pill ' + (cls || 'gray');
}
function log(msg) { const s = $('#pubStatus'); s.textContent += (s.textContent ? '\n' : '') + msg; }

function ghHeaders() {
  return { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
}

/* أحدث نسخة من الريبو. لو القراءة فشلت بنوقف النشر — مفيش fallback على نسخة مخبّأة. */
async function readLatestGitHub() {
  const api = `${cfg.apiBase || 'https://api.github.com'}/repos/${cfg.repo}`;
  const h = ghHeaders();
  const refRes = await fetch(`${api}/git/ref/heads/${cfg.branch}`, { headers: h, cache: 'no-store' });
  if (refRes.status === 404) return { list: [], rev: null, tree: null };
  if (!refRes.ok) throw new Error(`مقدرتش أقرأ آخر نسخة من الريبو (${refRes.status}) — النشر اتوقف.`);
  const rev = (await refRes.json()).object.sha;
  const cRes = await fetch(`${api}/git/commits/${rev}`, { headers: h, cache: 'no-store' });
  if (!cRes.ok) throw new Error(`مقدرتش أقرأ الكوميت الأخير (${cRes.status}) — النشر اتوقف.`);
  const tree = (await cRes.json()).tree.sha;
  const fRes = await fetch(`${api}/contents/data/articles.json?ref=${encodeURIComponent(rev)}`, { headers: h, cache: 'no-store' });
  if (fRes.status === 404) return { list: [], rev, tree };
  if (!fRes.ok) throw new Error(`مقدرتش أقرأ data/articles.json من آخر نسخة (${fRes.status}) — النشر اتوقف.`);
  const j = await fRes.json();
  const raw = String(j.content || '').replace(/\s/g, '');
  const list = raw ? JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)))) : [];
  if (!Array.isArray(list)) throw new Error('data/articles.json في الريبو مش قائمة — النشر اتوقف.');
  return { list, rev, tree };
}

async function readLatestLocal() {
  const r = await fetch('../data/articles.json?t=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error('مقدرتش أقرأ أحدث نسخة من الموقع المحلي — النشر اتوقف.');
  const list = await r.json();
  if (!Array.isArray(list)) throw new Error('data/articles.json مش قائمة — النشر اتوقف.');
  return { list, rev: null, tree: null };
}

/* العملية الصريحة بس اللي بتتطبق على أحدث نسخة: إضافة/تعديل خبر واحد أو حذف خبر واحد. */
function applyOp(base, op) {
  const list = (base || []).slice();
  const deletedPaths = [];
  if (!op || op.type === 'noop') return { list, deletedPaths };
  if (op.type === 'delete') {
    const i = list.findIndex((x) => x && x.slug === op.slug);
    if (i > -1) {
      const gone = list.splice(i, 1)[0];
      deletedPaths.push(`articles/${gone.slug}.html`, ...imagePaths(gone));
    }
    return { list, deletedPaths };
  }
  if (op.type === 'upsert') {
    const a = op.article;
    if (op.oldSlug && op.oldSlug !== a.slug) {
      const j = list.findIndex((x) => x && x.slug === op.oldSlug);
      if (j > -1) { const gone = list.splice(j, 1)[0]; deletedPaths.push(`articles/${gone.slug}.html`, ...imagePaths(gone)); }
    }
    const i = list.findIndex((x) => x && (x.slug === a.slug || (a.id && x.id === a.id)));
    if (i > -1) list[i] = a; else list.unshift(a);
    list.sort((x, y) => String(y.date).localeCompare(String(x.date)));
    return { list, deletedPaths };
  }
  return { list, deletedPaths };
}

async function publishOp(op, { message = 'نشر من لوحة التحكم', images = [], full = false } = {}) {
  if (busy) return;
  busy = true;
  $('#publishBtn').disabled = true; $('#publishAll').disabled = true;
  setState('بنشر…', 'gray');
  $('#pubStatus').textContent = '';
  try {
    let attempt = 0, done = false;
    while (!done) {
      attempt++;
      const latest = cfg.local ? await readLatestLocal() : await readLatestGitHub();
      const applied = applyOp(latest.list, op);
      const next = applied.list;
      const after = snapshotFiles(next);
      after['data/articles.json'] = JSON.stringify(next, null, 1);
      after['data/site.json'] = JSON.stringify(site, null, 1);
      const baseSnap = snapshotFiles(latest.list);
      baseSnap['data/articles.json'] = JSON.stringify(latest.list, null, 1);
      baseSnap['data/site.json'] = JSON.stringify(site, null, 1);
      const payload = Object.keys(after)
        .filter((k) => full || baseSnap[k] !== after[k])
        .map((k) => ({ path: k, content: after[k] }));
      images.forEach((im) => payload.push({ path: im.path, base64: im.base64 }));
      applied.deletedPaths.forEach((p) => payload.push({ path: p, delete: true }));
      log(`نسخة الريبو: ${latest.list.length} خبر · بعد العملية: ${next.length} · ملفات هتتنشر: ${payload.length} (منهم ${images.length} صورة)`);
      if (full) {
        setState('بجهّز الملفات…', 'gray');
        const statics = await collectStatic(next);
        const have = new Set(payload.map((p) => p.path));
        statics.forEach((st) => { if (!have.has(st.path)) payload.push(st); });
        log(`ملفات أساسية اتقرأت: ${statics.length}`);
      }
      if (!payload.length) { log('مفيش تغييرات.'); setState('مفيش تغييرات', 'gray'); done = true; break; }
      try {
        if (cfg.local) await writeLocal(payload);
        else await writeGitHub(payload, message, latest);
        articles = next;
        renderList();
        baseline = after;
        setState('تم النشر ✓', 'green');
        log('تم النشر. اللينك: ' + (cfg.baseUrl || '') + 'index.html');
        const slug = op && op.article ? op.article.slug : (op && op.slug);
        if (slug) log('صفحة الخبر: ' + (cfg.baseUrl || '') + 'articles/' + slug + '.html');
        done = true;
      } catch (e) {
        if (e && e.retry && attempt < 3) {
          log(`الريبو اتغير أثناء النشر (محاولة ${attempt}) — بعيد المحاولة من أحدث نسخة…`);
          continue;
        }
        throw e;
      }
    }
  } catch (e) {
    console.error(e);
    setState('فشل النشر', 'red');
    log('خطأ: ' + (e.message || e));
  } finally {
    busy = false;
    $('#publishBtn').disabled = false; $('#publishAll').disabled = false;
  }
}

async function writeLocal(payload) {
  const r = await fetch('/__publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ files: payload }) });
  if (!r.ok) throw new Error('السيرفر المحلي رفض النشر: ' + r.status);
  const j = await r.json();
  log(`اتكتب ${j.written} ملف محليًا.`);
}

async function writeGitHub(payload, message, latest) {
  const api = `${cfg.apiBase || 'https://api.github.com'}/repos/${cfg.repo}`;
  const h = ghHeaders();
  const fail = (r, what) => r.json().catch(() => ({})).then((e) => {
    const m = e && e.message ? e.message : String(r.status);
    if (r.status === 401) throw new Error('التوكن غير صالح أو منتهي (401). اعمل توكن جديد والصقه في الإعدادات.');
    if (r.status === 403) throw new Error('التوكن مش عنده صلاحية الكتابة على الريبو (403) — لازم Contents: Read and write.');
    if (r.status === 404) throw new Error(`${what}: مش موجود (404). اتأكد من اسم الريبو والفرع وصلاحيات التوكن. (${m})`);
    throw new Error(`${what}: ${m} (${r.status})`);
  });
  const ok = (r, what) => (r.ok ? r.json() : fail(r, what));

  const repoRes = await fetch(api, { headers: h });
  if (!repoRes.ok) return fail(repoRes, 'الريبو');

  const parent = latest.rev;
  const baseTree = latest.tree;

  const tree = [];
  let n = 0;
  for (const f of payload) {
    n++;
    if (n % 10 === 0) log(`(${n}/${payload.length}) …`);
    if (f.delete) { tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); continue; }
    const blob = await ok(await fetch(`${api}/git/blobs`, { method: 'POST', headers: h, body: JSON.stringify({ content: f.base64 || b64(f.content), encoding: 'base64' }) }), 'رفع ' + f.path);
    tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  log(`(${n}/${payload.length}) تم رفع الملفات`);

  const treeBody = baseTree ? { base_tree: baseTree, tree } : { tree };
  const newTree = await ok(await fetch(`${api}/git/trees`, { method: 'POST', headers: h, body: JSON.stringify(treeBody) }), 'بناء الشجرة');
  const commitBody = parent ? { message, tree: newTree.sha, parents: [parent] } : { message, tree: newTree.sha };
  const commit = await ok(await fetch(`${api}/git/commits`, { method: 'POST', headers: h, body: JSON.stringify(commitBody) }), 'عمل كوميت');

  if (parent) {
    const r = await fetch(`${api}/git/refs/heads/${cfg.branch}`, { method: 'PATCH', headers: h, body: JSON.stringify({ sha: commit.sha, force: false }) });
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      const msg = String((body && body.message) || r.status);
      if (r.status === 422 || /fast forward|does not match/i.test(msg)) {
        const err = new Error('الفرع اتغيّر أثناء النشر');
        err.retry = true;
        throw err;
      }
      return fail(r, 'تحديث الفرع');
    }
  } else {
    await ok(await fetch(`${api}/git/refs`, { method: 'POST', headers: h, body: JSON.stringify({ ref: `refs/heads/${cfg.branch}`, sha: commit.sha }) }), 'إنشاء الفرع');
    log(`اتعمل فرع ${cfg.branch} بأول كوميت.`);
    repoEmpty = false;
  }
  log('كوميت: ' + commit.sha.slice(0, 7));
}

/* ---------- actions ---------- */
$('#newBtn').addEventListener('click', resetEditor);
$('#resetBtn').addEventListener('click', resetEditor);
$('#closePreview').addEventListener('click', () => $('#previewCard').classList.add('hidden'));

$('#previewBtn').addEventListener('click', () => {
  const a = readForm();
  const box = $('#previewBody');
  box.innerHTML = `<h1>${esc(a.title || 'بدون عنوان')}</h1>
    <div class="lead">${esc(a.description || '')}</div>
    <div style="font-size:11.5px;color:#98a2b3;margin-bottom:10px">${esc(sectionLabel(a.section))} · ${esc(fmtDateTime(a.date))} · ${esc(a.author)}</div>
    ${a.hero.src || heroData ? `<figure><img src="${esc((heroData && heroData.full) || '../' + a.hero.src)}" alt="">${a.hero.caption ? `<figcaption>${esc(a.hero.caption)}</figcaption>` : ''}</figure>` : ''}
    ${bodyHtml({ ...a, body: a.body, inline: inlineState.map((i) => ({ src: i.dataUrl || (i.src ? '../' + i.src : ''), caption: i.caption, after: i.after })) }, '')}`;
  $('#previewCard').classList.remove('hidden');
  $('#previewCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

$('#publishBtn').addEventListener('click', () => {
  const a = readForm();
  if (!a.title) return alert('العنوان مطلوب');
  if (!a.body) return alert('نص الخبر مطلوب');
  const images = [];
  if (heroData) {
    a.hero.src = `img/${a.slug}-hero.jpg`;
    images.push({ path: a.hero.src, base64: heroData.full.split(',')[1] });
    images.push({ path: `img/${a.slug}-hero-w700.jpg`, base64: heroData.small.split(',')[1] });
  }
  inlineState.forEach((im, i) => {
    if (im.dataUrl) {
      const p = `img/${a.slug}-${i + 1}.jpg`;
      a.inline[i].src = p;
      images.push({ path: p, base64: im.dataUrl.split(',')[1] });
    }
  });
  if (a.inline.some((i) => !i.src)) return alert('في صورة داخل النص من غير صورة مرفوعة');
  if (!a.hero.src) return alert('الصورة الرئيسية مطلوبة');
  const idx = articles.findIndex((x) => x.id === a.id);
  const next = articles.slice();
  if (idx > -1) next[idx] = a; else next.unshift(a);
  next.sort((x, y) => String(y.date).localeCompare(String(x.date)));
  const oldSlug = current && current.slug && current.slug !== a.slug ? current.slug : null;
  articles = next;
  renderList();
  publishOp({ type: 'upsert', article: a, oldSlug }, { message: `نشر: ${a.title}`, images }).then(() => {
    current = a; heroData = null; inlineState = a.inline.map((i) => ({ ...i, dataUrl: null }));
    setHeroPreview(a.hero.src); renderInline(); updateCounts();
    $('#edTitle').textContent = 'تعديل خبر';
    $('#deleteBtn').classList.remove('hidden');
  });
});

$('#publishAll').addEventListener('click', () => {
  if (!confirm('نشر الموقع كامل: كل الصفحات + الملفات الأساسية (CSS/JS/خطوط/لوجو) + البيانات. مناسبة لأول رفع أو لو حاجة اتشالت من الريبو. نكمل؟')) return;
  publishOp({ type: 'noop' }, { message: 'نشر الموقع كامل', full: true });
});

async function removeArticle(a) {
  if (!confirm(`حذف «${a.title}»؟ الصفحة هتتشال من الموقع والسايتماب.`)) return;
  const next = articles.filter((x) => x.id !== a.id);
  articles = next;
  renderList(); resetEditor();
  await publishOp({ type: 'delete', slug: a.slug }, { message: `حذف: ${a.title}` });
}

/* ---------- boot ---------- */
(function boot() {
  try { cfg = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { cfg = null; }
  if (cfg && (cfg.local || (cfg.repo && cfg.token))) { start(); }
  else { applyCfg(); showSetup(); }
})();

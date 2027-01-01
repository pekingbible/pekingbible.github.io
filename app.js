'use strict';
/* 北京官話譯本 逐節朗讀 — 主程式 */
const APP_VER = 'v1.004';  // 版本編號：v1.XXX，遇到 13 跳過
const FHL = 'https://bible.fhl.net/json/qb.php';   // 信望愛聖經 API（北京官話譯本 version=pmb，開放下載）
const VERSION = 'pmb';
const TOTAL_CHAPTERS = BOOKS.reduce((s, b) => s + b[2], 0);
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = () => $('#view');
const store = {
  get(k, d) { try { const v = localStorage.getItem('pk:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('pk:' + k, JSON.stringify(v)); } catch (e) { } }
};
const settings = Object.assign({ fs: 20, theme: 'auto', ttsVoice: '', rate: 1, cont: false, chain: true, names: true }, store.get('settings', {}));
function saveSettings() { store.set('settings', settings); applySettings(); }
function applySettings() {
  document.documentElement.style.setProperty('--fs', settings.fs + 'px');
  if (settings.theme === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', settings.theme);
  document.body.classList.toggle('no-name', !settings.names);
}
applySettings();
function toast(msg, ms = 3000) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms); }
const refLabel = (b, c, v) => `${BOOKS[b][1]} ${c}${v ? ':' + v : ''}`;

const ICON = {
  play: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z" fill="currentColor"/></svg>',
  play20: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>',
  pause20: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z" fill="currentColor"/></svg>',
  speaker: '<svg class="ti" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  gauge: '<svg class="ti" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 4a9 9 0 0 0-9 9c0 1.9.6 3.7 1.6 5.2h14.8A9 9 0 0 0 12 4zm0 2a7 7 0 0 1 6.3 10.2H5.7A7 7 0 0 1 12 6z" fill="currentColor"/><path d="M12.9 14.2a1.4 1.4 0 1 1-1.8-2.1l5-3.6z" fill="currentColor"/></svg>',
  textsize: '<svg class="ti" viewBox="0 0 24 24" width="20" height="18" aria-hidden="true"><path d="M2 20l4.2-11h1.6L12 20h-1.9l-1-2.8H4.9L3.9 20zm3.5-4.4h3l-1.5-4.2z" fill="currentColor"/><path d="M12.5 20 17.6 5h1.8L24.5 20h-2.1l-1.3-3.8h-5.4L14.5 20zm4.3-5.6h4l-2-6z" fill="currentColor"/></svg>'
};

/* ---------- 本機資料庫（下載過的章存在這裡，離線也能讀、也能搜尋） ---------- */
let dbP = null;
function db() {
  if (!dbP) dbP = new Promise((res, rej) => { const r = indexedDB.open('pkm', 1); r.onupgradeneeded = () => r.result.createObjectStore('ch'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return dbP;
}
async function idb(mode, fn) { try { const d = await db(); return await new Promise((res, rej) => { const t = d.transaction('ch', mode), s = t.objectStore('ch'); const q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); } catch (e) { return undefined; } }
const idbGet = k => idb('readonly', s => s.get(k));
const idbPut = (k, v) => idb('readwrite', s => s.put(v, k));
const idbKeys = async () => (await idb('readonly', s => s.getAllKeys())) || [];

/* ---------- 取經文 ---------- */
// 信望愛的經文：<h2>段落標題</h2>、<u>人名地名</u>（專名號）。其他標記一律拿掉。
function parseVerse(raw) {
  let t = String(raw || '').trim(), head = '';
  t = t.replace(/<h\d[^>]*>([\s\S]*?)<\/h\d>/gi, (m, h) => { head += (head ? '　' : '') + h.replace(/<[^>]+>/g, '').trim(); return ''; }).trim();
  const html = esc(t.replace(/<(?!\/?u>)[^>]+>/gi, '')).replace(/&lt;(\/?)u&gt;/g, '<$1u>');
  const say = t.replace(/<[^>]+>/g, '').replace(/[○〇]/g, '').replace(/\s+/g, '').trim();   // ○ 是原書分段記號，不念
  return { head, html, say };
}
const memCache = new Map();
async function getChapter(b, c) {
  const key = `${b}:${c}`;
  if (memCache.has(key)) return memCache.get(key);
  let raw = await idbGet(key);
  if (!raw) {
    const url = `${FHL}?chineses=${encodeURIComponent(BOOKS[b][0])}&chap=${c}&version=${VERSION}&gb=0&strong=0`;
    let j;
    try { j = await (await fetch(url)).json(); }
    catch (e) { throw new Error(navigator.onLine ? '無法連到信望愛經文網站，請稍後再試。' : '這一章還沒下載過，需要網路才能讀取。'); }
    if (!j.record || !j.record.length) throw new Error('信望愛沒有回傳這一章的經文。');
    raw = j.record.map(r => [Number(r.sec), String(r.bible_text || '')]);
    await idbPut(key, raw);
  }
  const data = raw.map(([v, t]) => Object.assign({ v }, parseVerse(t))).filter(x => x.say || x.head);
  memCache.set(key, data);
  return data;
}
const nextChap = (b, c) => c < BOOKS[b][2] ? [b, c + 1] : b < 65 ? [b + 1, 1] : null;
const prevChap = (b, c) => c > 1 ? [b, c - 1] : b > 0 ? [b - 1, BOOKS[b - 1][2]] : null;

/* ---------- 手機內建國語語音 ---------- */
function zhVoices() {
  const vs = ((window.speechSynthesis && speechSynthesis.getVoices()) || []).filter(v => /^(zh|cmn)/i.test(v.lang) && !/yue|HK/i.test(v.lang));
  return vs.sort((a, b) => (/TW|Hant/i.test(b.lang + b.name) ? 1 : 0) - (/TW|Hant/i.test(a.lang + a.name) ? 1 : 0));
}
function pickVoice() {
  const vs = zhVoices();
  return vs.find(v => v.voiceURI === settings.ttsVoice) || vs.find(v => /TW/i.test(v.lang) && /natural|neural|online|google/i.test(v.name)) || vs.find(v => /TW/i.test(v.lang)) || vs[0] || null;
}
// 太長的句子在「。；：」切開念（有些手機一次只念得了一小段）
function pieces(t) {
  const out = []; let rest = t;
  while (rest.length > 80) {
    let i = -1; for (const p of ['。', '；', '：', '、', '，']) { i = Math.max(i, rest.lastIndexOf(p, 80)); if (i >= 30) break; }
    if (i < 20) i = 79;
    out.push(rest.slice(0, i + 1)); rest = rest.slice(i + 1);
  }
  if (rest) out.push(rest);
  return out;
}

/* ---------- 播放器 ---------- */
const player = {
  queue: [], idx: -1, label: '', paused: false, token: 0, chainOk: false, bookOnly: -1,
  current() { return this.idx >= 0 ? this.queue[this.idx] : null; },
  start(items, label, chainOk, bookOnly = -1) {
    this.stop(true);
    if (!window.speechSynthesis) { toast('這個瀏覽器不支援語音朗讀。'); return; }
    if (!zhVoices().length) toast('這台裝置沒有找到國語語音，請到系統設定安裝中文語音。', 5000);
    this.queue = items; this.idx = 0; this.label = label; this.paused = false; this.chainOk = !!chainOk; this.bookOnly = bookOnly;
    $('#playerbar').hidden = false; this.playCur();
  },
  async playCur() {
    const tk = ++this.token, it = this.current(); if (!it) return this.stop();
    let ch; try { ch = await getChapter(it.b, it.c); } catch (e) { toast(e.message); return this.stop(); }
    if (tk !== this.token) return;
    const row = ch.find(x => x.v === it.v);
    markPlaying(it); store.set('last', { b: it.b, c: it.c, v: it.v }); updateBar();
    if (!row || !row.say) return this.next();
    speechSynthesis.cancel();
    const parts = pieces(row.say);
    for (const p of parts) {
      const ok = await new Promise(res => {
        const u = new SpeechSynthesisUtterance(p), v = pickVoice();
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'zh-TW';
        u.rate = settings.rate; u.onend = () => res(true); u.onerror = () => res(false);
        speechSynthesis.speak(u);
      });
      if (tk !== this.token) return;
      if (!ok) break;
    }
    if (tk === this.token && !this.paused) this.next();
  },
  async next() {
    if (this.idx + 1 < this.queue.length) { this.idx++; return this.playCur(); }
    const it = this.current();
    // 整章播完：設定裡有勾「接著播下一章」就繼續
    // 播放整卷：一直播到這一卷最後一章
    const wholeBook = this.bookOnly >= 0 && it && it.b === this.bookOnly;
    if (it && (wholeBook || (this.chainOk && settings.chain))) {
      const n = nextChap(it.b, it.c);
      if (n && (!wholeBook || n[0] === this.bookOnly)) {
        try {
          const ch = await getChapter(n[0], n[1]);
          this.queue = ch.filter(x => x.say).map(x => ({ b: n[0], c: n[1], v: x.v })); this.idx = 0; this.label = refLabel(n[0], n[1]);
          if (currentView.name === 'chapter') location.hash = `#/c/${n[0]}/${n[1]}`;
          return this.playCur();
        } catch (e) { toast(e.message); }
      }
    }
    this.stop();
  },
  pause() {
    if (this.idx < 0) return;
    this.paused = !this.paused;
    if (this.paused) { this.token++; speechSynthesis.cancel(); } else this.playCur();
    updateBar();
  },
  stop(keep) {
    this.token++; try { speechSynthesis.cancel(); } catch (e) { }
    this.queue = []; this.idx = -1; this.paused = false; clearMark();
    if (!keep) { $('#playerbar').hidden = true; if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none'; }
  }
};
function updateBar() {
  const it = player.current(); if (!it) return;
  $('#pbLabel').innerHTML = `<span>${esc(refLabel(it.b, it.c, it.v))}${player.queue.length > 1 ? ` · ${player.idx + 1}/${player.queue.length}` : ''}</span>`;
  $('#pbPause').innerHTML = player.paused ? ICON.play20 : ICON.pause20;
  if ('mediaSession' in navigator) try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: refLabel(it.b, it.c, it.v), artist: '北京官話譯本' });
    navigator.mediaSession.playbackState = player.paused ? 'paused' : 'playing';
  } catch (e) { }
}
$('#pbPause').onclick = () => player.pause();
// 點左下角正在播放的經節：回到那一節
$('#pbLabel').onclick = () => {
  const it = player.current(); if (!it) return;
  if (currentView.name === 'chapter' && currentView.b === it.b && currentView.c === it.c) {
    const el = document.getElementById('v' + it.v); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } else location.hash = `#/c/${it.b}/${it.c}/${it.v}`;
};
$('#pbStop').onclick = () => player.stop();
try {
  navigator.mediaSession.setActionHandler('play', () => { if (player.paused) player.pause(); });
  navigator.mediaSession.setActionHandler('pause', () => { if (!player.paused) player.pause(); });
  navigator.mediaSession.setActionHandler('stop', () => player.stop());
  navigator.mediaSession.setActionHandler('nexttrack', () => player.next());
} catch (e) { }
function clearMark() { document.querySelectorAll('.verse.playing').forEach(e => { e.classList.remove('playing'); const b = e.querySelector('.play'); if (b) b.innerHTML = ICON.play; }); }
function markPlaying(it) {
  clearMark();
  if (currentView.name !== 'chapter' || currentView.b !== it.b || currentView.c !== it.c) return;
  const el = document.getElementById('v' + it.v); if (!el) return;
  el.classList.add('playing'); el.querySelector('.play').innerHTML = ICON.pause;
  const r = el.getBoundingClientRect(), sb = $('#subbar'), top = sb ? sb.getBoundingClientRect().bottom : 0;
  if (r.top < top + 4 || r.bottom > innerHeight - 90) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

/* ---------- 書籤 ---------- */
let marks = store.get('marks', []);
const isMarked = (b, c, v) => marks.some(m => m.b === b && m.c === c && m.v === v);
function toggleMark(b, c, v, t) {
  const i = marks.findIndex(m => m.b === b && m.c === c && m.v === v);
  if (i >= 0) marks.splice(i, 1); else marks.unshift({ b, c, v, t: (t || '').slice(0, 80) });
  store.set('marks', marks); return i < 0;
}

/* ---------- 畫面 ---------- */
let currentView = { name: '' };
function route() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  view().onclick = null;
  if (p[0] === 'c' && BOOKS[+p[1]] && +p[2] >= 1 && +p[2] <= BOOKS[+p[1]][2]) return renderChapter(+p[1], +p[2], p[3] ? +p[3] : null);
  if (p[0] === 'b' && BOOKS[+p[1]]) return renderBook(+p[1]);
  if (p[0] === 'search') return renderSearch(p[1] ? decodeURIComponent(p.slice(1).join('/')) : '');
  if (p[0] === 'bookmarks') return renderMarks();
  if (p[0] === 'settings') return renderSettings();
  renderHome();
}
window.addEventListener('hashchange', route);

function renderHome() {
  currentView = { name: 'home' };
  const last = store.get('last', null);
  const grid = (a, z) => BOOKS.slice(a, z).map(([ab, full, n], i) => `<a class="hb" href="#/b/${a + i}"><span class="ab">${esc(ab)}</span><span class="fn">${esc(full)}</span></a>`).join('');
  view().innerHTML = `
    ${last && BOOKS[last.b] ? `<p><a class="btn" href="#/c/${last.b}/${last.c}/${last.v || ''}">繼續閱讀：${esc(refLabel(last.b, last.c, last.v))}</a></p>` : ''}
    <h2>舊約（39 卷）</h2><div class="hgrid">${grid(0, OT_COUNT)}</div>
    <h2>新約（27 卷）</h2><div class="hgrid">${grid(OT_COUNT, 66)}</div>
    <div class="about">經文：北京官話譯本（新約 1872 年、舊約 1874 年，公版），由信望愛聖經網站提供。<br>朗讀：使用手機或電腦內建的國語語音。<br>版本 ${APP_VER}</div>`;
  window.scrollTo(0, 0);
}
function renderBook(b) {
  currentView = { name: 'book', b };
  const [ab, full, n] = BOOKS[b];
  view().innerHTML = `<h1>${esc(full)}</h1>
    <div class="chap-tools"><button class="btn" id="playBook" type="button">${ICON.play} 播放整卷（${n} 章）</button></div>
    <p class="muted">共 ${n} 章，選一章開始讀；或按上面的按鈕，從第 1 章一直唸到最後一章。</p>
    <div class="cgrid">${Array.from({ length: n }, (_, i) => `<a href="#/c/${b}/${i + 1}">${i + 1}</a>`).join('')}</div>
    <p style="margin-top:16px"><a class="btn ghost" href="#/">‹ 全部書卷</a></p>`;
  $('#playBook').onclick = async () => {
    try {
      const ch = await getChapter(b, 1);
      location.hash = `#/c/${b}/1`;
      player.start(ch.filter(x => x.say).map(x => ({ b, c: 1, v: x.v })), refLabel(b, 1), true, b);
    } catch (e) { toast(e.message); }
  };
  window.scrollTo(0, 0);
}

function voiceOptions() {
  const cur = (pickVoice() || {}).voiceURI || '';
  const vs = zhVoices();
  if (!vs.length) return '<option value="">（找不到國語語音）</option>';
  return vs.map(v => `<option value="${esc(v.voiceURI)}"${v.voiceURI === cur ? ' selected' : ''}>${esc(v.name)}（${esc(v.lang)}）</option>`).join('');
}
if (window.speechSynthesis) speechSynthesis.addEventListener('voiceschanged', () => { ['#qVoice', '#sVoice'].forEach(id => { const s = $(id); if (s) s.innerHTML = voiceOptions(); }); });

async function renderChapter(b, c, v) {
  currentView = { name: 'chapter', b, c };
  const [ab, full, n] = BOOKS[b], pv = prevChap(b, c), nx = nextChap(b, c);
  store.set('last', Object.assign({ b, c }, v ? { v } : {}));
  view().innerHTML = `
    <div class="subbar" id="subbar">
      <div class="sb-row">
        <a class="sb-title" href="#/b/${b}" style="text-decoration:none;color:inherit"><div class="k">${esc(BOOK_EN_NAME[b])} ${c}</div><h1>${esc(full)} 第 ${c} 章 ▾</h1></a>
        <button class="sb-nav" id="sbPrev" type="button" aria-label="上一章"${pv ? '' : ' disabled'}>‹</button>
        <button class="sb-nav" id="sbNext" type="button" aria-label="下一章"${nx ? '' : ' disabled'}>›</button>
      </div>
      <div class="sb-tools">
        <button class="btn" id="playAll" type="button">${ICON.play} 整章播放</button>
        <a class="btn ghost" href="#/b/${b}">選章</a>
        <label class="chk" title="點某一節的 ▶ 後，接著唸到本章結束"><input type="checkbox" id="qCont"${settings.cont ? ' checked' : ''}> 續讀</label>
        <span class="sb-brk"></span>
        <label class="vsel" title="聲音">${ICON.speaker}<select id="qVoice" aria-label="朗讀聲音">${voiceOptions()}</select></label>
        <span class="popw"><button type="button" class="pop-btn" id="qRateBtn" title="速度" aria-label="速度" aria-expanded="false">${ICON.gauge}<b id="qRateV">${settings.rate.toFixed(1)}×</b></button>
          <span class="pop" id="qRatePop" hidden><span class="pe">0.6×</span><input type="range" id="qRate" min="0.6" max="1.6" step="0.1" value="${settings.rate}" aria-label="速度"><span class="pe">1.6×</span></span></span>
        <span class="popw"><button type="button" class="pop-btn" id="qFsBtn" title="字級" aria-label="字級" aria-expanded="false">${ICON.textsize}<b id="qFsV">${settings.fs}</b></button>
          <span class="pop" id="qFsPop" hidden><span class="pe">A</span><input type="range" id="qFs" min="14" max="34" step="1" value="${settings.fs}" aria-label="字級"><span class="pe lg">A</span></span></span>
      </div>
    </div>
    <ol class="verses" id="verses"><li class="muted">載入中…</li></ol>
    <div class="chap-nav">
      ${pv ? `<a class="btn ghost" href="#/c/${pv.join('/')}">‹ 上一章</a>` : '<span></span>'}
      ${nx ? `<a class="btn ghost" href="#/c/${nx.join('/')}">下一章 ›</a>` : '<span></span>'}
    </div>`;
  const sb = $('#subbar'), setH = () => document.documentElement.style.setProperty('--sbh', sb.offsetHeight + 'px');
  setH(); if (window.ResizeObserver) new ResizeObserver(setH).observe(sb);
  $('#sbPrev').onclick = () => { if (pv) location.hash = `#/c/${pv.join('/')}`; };
  $('#sbNext').onclick = () => { if (nx) location.hash = `#/c/${nx.join('/')}`; };
  $('#qCont').onchange = e => { settings.cont = e.target.checked; saveSettings(); };
  $('#qVoice').onchange = e => { settings.ttsVoice = e.target.value; saveSettings(); if (player.current()) { player.stop(); } };
  const popBtn = (bId, pId) => {
    const bt = $(bId), p = $(pId), w = bt.parentElement;
    const close = () => { p.hidden = true; bt.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', out, true); };
    const out = ev => { if (!w.contains(ev.target)) close(); };
    bt.onclick = () => { if (!p.hidden) return close(); p.hidden = false; bt.setAttribute('aria-expanded', 'true'); document.addEventListener('pointerdown', out, true); };
  };
  popBtn('#qRateBtn', '#qRatePop'); popBtn('#qFsBtn', '#qFsPop');
  $('#qRate').oninput = e => { settings.rate = Math.round(+e.target.value * 10) / 10; saveSettings(); $('#qRateV').textContent = settings.rate.toFixed(1) + '×'; };
  $('#qFs').oninput = e => { settings.fs = +e.target.value; saveSettings(); $('#qFsV').textContent = settings.fs; };
  let data;
  try { data = await getChapter(b, c); }
  catch (e) { if (currentView.b === b && currentView.c === c) $('#verses').innerHTML = `<li class="muted">${esc(e.message)}</li>`; return; }
  if (currentView.name !== 'chapter' || currentView.b !== b || currentView.c !== c) return;
  $('#verses').innerHTML = data.map(x => (x.head ? `<li class="vhead">${esc(x.head)}</li>` : '') + (x.say ? `
    <li class="verse" id="v${x.v}" data-v="${x.v}">
      <button class="play" type="button" aria-label="朗讀第 ${x.v} 節">${ICON.play}</button>
      <div class="vtext"><span class="vnum">${x.v}</span>${x.html}</div>
      <button class="star${isMarked(b, c, x.v) ? ' on' : ''}" type="button" aria-label="書籤">${isMarked(b, c, x.v) ? '★' : '☆'}</button>
    </li>` : '')).join('');
  const all = () => data.filter(x => x.say).map(x => ({ b, c, v: x.v }));
  $('#playAll').onclick = () => player.start(all(), refLabel(b, c), true);
  view().onclick = e => {
    const row = e.target.closest('.verse'); if (!row) return;
    const vv = +row.dataset.v;
    if (e.target.closest('.star')) { const on = toggleMark(b, c, vv, data.find(x => x.v === vv).say), s = row.querySelector('.star'); s.classList.toggle('on', on); s.textContent = on ? '★' : '☆'; return; }
    if (e.target.closest('.play')) {
      const cur = player.current();
      if (cur && cur.b === b && cur.c === c && cur.v === vv) return player.stop();
      if (settings.cont) { const a = all(); player.start(a.slice(a.findIndex(x => x.v === vv)), refLabel(b, c), false); }
      else player.start([{ b, c, v: vv }], refLabel(b, c, vv), false);
    }
  };
  const cur = player.current();
  if (cur && cur.b === b && cur.c === c) markPlaying(cur);
  if (v && document.getElementById('v' + v)) { const el = document.getElementById('v' + v); el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
  else if (!cur || cur.b !== b || cur.c !== c) window.scrollTo(0, 0);
}

/* 搜尋：只找已下載的章（設定裡可以一次下載全本） */
async function renderSearch(q) {
  const me = currentView = { name: 'search' };
  view().innerHTML = `<h1>搜尋</h1>
    <div class="box"><form id="sForm" class="row" autocomplete="off">
      <input id="sInput" type="search" placeholder="輸入字詞，例如：恩典" value="${esc(q)}" aria-label="搜尋字詞">
      <button class="btn" type="submit">搜尋</button></form>
      <div id="sNote" class="muted" style="font-size:14px;margin-top:6px"></div></div>
    <div id="sCount" class="muted"></div><ul class="results" id="sRes"></ul>`;
  $('#sForm').onsubmit = e => { e.preventDefault(); location.hash = '#/search/' + encodeURIComponent($('#sInput').value.trim()); };
  const keys = await idbKeys();
  if (currentView !== me) return;
  if (keys.length < TOTAL_CHAPTERS) $('#sNote').innerHTML = `只會搜尋已下載的 ${keys.length} 章（全本 ${TOTAL_CHAPTERS} 章）。<a href="#/settings">到設定下載全本</a>，就能搜尋整本聖經。`;
  if (!q) { $('#sInput').focus(); return; }
  $('#sCount').textContent = '搜尋中…';
  const res = [];
  const sorted = keys.map(k => String(k).split(':').map(Number)).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  for (const [b, c] of sorted) {
    const ch = await getChapter(b, c);
    for (const x of ch) if (x.say.includes(q)) res.push({ b, c, v: x.v, t: x.say });
    if (currentView !== me) return;
  }
  $('#sCount').textContent = `找到 ${res.length} 節` + (res.length > 300 ? '（只列出前 300 節）' : '');
  const hl = t => esc(t).split(esc(q)).join(`<mark>${esc(q)}</mark>`);
  $('#sRes').innerHTML = res.slice(0, 300).map(r => `<li><a href="#/c/${r.b}/${r.c}/${r.v}"><span class="ref">${esc(refLabel(r.b, r.c, r.v))}</span>${hl(r.t)}</a></li>`).join('');
}

function renderMarks() {
  currentView = { name: 'marks' };
  view().innerHTML = `<h1>書籤</h1>` + (marks.length ? marks.map((m, i) => `
    <div class="bm"><a href="#/c/${m.b}/${m.c}/${m.v}"><div class="ref">${esc(refLabel(m.b, m.c, m.v))}</div><div class="t">${esc(m.t || '')}</div></a><button type="button" data-i="${i}" aria-label="刪除">✕</button></div>`).join('')
    : '<p class="muted">還沒有書籤。在經節右邊按 ☆ 就能加入。</p>');
  view().onclick = e => { const bt = e.target.closest('button[data-i]'); if (!bt) return; const m = marks[+bt.dataset.i]; toggleMark(m.b, m.c, m.v); renderMarks(); };
  window.scrollTo(0, 0);
}

let dlRunning = false;
async function renderSettings() {
  currentView = { name: 'settings' };
  const seg = (id, items, cur) => `<div class="seg" id="${id}">${items.map(([v, t]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const have = (await idbKeys()).length;
  view().innerHTML = `<h1>設定</h1>
    <div class="box"><div style="margin-bottom:8px">外觀</div>${seg('themeSeg', [['auto', '自動'], ['light', '淺色'], ['dark', '深色']], settings.theme)}</div>
    <div class="box"><div style="margin-bottom:8px">字級：<b id="fsVal">${settings.fs}</b></div><input type="range" id="sFs" min="14" max="34" step="1" value="${settings.fs}" style="width:100%;accent-color:var(--accent)"></div>
    <div class="box"><div style="margin-bottom:8px">朗讀聲音</div><select id="sVoice">${voiceOptions()}</select>
      <div style="margin:12px 0 8px">速度：<b id="rateVal">${settings.rate.toFixed(1)}</b>×</div><input type="range" id="sRate" min="0.6" max="1.6" step="0.1" value="${settings.rate}" style="width:100%;accent-color:var(--accent)">
      <label class="chk" style="margin-top:12px"><input type="checkbox" id="sChain"${settings.chain ? ' checked' : ''}> 整章播完，接著播下一章</label>
      <div class="muted" style="font-size:13px;margin-top:8px">使用手機或電腦內建的國語語音；可選的聲音依裝置而不同。Android 可在「設定 → 文字轉語音」安裝 Google 語音。</div></div>
    <div class="box"><label class="chk"><input type="checkbox" id="sNames"${settings.names ? ' checked' : ''}> 人名、地名加底線（專名號）</label></div>
    <div class="box"><div>離線閱讀與全文搜尋</div><div class="muted" style="font-size:14px;margin:6px 0">已下載 <b id="dlN">${have}</b>／${TOTAL_CHAPTERS} 章。下載全本後，沒有網路也能讀，也能搜尋整本聖經。</div>
      <button class="btn" id="dlAll" type="button"${dlRunning ? ' disabled' : ''}>下載全本</button><div class="progress"><div id="dlBar" style="width:${Math.round(have / TOTAL_CHAPTERS * 100)}%"></div></div></div>
    <div class="about">經文：北京官話譯本（新約 1872 年、舊約 1874 年，公版），由信望愛聖經網站提供。<br>版本 ${APP_VER}</div>`;
  const wire = (id, fn) => $(id).querySelectorAll('button').forEach(bt => bt.onclick = () => { fn(bt.dataset.v); $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === bt)); });
  wire('#themeSeg', v => { settings.theme = v; saveSettings(); });
  $('#sFs').oninput = e => { settings.fs = +e.target.value; $('#fsVal').textContent = settings.fs; saveSettings(); };
  $('#sRate').oninput = e => { settings.rate = Math.round(+e.target.value * 10) / 10; $('#rateVal').textContent = settings.rate.toFixed(1); saveSettings(); };
  $('#sVoice').onchange = e => { settings.ttsVoice = e.target.value; saveSettings(); };
  $('#sChain').onchange = e => { settings.chain = e.target.checked; saveSettings(); };
  $('#sNames').onchange = e => { settings.names = e.target.checked; saveSettings(); };
  $('#dlAll').onclick = downloadAll;
  window.scrollTo(0, 0);
}
async function downloadAll() {
  if (dlRunning) return; dlRunning = true;
  const bt = $('#dlAll'); if (bt) bt.disabled = true;
  const have = new Set((await idbKeys()).map(String)); let n = have.size, failed = 0;
  for (let b = 0; b < 66; b++) for (let c = 1; c <= BOOKS[b][2]; c++) {
    if (have.has(`${b}:${c}`)) continue;
    try { await getChapter(b, c); n++; } catch (e) { failed++; }
    const bar = $('#dlBar'), num = $('#dlN'); if (bar) bar.style.width = Math.round(n / TOTAL_CHAPTERS * 100) + '%'; if (num) num.textContent = n;
  }
  dlRunning = false; const b2 = $('#dlAll'); if (b2) b2.disabled = false;
  toast(failed ? `有 ${failed} 章沒下載成功，請再按一次。` : '全本已下載，可以離線閱讀和搜尋了。', 5000);
}

/* 讓工具列剛好貼在上排下面 */
(() => { const tb = $('.topbar'), set = () => document.documentElement.style.setProperty('--tb', tb.offsetHeight + 'px'); set(); if (window.ResizeObserver) new ResizeObserver(set).observe(tb); })();
/* 安裝成 app */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#installBtn').hidden = false; });
$('#installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { } installEvt = null; $('#installBtn').hidden = true; };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
route();

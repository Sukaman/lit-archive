
const P = JSON.parse(document.getElementById('payload').textContent);
const SALT = Uint8Array.from(atob(P.salt), c=>c.charCodeAt(0));
const LS_PW = 'arch:key';
function b64(s){return Uint8Array.from(atob(s), c=>c.charCodeAt(0));}
async function derive(pw){
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw),
    'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {name:'PBKDF2', salt:SALT, iterations:P.iter, hash:'SHA-256'},
    base, {name:'AES-GCM', length:256}, false, ['decrypt']);
}
async function tryDecrypt(pw){
  const key = await derive(pw);
  const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:b64(P.iv)}, key, b64(P.data));
  return new TextDecoder().decode(plain);
}
function show(htmlText, pw){
  const app = document.getElementById('app');
  app.innerHTML = htmlText;
  app.style.display = 'block';
  document.getElementById('lock').style.display = 'none';
  const boot = document.getElementById('boot'); if (boot) boot.style.display = 'none';
  if (pw) localStorage.setItem(LS_PW, pw);
  const h = app.querySelector('h1');
  if (h) document.title = h.textContent;
  const fab = document.getElementById('findfab');
  if (fab) fab.style.display = 'flex';
  // 页面级钩子：payload 里的 script 标签不会被执行，交互逻辑由 extra_head 注册后在此运行
  if (typeof window.__afterShow === 'function') {
    try { window.__afterShow(); } catch(e) { console.error('afterShow', e); }
  }
  // 从检索结果跳来时：内容渲染后手动定位到 hash 锚点（原生锚点在解密渲染前会错过）
  // 锚点格式：#s-{eid}-{Sx}~{搜索词} —— 有词时精确标出词并滚到词
  if (location.hash) {
    let raw = location.hash.slice(1), kw = '';
    const tilde = raw.lastIndexOf('~');
    if (tilde >= 0) { kw = decodeURIComponent(raw.slice(tilde + 1)); raw = raw.slice(0, tilde); }
    const id = decodeURIComponent(raw);
    const target = document.getElementById(id);
    if (target) {
      if (kw) markKw(target, kw);
      target.classList.add('hit-flash');
      const focus = target.querySelector('mark.kw') || target;
      setTimeout(() => scrollToFocus(focus), 120);
      setTimeout(() => target.classList.remove('hit-flash'), 6000);
    }
  }
}
// 把目标滚到「视觉正中心」：先平滑滚一次，再两次硬校正（字体/布局变化会让首滚偏位）
function scrollToFocus(el){
  function center(){
    const b = el.getBoundingClientRect();
    const y = Math.max(0, window.scrollY + b.top - (window.innerHeight - b.height) / 2);
    window.scrollTo(0, y);
  }
  const b = el.getBoundingClientRect();
  const y0 = Math.max(0, window.scrollY + b.top - (window.innerHeight - b.height) / 2);
  try { window.scrollTo({top: y0, behavior: 'smooth'}); } catch(e) { window.scrollTo(0, y0); }
  setTimeout(center, 700);
  setTimeout(center, 1500);
}
// 在句子元素内把关键词包成 <mark class="kw">（句子内是纯文本，重建安全）
function markKw(el, kw){
  const txt = el.textContent || '';
  if (!kw || !txt) return;
  const i = txt.toLowerCase().indexOf(kw.toLowerCase());
  if (i < 0) return;
  el.textContent = '';
  el.appendChild(document.createTextNode(txt.slice(0, i)));
  const m = document.createElement('mark');
  m.className = 'kw';
  m.textContent = txt.slice(i, i + kw.length);
  el.appendChild(m);
  el.appendChild(document.createTextNode(txt.slice(i + kw.length)));
}
async function unlock(){
  const pw = document.getElementById('pw').value;
  const err = document.getElementById('err');
  err.textContent = '';
  try { show(await tryDecrypt(pw), pw); }
  catch(e) { err.textContent = '密码不对，再试一次'; }
}
async function relock(){ localStorage.removeItem(LS_PW); location.reload(); }

/* ---------- 页内查找（手机友好） ---------- */
let findHits = [], findIdx = -1;
function toggleFind(){
  const bar = document.getElementById('findbar');
  if (!bar) return;
  const on = getComputedStyle(bar).display === 'none';
  bar.style.display = on ? 'flex' : 'none';
  if (on) document.getElementById('findq').focus();
  else clearFind();
}
function clearFind(){
  const app = document.getElementById('app');
  if (!app) return;
  app.querySelectorAll('mark.fx').forEach(m => {
    const t = document.createTextNode(m.textContent);
    m.parentNode.replaceChild(t, m);
  });
  app.normalize();
  findHits = []; findIdx = -1;
  const c = document.getElementById('findcount'); if (c) c.textContent = '';
}
function doFind(q){
  clearFind();
  if (!q) return;
  const app = document.getElementById('app');
  const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (n.nodeValue && n.nodeValue.trim() && !n.parentNode.closest('#findbar')) nodes.push(n);
  }
  const lower = q.toLowerCase();
  for (const node of nodes) {
    const text = node.nodeValue, tl = text.toLowerCase();
    let idx = 0; const local = [];
    while ((idx = tl.indexOf(lower, idx)) !== -1) { local.push(idx); idx += lower.length; }
    if (!local.length) continue;
    const frag = document.createDocumentFragment();
    let last = 0;
    for (const i of local) {
      if (i > last) frag.appendChild(document.createTextNode(text.slice(last, i)));
      const m = document.createElement('mark');
      m.className = 'fx'; m.textContent = text.slice(i, i + q.length);
      frag.appendChild(m); last = i + q.length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }
  findHits = Array.from(app.querySelectorAll('mark.fx'));
  const c = document.getElementById('findcount');
  if (c) c.textContent = findHits.length ? `1/${findHits.length}` : '无匹配';
  if (findHits.length) { findIdx = 0; jumpFind(0); }
}
function jumpFind(d){
  if (!findHits.length) return;
  if (d !== 0) findIdx = (findIdx + d + findHits.length) % findHits.length;
  const el = findHits[findIdx];
  findHits.forEach(h => h.style.background = '');
  el.style.background = '#ffd166';
  el.scrollIntoView({block:'center', behavior:'smooth'});
  const c = document.getElementById('findcount');
  if (c) c.textContent = `${findIdx+1}/${findHits.length}`;
}
(async function(){
  const saved = localStorage.getItem(LS_PW);
  // 加载慢时给反馈，避免用户以为卡死
  const _bt = setTimeout(function(){
    const tip = document.getElementById('boottip');
    const boot = document.getElementById('boot');
    if (tip && boot && boot.style.display !== 'none') {
      tip.textContent = '仍在加载…网络慢时可稍候，或刷新重试';
    }
  }, 5000);
  if (saved) {
    let txt = null;
    try { txt = await tryDecrypt(saved); } catch(e) { localStorage.removeItem(LS_PW); }
    if (txt !== null) { clearTimeout(_bt); show(txt, null); return; }
  }
  document.getElementById('lock').style.display = 'block';
  clearTimeout(_bt);
  const boot = document.getElementById('boot'); if (boot) boot.style.display = 'none';
  const inp = document.getElementById('pw');
  inp.focus();
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') unlock(); });
})();

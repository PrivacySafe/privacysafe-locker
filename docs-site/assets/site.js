/* PrivacySafe Locker documentation site (adapted from the PrivacySafe documentation script). CC0 1.0 Universal.
   Everything here is optional: the site reads fine without it. No network requests. */
(function () {
  var root = document.documentElement.getAttribute('data-root') || '';

  // Narrow screens start with the menu closed.
  var box = document.querySelector('.side-box');
  if (box && window.matchMedia('(max-width: 50rem)').matches) box.removeAttribute('open');
  var cur = document.querySelector('.docs-side [aria-current=page]');
  var side = document.querySelector('.docs-side');
  if (cur && side && box && box.open && side.scrollHeight > side.clientHeight) side.scrollTop = Math.max(0, cur.offsetTop - side.clientHeight / 2);

  // Copy buttons on code blocks.
  document.querySelectorAll('.doc pre').forEach(function (pre) {
    if (pre.classList.contains('manual') || pre.classList.contains('license')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'copy'; b.textContent = document.documentElement.getAttribute('data-copy') || 'Copy';
    b.addEventListener('click', function () {
      var t = pre.querySelector('code') ? pre.querySelector('code').innerText : pre.innerText;
      var done = function () { b.textContent = document.documentElement.getAttribute('data-copied') || 'Copied'; setTimeout(function () { b.textContent = document.documentElement.getAttribute('data-copy') || 'Copy'; }, 1500); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done);
      else { var r = document.createRange(); r.selectNodeContents(pre.querySelector('code') || pre); var s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); done(); } catch (e) {} s.removeAllRanges(); }
    });
    pre.appendChild(b);
  });

  // Search. The index is a script so it works from a local file too.
  var input = document.getElementById('site-search'), out = document.getElementById('search-results');
  if (!input || !out) return;
  var loading = false, waiting = [];
  function ready(cb) {
    if (window.PSF_INDEX) return cb();
    waiting.push(cb);
    if (loading) return; loading = true;
    var s = document.createElement('script'); s.src = document.documentElement.getAttribute('data-index') || (root + 'assets/search-index.js');
    s.onload = function () { var q = waiting; waiting = []; q.forEach(function (f) { f(); }); };
    document.head.appendChild(s);
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function run() {
    var q = input.value.toLowerCase().trim();
    if (!q) { out.hidden = true; out.innerHTML = ''; return; }
    var words = q.split(/\s+/), res = [], N = window.PSF_INDEX.length;
    window.PSF_DF = window.PSF_DF || {};
    function idf(w) {   // a word on most pages tells little; a rare word tells a lot
      if (!(w in window.PSF_DF)) window.PSF_DF[w] = window.PSF_INDEX.filter(function (p) { return p.text.toLowerCase().indexOf(w) >= 0; }).length;
      return Math.max(0.2, Math.log(N / (window.PSF_DF[w] || 1)));
    }
    window.PSF_INDEX.forEach(function (p) {
      var t = p.title.toLowerCase(), h = p.heads.join(' ').toLowerCase(), x = p.text.toLowerCase(), score = 0, ok = true;
      words.forEach(function (w) {
        var s = 0;
        if (t.indexOf(w) >= 0) s += 10;
        if (h.indexOf(w) >= 0) s += 4;
        if ((p.alias || '').toLowerCase().indexOf(w) >= 0) s += 8;
        if (x.indexOf(w) >= 0) s += idf(w);
        if (!s) ok = false; score += s;
      });
      if (ok) {
        score += p.w || 0;
        // a bare command word is best answered by the guide that explains the commands
        res.push({ p: p, score: score });
      }
    });
    res.sort(function (a, b) { return b.score - a.score; });
    res = res.slice(0, 8);
    if (!res.length) { out.innerHTML = '<a href="#" tabindex="-1"><strong>' + esc(document.documentElement.getAttribute('data-search-none') || 'No match') + '</strong></a>'; out.hidden = false; return; }
    out.innerHTML = res.map(function (r) {
      var x = r.p.text, i = x.toLowerCase().indexOf(words[0]), st = i >= 0 ? Math.max(0, i - 40) : 0; if (st > 0) { var sp = x.indexOf(' ', st); if (sp > 0 && sp < i) st = sp + 1; } var snip = x.substr(st, 110);
      return '<a href="' + root + r.p.url + '" role="option"><strong><span class="kind-tag">' + esc(r.p.kind || '') + '</span>' + esc(r.p.title) + '</strong><small>' + esc(snip) + '</small></a>';
    }).join('');
    out.hidden = false;
  }
  document.addEventListener('keydown', function (e) {
    var t = (e.target.tagName || '').toLowerCase();
    if (e.key === '/' && t !== 'input' && t !== 'textarea' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); input.focus(); }
  });
  input.addEventListener('focus', function () { ready(function () {}); });
  input.addEventListener('input', function () { ready(run); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { out.hidden = true; input.blur(); }
    if (e.key === 'Enter') { var a = out.querySelector('a[role=option]'); if (a) { location.href = a.href; } }
    if (e.key === 'ArrowDown') { var a2 = out.querySelector('a[role=option]'); if (a2) { a2.focus(); e.preventDefault(); } }
  });
  out.addEventListener('keydown', function (e) {
    var cur = document.activeElement;
    if (e.key === 'ArrowDown' && cur.nextElementSibling) { cur.nextElementSibling.focus(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { (cur.previousElementSibling || input).focus(); e.preventDefault(); }
    if (e.key === 'Escape') { out.hidden = true; input.focus(); }
  });
  document.addEventListener('click', function (e) { if (!out.contains(e.target) && e.target !== input) out.hidden = true; });
})();


// Readers on an onion address: links to the operator's other sites go to their onion addresses, from
// an optional onion-links.json at the root of these guides ({"https://example.com": "http://<v3>.onion"}),
// so they stay on Tor's onion network. Nothing is fetched on clearnet; without the file nothing changes.
(function () {
  if (!/\.onion$/i.test(location.hostname) || !document.currentScript) return;
  var url = new URL('../onion-links.json', document.currentScript.src);
  fetch(url, {credentials: 'omit', cache: 'no-store'}).then(function (r) { return r.ok ? r.json() : {}; }).then(function (map) {
    var pairs = Object.keys(map || {}).map(function (k) { return [String(k).replace(/\/$/, ''), String(map[k]).replace(/\/$/, '')]; })
      .filter(function (p) { return /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(p[0]) && /^https?:\/\/[a-z2-7]{56}\.onion$/.test(p[1]); });
    if (!pairs.length) return;
    document.querySelectorAll('a[href]').forEach(function (a) {
      var h = a.getAttribute('href');
      for (var i = 0; i < pairs.length; i++) if (h === pairs[i][0] || h.indexOf(pairs[i][0] + '/') === 0 || h.indexOf(pairs[i][0] + '#') === 0) { a.setAttribute('href', pairs[i][1] + h.slice(pairs[i][0].length)); return; }
    });
  }).catch(function () {});
})();

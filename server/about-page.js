/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The public About page (/about/): what Locker is, the demonstration videos, the plans and the
 * FAQ, rendered on the server from this server's own configuration, so every name, number,
 * period, availability, price, purchase page, policy link and onion address is the one the
 * service enforces and nothing is hard-coded in the page. It reads only public configuration:
 * never a grant, a balance, a session, an abuse threshold or a visitor. It runs no analytics and
 * makes no request to any other site; it works the same over the onion service.
 *
 * The PrivacySafe team, ecosystem and newsletter sections (copied verbatim from the PrivacySafe
 * website) appear only where the operator turns them on ("about": {"privacysafe": true}), so an
 * independent server never advertises anyone else's products.
 */
'use strict';
const fs = require('fs'), path = require('path');
const SP = require('./service-plans');

const TEMPLATE = path.join(__dirname, 'about-template.html');
const SOURCE_URL = 'https://github.com/PrivacySafe/privacysafe-locker';
const DOCS = 'https://privacysafe.app/docs/locker/';
const MiB = 1048576, GiB = 1073741824, DAY = 86400, HOUR = 3600;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = (n) => Number(n).toLocaleString('en-US');
// Binary units, shown as MB and GB (1 MB = 1,048,576 bytes), as everywhere in Locker.
function size(b) {
  if (b >= GiB) { const g = b / GiB; return (Number.isInteger(g) ? g : Math.round(g * 10) / 10) + ' GB'; }
  const m = b / MiB; return (m >= 10 || Number.isInteger(m) ? Math.round(m) : Math.round(m * 10) / 10) + ' MB';
}
function span(sec) {
  if (sec % DAY === 0) { const d = sec / DAY; return d === 1 ? '24 hours' : d + ' days'; }
  if (sec % HOUR === 0) { const h = sec / HOUR; return h + (h === 1 ? ' hour' : ' hours'); }
  const m = Math.round(sec / 60); return m + (m === 1 ? ' minute' : ' minutes');
}
const days = (sec) => sec % DAY === 0 ? (sec / DAY === 1 ? '1 day' : sec / DAY + ' days') : span(sec);
const ext = (href, text, cls) => '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + esc(href) + '" rel="noopener noreferrer" referrerpolicy="no-referrer" target="_blank">' + text + '<span class="sr-only"> (opens in a new tab)</span></a>';
const httpsOnly = (v) => typeof v === 'string' && /^https:\/\/[^\s"'<>`\\]+$/.test(v) ? v : '';
const CHECK = '<svg aria-hidden="true" class="ico check" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const ICON_EXT = '<svg aria-hidden="true" class="ico ico-ext" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" viewBox="0 0 24 24"><path d="M14 4.6h5.4V10M19.4 4.6 11 13M17.4 14v4.6a.8.8 0 0 1-.8.8H5.4a.8.8 0 0 1-.8-.8V7.4a.8.8 0 0 1 .8-.8H10"/></svg>';
const ICON_DL = '<svg aria-hidden="true" class="ico" fill="none" focusable="false" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/></svg>';
const ICON_MAIL = '<svg aria-hidden="true" class="ico" fill="none" focusable="false" viewBox="0 0 24 24"><path d="M4 6.5h16v11H4v-11Zm0 .5 8 6 8-6" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>';
// Tier icons already used by Locker (Starter smiling, Plus nerd, Max cool, Pro collar and tie);
// the Free plan uses the Locker icon.
const ICON = {free: '/img/privacysafe-locker-icon.svg', starter: '/img/tiers/privacysafe-locker-starter.svg', plus: '/img/tiers/privacysafe-locker-plus.svg',
  max: '/img/tiers/privacysafe-locker-max.svg', pro: '/img/tiers/privacysafe-locker-pro.svg'};

// ---------- what this server is ----------
function origin(config) { try { return new URL(config.public_origin).origin; } catch (_) { return ''; } }
function about(config) { const a = config.about || {}; return {enabled: a.enabled !== false, privacysafe: a.privacysafe === true}; }
function links(config) {
  const l = config.links || {}, support = (config.access || {}).support_email || config.support_email || '';
  const mail = /^[^\s@<>"'`]+@[^\s@<>"'`]+\.[^\s@<>"'`]+$/.test(support) ? support : '';
  const abuse = httpsOnly(l.abuse) || (/^mailto:[^\s"'<>`\\@]+@[^\s"'<>`\\]+$/.test(l.abuse || '') ? l.abuse : '') || (mail ? 'mailto:' + mail : '');
  return {privacy: httpsOnly(l.privacy), terms: httpsOnly(l.terms), security: httpsOnly(l.security), abuse, support: mail};
}
function onion(config) { const h = String((config.onion_service || {}).hostname || '').toLowerCase(); return /^[a-z2-7]{56}\.onion$/.test(h) ? h : ''; }
// The payment methods Locker can share: read from the app's own registry, so the answer lists
// exactly what the app supports.
let assetCache = null;
function assets(config) {
  if (assetCache) return assetCache;
  try {
    const text = fs.readFileSync(path.join(config.path.client, 'payments', 'src', 'registry.mjs'), 'utf8');
    assetCache = [...text.matchAll(/\{id: '([a-z0-9-]+)', name: '([^']+)'/g)].map((m) => ({id: m[1], name: m[2]}));
  } catch (_) { assetCache = []; }
  return assetCache;
}
// The published price file says which provider it came from (or there is none).
let sourceCache = {t: 0, v: ''};
function priceSource(config) {
  const now = Date.now();
  if (now - sourceCache.t < 60000) return sourceCache.v;
  let v = '';
  try { const f = (config.market_data || {}).file; if (f) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); v = typeof j.source === 'string' ? j.source : 'other'; } } catch (_) { v = (config.market_data || {}).file ? 'pending' : ''; }
  sourceCache = {t: now, v}; return v;
}
// Video facts from the files themselves (made when the videos are built): never invented.
function videos(config) {
  try { return JSON.parse(fs.readFileSync(path.join(config.path.client, 'about', 'media', 'videos.json'), 'utf8')).videos || []; } catch (_) { return []; }
}

// ---------- sections ----------
function iso(sec) { const m = Math.floor(sec / 60), s = Math.round(sec % 60); return 'PT' + (m ? m + 'M' : '') + s + 'S'; }
function clock(sec) { const m = Math.floor(sec / 60), s = Math.round(sec % 60); return m + ':' + String(s).padStart(2, '0'); }
function videoFigure(v, cls) {
  const label = esc(v.title);
  return '<figure class="video-card ' + cls + '">\n<div class="video-frame">\n' +
    '<video aria-describedby="' + v.id + '-desc" controls="" height="' + v.height + '" id="' + v.id + '" playsinline="" poster="/about/media/' + esc(v.poster) + '" preload="none" width="' + v.width + '">\n' +
    '<source src="/about/media/' + esc(v.file) + '" type="video/mp4"/>\n' +
    (v.captions ? '<track kind="captions" label="English" src="/about/media/' + esc(v.captions) + '" srclang="en"/>\n' : '') +
    '<p>Your browser can\'t play this video. <a download="" href="/about/media/' + esc(v.file) + '">Download the MP4</a>.</p>\n</video>\n' +
    '<a class="video-download" download="" href="/about/media/' + esc(v.file) + '">' + ICON_DL + 'Download MP4<span class="sr-only">, ' + label + '</span></a>\n</div>\n' +
    '<figcaption><h3>' + label + '</h3><p class="video-meta">' + clock(v.duration) + ' · ' + (v.width > v.height ? 'Landscape' : 'Portrait') + ' · ' + (Math.round(v.bytes / 104857.6) / 10) + ' MB</p>' +
    '<p class="video-desc" id="' + v.id + '-desc">' + esc(v.description) + '</p></figcaption>\n</figure>';
}
function transcript(v) {
  if (!v.transcript || !v.transcript.length) return '';
  return '<details class="described">\n<summary>Transcript: ' + esc(v.title) + '</summary>\n<ol>' +
    v.transcript.map((c) => '<li><strong>' + esc(c[0]) + '</strong> ' + esc(c[1] || '') + '</li>').join('') + '</ol>\n</details>';
}
function videosSection(config) {
  const vs = videos(config), by = (id) => vs.find((v) => v.id === id);
  const main = by('video-sharing'), device = by('video-contacts'), install = by('video-installer');
  if (!vs.length) return '<p class="kicker center">The demonstration videos are not installed on this server.</p>';
  let h = '<div class="videos">\n' + (main ? videoFigure(main, 'video-desktop') : '') + '\n' + (device ? videoFigure(device, 'video-device') : '') + '\n</div>\n';
  if (install) h += '<div class="video-secondary">\n' + videoFigure(install, 'video-desktop') + '\n</div>\n';
  h += '<div class="transcripts">' + [main, device, install].filter(Boolean).map(transcript).join('\n') + '</div>';
  return h;
}
function claims(pub) {
  const f = pub.plans.find((p) => p.id === 'free'); if (!f) return [];
  const paid = pub.plans.filter((p) => p.id !== 'free'), out = [];
  if (paid.some((x) => (x.uploads === 'unlimited' ? f.uploads !== 'unlimited' : f.uploads !== 'unlimited' && x.uploads > f.uploads) || x.upload_allowance_bytes > f.upload_allowance_bytes)) out.push('More uploads.');
  if (paid.some((x) => x.max_upload_bytes > f.max_upload_bytes)) out.push('Larger files.');
  if (paid.some((x) => x.max_retention_seconds > f.max_retention_seconds)) out.push('Longer retention.');
  return out;
}
function announce(pub) {
  if (!pub.paid_plans_coming_soon) return '';
  const url = httpsOnly(pub.notify_url), more = claims(pub);
  return '<section aria-labelledby="announce-title" class="section announce" id="paid-plans">\n<div class="wrap">\n<div class="card announce-card">\n' +
    '<h2 id="announce-title">Paid plans <span class="heading-gradient">coming soon</span>.</h2>\n' + (more.length ? '<p class="lead">' + more.join(' ') + '</p>\n' : '') +
    (url ? '<p class="announce-actions">' + ext(url, ICON_MAIL + 'Notify me', 'btn primary big') + '</p>\n<p class="announce-note">Notify me opens the signup page in a new tab. Locker never collects email addresses.</p>\n' : '') +
    '</div>\n</div>\n</section>';
}
// [row label, the same in a sentence, whether this server has it]
const FEATURES = [['Zero-knowledge encryption', 'zero-knowledge encryption', () => true], ['Short links', 'short links', (c) => !!(c.short_links && c.short_links.enabled !== false)],
  ['Passphrase protection', 'passphrase protection', () => true], ['Secrets', 'Secrets', () => true], ['Photo editing', 'photo editing', () => true],
  ['Contact cards', 'contact cards', () => true], ['Crypto & Payments', 'Crypto & Payments', () => true],
  ['Nearby (BETA)', 'Nearby (BETA)', (c) => (c.nearby || {}).enabled !== false], ['Camera codes', 'camera codes', () => true]];
const series = (xs) => xs.length < 3 ? xs.join(' and ') : xs.slice(0, -1).join(', ') + ', and ' + xs[xs.length - 1];   // AP style, with the Oxford comma
function plansSection(config, pub) {
  const plans = pub.plans, free = pub.deployment === 'free';
  if (!plans.length) return '<p class="kicker center">This service does not offer plans at the moment.</p>';
  const allDay = plans.every((p) => p.allowance_period_seconds === DAY);
  const uploads = (p) => (p.uploads === 'unlimited' ? 'Unlimited' : num(p.uploads)) + (allDay || p.allowance_period_seconds === DAY ? '' : ' per ' + span(p.allowance_period_seconds));
  const current = (p) => free && p.id === 'free';
  const rows = [[allDay ? 'Uploads per 24 hours' : 'Uploads per allowance period', uploads], ['Upload allowance', (p) => size(p.upload_allowance_bytes)],
    ['Maximum upload size', (p) => size(p.max_upload_bytes)], ['Maximum retention', (p) => days(p.max_retention_seconds)]];
  if (!allDay) rows.splice(1, 0, ['Allowance period', (p) => span(p.allowance_period_seconds)]);
  const feats = FEATURES.filter((f) => f[2](config));
  const prices = plans.some((p) => p.price);
  function action(p) {
    if (current(p)) return '<a class="btn primary small" href="/">Open Locker</a>';
    if (p.availability === 'coming_soon') return '<span class="plan-badge soon">Coming soon</span>';
    if (p.availability === 'available' && httpsOnly(p.purchase_url)) return ext(p.purchase_url, 'Get ' + esc(p.name), 'btn primary small');
    if (p.availability === 'available') return '<span class="plan-badge">Available</span>';
    return '';
  }
  const head = (p) => '<span class="plan-head"><img alt="" class="plan-icon" height="44" src="' + ICON[p.id] + '" width="44"/><span class="plan-col-name">' + esc(p.name) + '</span>' +
    (current(p) ? '<span class="plan-badge current">This service</span>' : '') + '</span>';
  let t = '<div class="plan-table-wrap" role="region" aria-labelledby="plans-caption" tabindex="0">\n<table class="plan-table">\n<caption class="sr-only" id="plans-caption">Plan comparison</caption>\n<thead><tr><th scope="col"><span class="sr-only">Feature</span></th>' +
    plans.map((p) => '<th scope="col"' + (current(p) ? ' class="is-current"' : '') + '>' + head(p) + '</th>').join('') + '</tr></thead>\n<tbody>\n';
  for (const [label, fn] of rows) t += '<tr><th scope="row">' + esc(label) + '</th>' + plans.map((p) => '<td' + (current(p) ? ' class="is-current"' : '') + '>' + esc(fn(p)) + '</td>').join('') + '</tr>\n';
  if (prices) t += '<tr><th scope="row">Price</th>' + plans.map((p) => '<td' + (current(p) ? ' class="is-current"' : '') + '>' + esc(p.price || (current(p) ? 'Free' : '')) + '</td>').join('') + '</tr>\n';
  for (const [label] of feats) t += '<tr class="feature-row"><th scope="row">' + esc(label) + '</th>' + plans.map((p) => '<td' + (current(p) ? ' class="is-current"' : '') + '>' + CHECK + '<span class="sr-only">Included in ' + esc(p.name) + '</span></td>').join('') + '</tr>\n';
  t += '<tr class="action-row"><th scope="row"><span class="sr-only">Get it</span></th>' + plans.map((p) => '<td' + (current(p) ? ' class="is-current"' : '') + '>' + action(p) + '</td>').join('') + '</tr>\n';
  t += '</tbody>\n</table>\n</div>\n';
  // Phones: one card per plan with the same facts.
  t += '<ul class="plan-cards" role="list">\n' + plans.map((p) => '<li class="plan-card' + (current(p) ? ' is-current' : '') + '"><h3>' + head(p) + '</h3><dl>' +
    rows.map(([label, fn]) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(fn(p)) + '</dd></div>').join('') + (p.price ? '<div><dt>Price</dt><dd>' + esc(p.price) + '</dd></div>' : '') + '</dl>' +
    '<p class="plan-card-features">Includes ' + esc(series(feats.map((f) => f[1]))) + '.</p><p class="plan-card-action">' + action(p) + '</p></li>').join('\n') + '\n</ul>\n';
  const paid = plans.filter((p) => p.id !== 'free');
  const notes = [];
  if (paid.length) notes.push(paid.every((p) => p.allowance_period_seconds === DAY) ? 'Paid upload allowances replenish throughout the day, not all at once at midnight.' : 'Paid upload allowances replenish gradually over each plan\'s allowance period.');
  notes.push('Upload allowances count encrypted data, including padding, so an upload uses slightly more than its file size. Sizes are binary: 1 MB is 1,048,576 bytes and 1 GB is 1,073,741,824 bytes.');
  if (plans.some((p) => p.uploads === 'unlimited')) notes.push('Unlimited uploads remain subject to upload allowances and service capacity.');
  notes.push('Local Transfer does not use hosted upload allowances.');
  notes.push('All Lockers expire automatically after the retention period chosen when they are made.');
  if (free) notes.push('On this free service, the allowance is counted in your browser session, and temporary network safeguards also apply. Locker can\'t recognize you across devices or browsers.');
  return t + '<ul class="plan-notes">' + notes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>';
}
function faqSection(config, pub) {
  const L = links(config), plans = pub.plans, free = pub.deployment === 'free', on = onion(config), src = priceSource(config);
  const list = (fn) => plans.map((p) => esc(p.name) + ': ' + esc(fn(p))).join('; ') + '.';
  const def = plans.length ? (plans.find((p) => p.id === 'free') || plans[0]).default_retention_seconds : DAY;
  const doc = (page, text) => ext(DOCS + page, text);
  const a = assets(config).filter((x) => !['other', 'x402', 'spl'].includes(x.id)).map((x) => esc(x.name));
  const cats = [];
  cats.push(['Getting started', [
    ['What is PrivacySafe Locker?', 'PrivacySafe Locker lets you encrypt and share files, messages, recordings, contacts, and other sensitive information. Create a Locker and share its link with someone.'],
    ['Do I need an account?', free ? 'No. Using this free service and opening shared Lockers do not require an account or registration.' : 'No. Opening shared Lockers never requires an account. Making Lockers on this service uses private service access credentials (Words or Emojis) instead of conventional accounts.'],
    ['Does the recipient need to install anything?', 'No. Recipients can open Lockers in a supported web browser without creating an account.'],
    ['Can I use Locker on my phone?', 'Yes. Locker works in supported mobile and desktop browsers.']].concat(about(config).privacysafe ? [
    ['What is the PrivacySafe Suite?', 'PrivacySafe Locker is an Ivy Cyber product. The PrivacySafe Suite is its family of apps for phones and desktops, each Free/Libre and Open Source Software (FLOSS) delivered through a secure software supply chain: Contacts (a private address book), Chat (end-to-end encrypted text, voice and video), Treasure (a lockbox for passwords, recovery phrases and records), Storage (a secure shared drive, beta), Inbox (an encrypted replacement for email, beta) and the App Store. Start free with a PrivacySafe address, no phone number required. ' + ext('https://privacysafe.app/#download', 'Get the PrivacySafe Suite')]] : [])]);
  cats.push(['Security and privacy', [
    ['Can PrivacySafe read my files?', 'Your Locker is encrypted on your device. The decryption keys are not sent to the server.'],
    ['How does zero-knowledge encryption work?', 'Locker encrypts your information before uploading it. The server temporarily stores encrypted information without receiving the keys needed to decrypt it.'],
    ['Is Locker quantum-resilient?', 'Locker uses AES-256-GCM encryption with randomly generated keys. Its content encryption is designed to remain resilient against known quantum computing threats. Connections to the service and its certificates rely on today\'s public-key cryptography; the ' + doc('quantum.html', 'quantum documentation') + ' explains the details and limits.'],
    ['Does Locker keep my upload history?', 'Locker does not maintain personal upload histories or associate stored Lockers with conventional user accounts. Temporary network counters help protect the service from abuse and expire automatically.'],
    ['Can I use Locker through Tor?', on ? 'Yes. This service\'s onion address is <span class="onion">http://' + esc(on) + '/</span>. Open it in Tor Browser; Lockers made there keep onion links.' : 'This service has not enabled Tor access. When Tor access is enabled, Locker is available through its configured onion service.']]]);
  cats.push(['Sharing and expiration', [
    ['How do short links work?', 'Locker creates compact links for convenient sharing. In the ordinary sharing mode, the decryption secret remains in the link fragment (after #) and is not sent to the server. You can also choose to share the encryption key separately.'],
    ['Can anyone open my Locker?', 'Anyone possessing an ordinary complete sharing link can open the Locker while it remains available. You can add a passphrase or share the encryption key separately for additional protection.'],
    ['How long do Lockers last?', plans.length ? 'You choose the expiration time when you make a Locker; ' + esc(span(def)) + ' is preselected. The longest retention depends on the plan: ' + list((p) => days(p.max_retention_seconds)) : 'You choose the expiration time when you make a Locker.'],
    ['Can I limit how many times a Locker is opened?', 'Yes. You can choose an opening limit when making a Locker. Each download of the encrypted content uses an opening, even if decryption then fails, for example because of a wrong passphrase.'],
    ['Can I delete a Locker early?', 'Yes, from the browser that made it: Locker keeps a delete-only key there (it can\'t decrypt anything). Deleting stops further downloads from the service, but it cannot remove copies recipients have already saved.'],
    ['Can PrivacySafe recover a lost key or passphrase?', 'No. Keep your sharing links, keys, and passphrases safe. PrivacySafe cannot recover missing decryption secrets.']]]);
  if (plans.length) {
    const counts = free ? 'On this free service, your browser counts each Locker you finish making; temporary network safeguards on the service count uploads too.' : 'The service counts each upload it accepts for your access, even one that later fails; unused data is given back.';
    const items = [
      ['How many Lockers can I create?', list((p) => (p.uploads === 'unlimited' ? 'no upload-count limit' : num(p.uploads) + ' uploads') + ' and ' + size(p.upload_allowance_bytes) + ' per ' + span(p.allowance_period_seconds)) + ' ' + counts],
      ['How large can my files be?', list((p) => size(p.max_upload_bytes) + ' per upload') + ' Each upload also counts toward the plan\'s total upload allowance for the period.'],
      ['When does my allowance refill?', 'Allowances refill gradually, in small steps every 15 minutes, over each plan\'s allowance period (' + [...new Set(plans.map((p) => span(p.allowance_period_seconds)))].join(', ') + '). They do not reset at midnight.'],
      ['What happens if I reach my allowance?', 'New hosted uploads may be temporarily unavailable. You can still open existing Lockers and use local tools.']];
    if (plans.some((p) => p.uploads === 'unlimited')) items.push(['Does unlimited really mean unlimited?', esc(plans.filter((p) => p.uploads === 'unlimited').map((p) => p.name).join(', ')) + ' has no upload-count limit. Upload allowances, file size limits, and service capacity still apply.']);
    items.push(['Do downloads count against my upload allowance?', 'No. Opening and downloading existing Lockers do not use your hosted upload allowance.']);
    if (pub.paid_plans_coming_soon) items.push(['When will paid plans be available?', 'Paid plans are coming soon. No date has been announced.' + (httpsOnly(pub.notify_url) ? ' ' + ext(pub.notify_url, 'Notify me', 'btn ghost small') : '')]);
    cats.push(['Plans and limits', items]);
  }
  cats.push(['Local tools', [
    ['What is Local Transfer?', 'Local Transfer lets you share information directly between devices using Nearby' + ((config.nearby || {}).enabled === false ? ' (turned off on this service)' : ' (BETA)') + ' or Camera codes.'],
    ['Does Local Transfer use my upload allowance?', 'No. Direct local transfers do not use hosted Locker storage.'],
    ['How large can a Local Transfer be?', 'Up to 500 MB with Nearby, and text or one file up to 1 MB with Camera codes.'],
    ['What is Secrets?', 'Secrets generates passwords, passphrases, and other supported secrets on your device.'],
    ['Can I redact information in photos?', 'Yes. Locker includes local photo editing tools. For redaction, use Fill. Blur and pixelation may be reversible.']]]);
  const market = src === 'CoinGecko'
    ? 'Market prices are provided by the CoinGecko API. Individual currency calculations take place on your device. <span class="credit">Data by ' + ext('https://www.coingecko.com/en/api', 'CoinGecko') + ' API · Retrieved privately in batches</span>. Your wallet addresses and payment details are never sent to CoinGecko.'
    : src ? 'This service retrieves market prices privately in batches from its configured provider; currency calculations take place on your device. Your wallet addresses and payment details are never sent to it.'
    : 'This service does not show market prices. Payment details work without them.';
  cats.push(['Crypto & Payments', [
    ['Can Locker send cryptocurrency?', 'Locker shares wallet addresses and payment information. It does not send or hold funds.'],
    ['Which cryptocurrencies are supported?', a.length ? a.join(', ') + ', and other Solana tokens by mint address, plus x402 payment requests and other payment methods you describe yourself. Addresses are format checked on your device; ownership is not verified.' : 'See the Crypto & Payments documentation.'],
    ['Where do market prices come from?', market],
    ['Are cryptocurrency payments private?', 'Locker encrypts the payment information you share. Transactions performed using external wallets or public blockchains are subject to the privacy characteristics of those systems.']]]);
  const support = [
    ['Can I host Locker myself?', 'Yes. PrivacySafe Locker is Free/Libre and Open Source Software (FLOSS). Get the ' + ext(SOURCE_URL, 'source code') + ' and the ' + doc('self-hosting.html', 'installation guide') + '.'],
    ['Can I configure my own service plans?', 'Yes. The installer allows you to customize plan names, upload allowances, expiration periods, short domains, and other supported service limits, and <code>privacysafe-locker-admin configure</code> changes them later.'],
    ['How do I report abuse?', L.abuse ? 'Use ' + (L.abuse.startsWith('mailto:') ? '<a href="' + esc(L.abuse) + '">' + esc(L.abuse.slice(7)) + '</a>' : ext(L.abuse, 'this service\'s abuse report page')) + '. Include the Locker\'s short code or ID, never the complete link or its key: the part after # opens the Locker.' : 'This service has not published an abuse-reporting address.'],
    ['How do I report a security vulnerability?', L.security ? 'Follow ' + ext(L.security, 'the security and vulnerability disclosure policy') + '.' : 'This service has not published a security policy. For Locker\'s software, see SECURITY.md in the ' + ext(SOURCE_URL, 'source repository') + '.'],
    ['Where can I read the privacy policy and terms of service?', (L.privacy || L.terms) ? [L.privacy ? ext(L.privacy, 'Privacy Policy') : '', L.terms ? ext(L.terms, 'Terms of Service') : ''].filter(Boolean).join(' and ') + ', on the operator\'s website.' : 'This service has not published them.']];
  cats.push(['Self-hosting and support', support]);
  return cats.map(([title, items], i) => '<div class="faq-group">\n<h3 id="faq-' + i + '">' + esc(title) + '</h3>\n' +
    items.map(([q, ans]) => '<details class="described faq-item">\n<summary>' + esc(q) + '</summary>\n<p>' + ans + '</p>\n</details>').join('\n') + '\n</div>').join('\n');
}
function footerLinks(config, ps) {
  const L = links(config), out = [];
  const a = (href, text, rel) => '<a href="' + esc(href) + '" rel="' + (rel || 'noopener noreferrer') + '" referrerpolicy="no-referrer" target="_blank">' + text + '<span class="sr-only"> (opens in a new tab)</span></a>';
  out.push('<a href="/">Open Locker</a>');
  if (ps) out.push(a('https://privacysafe.foundation/donate', 'Donate'));
  if (L.security) out.push(a(L.security, 'Security &amp; Bug Bounty', 'nofollow noopener noreferrer'));
  if (L.privacy) out.push(a(L.privacy, 'Privacy Policy', 'nofollow noopener noreferrer'));
  if (L.terms) out.push(a(L.terms, 'Terms of Service', 'nofollow noopener noreferrer'));
  out.push(a(SOURCE_URL, 'Source Code'));
  out.push('<a href="/weblabels.html">JavaScript licenses</a>');
  return out.join('\n');
}
function jsonld(config, ps, vs) {
  const o = origin(config), page = o + '/about/';
  const graph = [];
  if (ps) graph.push({'@type': 'Organization', '@id': 'https://ivycyber.com/#organization', name: 'Ivy Cyber', legalName: 'Ivy Cyber LLC', url: 'https://ivycyber.com'},
    {'@type': ['Organization', 'NGO'], '@id': 'https://privacysafe.app/#organization', name: 'PrivacySafe', legalName: 'PrivacySafe Foundation, Inc.', url: 'https://privacysafe.foundation', nonprofitStatus: 'Nonprofit501c3'});
  graph.push({'@type': 'WebPage', '@id': page + '#webpage', url: page, name: 'PrivacySafe Locker | Private, Encrypted Sharing', inLanguage: 'en', about: {'@id': page + '#app'},
    video: vs.map((v) => ({'@id': page + '#' + v.id}))});
  const app = {'@type': 'WebApplication', '@id': page + '#app', name: 'PrivacySafe Locker', url: o + '/', applicationCategory: 'SecurityApplication', operatingSystem: 'Any modern web browser',
    browserRequirements: 'Requires JavaScript', description: 'Encrypt and share files, messages, recordings, contacts, and payment information. Encrypted on your device; Lockers expire.',
    license: 'https://www.gnu.org/licenses/agpl-3.0.html', codeRepository: SOURCE_URL, isAccessibleForFree: SP.freeDeployment(config)};
  if (ps) { app.publisher = {'@id': 'https://ivycyber.com/#organization'}; app.sourceOrganization = {'@id': 'https://privacysafe.app/#organization'}; }
  graph.push(app);
  for (const v of vs) graph.push({'@type': 'VideoObject', '@id': page + '#' + v.id, name: v.title, description: v.description, thumbnailUrl: o + '/about/media/' + v.poster,
    contentUrl: o + '/about/media/' + v.file, embedUrl: page + '#videos', uploadDate: v.date, duration: iso(v.duration), width: v.width, height: v.height});
  // Inside a <script> element: no "<" may end it early.
  return JSON.stringify({'@context': 'https://schema.org', '@graph': graph}, null, 1).replace(/</g, '\\u003c');
}

// ---------- the page ----------
let template = null;
function render(config) {
  if (template === null) template = fs.readFileSync(TEMPLATE, 'utf8');
  const a = about(config), ps = a.privacysafe, pub = SP.publicView(config), o = origin(config), vs = videos(config);
  let h = template.replace(/<!--if:privacysafe-->([\s\S]*?)<!--\/if:privacysafe-->/g, ps ? '$1' : '');
  const first = vs.find((v) => v.id === 'video-sharing');
  const values = {
    CANONICAL: esc(o + '/about/'), ORIGIN_ATTR: esc(o), ORIGIN_TEXT: o.replace(/--/g, ''), SOURCE_URL: esc(SOURCE_URL),
    PUBLISHER_META: ps ? '<meta content="Ivy Cyber LLC" name="author"/>\n<meta content="Ivy Cyber LLC" name="publisher"/>\n' : '',
    TWITTER_SITE: ps ? '<meta content="@GetPrivacySafe" name="twitter:site"/>\n' : '',
    OG_VIDEO: first ? '<meta content="' + esc(o + '/about/media/' + first.file) + '" property="og:video"/>\n<meta content="video/mp4" property="og:video:type"/>\n<meta content="' + first.width + '" property="og:video:width"/>\n<meta content="' + first.height + '" property="og:video:height"/>\n' : '',
    JSONLD: jsonld(config, ps, vs),
    FREE_BADGE: pub.deployment === 'free' ? '<p class="free-badge">Free to use</p>\n' : '',
    VIDEOS: videosSection(config), ANNOUNCE: announce(pub), PLANS: plansSection(config, pub), FAQ: faqSection(config, pub),
    FOOTER_LINKS: footerLinks(config, ps)};
  return h.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => Object.prototype.hasOwnProperty.call(values, k) ? values[k] : m);
}
function sitemap(config) {
  const o = origin(config);
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>' + esc(o + '/about/') + '</loc></url>\n</urlset>\n';
}

// llms.txt (llmstxt.org): a plain summary for language-model agents, from this configuration.
// It says what Locker is, where the public information is, and that Locker links are private.
function llms(config) {
  const o = origin(config), pub = SP.publicView(config), on = onion(config), L = links(config);
  const out = ['# PrivacySafe Locker', '',
    '> Private, encrypted sharing. Files, messages, recordings, contact cards and payment details are encrypted in the browser before upload; the decryption key stays in the link\'s fragment (after #) and never reaches the server. Lockers expire on their own. Free/Libre and Open Source Software (FLOSS), GNU AGPL version 3 or later.', '',
    'This service: ' + o + '/' + (on ? ' (Tor onion service: http://' + on + '/)' : ''), '',
    'For agents:', '',
    '- Locker links (an address with a # fragment, or /s/ followed by a code) lead to someone\'s private, encrypted Locker. Do not open, fetch, store, summarize or share them: opening one can use up its last allowed open and delete it.',
    '- Public information is the About page and this file. The app, /s/, /store/ and /api/ are not for crawling (robots.txt), and AI agents are refused there.',
    '- No account is needed to open a Locker. Locker cannot recover a lost key or passphrase.', '',
    '## About', '',
    '- [About PrivacySafe Locker](' + o + '/about/): what it is, demonstration videos, plans and FAQ',
    '- [Plans](' + o + '/about/#plans): allowances, upload sizes and retention on this service',
    '- [Frequently asked questions](' + o + '/about/#faq)', ''];
  if (pub.plans.length) {
    out.push('## Plans on this service', '');
    for (const p of pub.plans) out.push('- ' + p.name + ': ' + (p.uploads === 'unlimited' ? 'no upload-count limit' : p.uploads + ' uploads') + ' and ' + size(p.upload_allowance_bytes) +
      ' per ' + span(p.allowance_period_seconds) + ', up to ' + size(p.max_upload_bytes) + ' per upload, kept up to ' + days(p.max_retention_seconds) +
      (p.availability === 'coming_soon' ? ' (coming soon)' : '') + (p.price ? ', ' + p.price : ''));
    out.push('', 'Allowances refill gradually, not at midnight, and count encrypted data. Opening and downloading Lockers never uses an allowance.', '');
  }
  out.push('## Who is behind it', '', 'PrivacySafe Locker is an Ivy Cyber product (https://ivycyber.com), part of the PrivacySafe family. Upstream development is supported by PrivacySafe Foundation, Inc., a 501(c)(3) nonprofit (https://privacysafe.foundation).' +
    (about(config).privacysafe ? ' The PrivacySafe Suite apps for phones and desktops (Contacts, Chat, Treasure, Storage, Inbox, App Store): https://privacysafe.app/#download' : ''), '');
  out.push('## Documentation', '', '- [Documentation](' + DOCS + ')', '- [How encryption works](' + DOCS + 'encryption.html)', '- [Privacy](' + DOCS + 'privacy.html)',
    '- [Self-hosting](' + DOCS + 'self-hosting.html)', '- [Source code](' + SOURCE_URL + ')', '');
  const pol = [['Privacy policy', L.privacy], ['Terms of service', L.terms], ['Security policy', L.security], ['Abuse reports', L.abuse]].filter((x) => x[1]);
  if (pol.length) { out.push('## Policies', ''); for (const [k, v] of pol) out.push('- [' + k + '](' + v + ')'); out.push(''); }
  return out.join('\n');
}
function robots(config) {
  let body = '';
  try { body = fs.readFileSync(path.join(config.path.client, 'robots.txt'), 'utf8'); } catch (_) { body = 'User-agent: *\nDisallow: /\n'; }
  return body.replace(/\n*$/, '\n') + '\nSitemap: ' + origin(config) + '/sitemap.xml\n';
}

// Promotional videos must never take the Locker service's capacity: at most this many video
// responses at once from the Node service (nginx serves them itself with its own limits).
const MEDIA_STREAMS = 24;
function install(app, config, onionDiscovery) {
  if (!about(config).enabled) return;
  let page = null, at = 0;
  const html = () => { const now = Date.now(); if (!page || now - at > 60000) { page = render(config); at = now; } return page; };
  html();   // a template or configuration problem stops the start, not a visitor's request
  app.get('/about', (req, res) => res.redirect(301, '/about/'));
  app.get(['/about/', '/about/index.html'], (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('X-Robots-Tag', 'noai, noimageai');   // indexable by search engines; AI agents are still refused
    const loc = onionDiscovery && onionDiscovery.aboutLocation ? onionDiscovery.aboutLocation(config, req) : null;
    if (loc) res.setHeader('Onion-Location', loc);
    res.type('html').send(html());
  });
  app.get('/robots.txt', (req, res) => { res.setHeader('Cache-Control', 'public, max-age=3600'); res.type('text/plain').send(robots(config)); });
  app.get('/llms.txt', (req, res) => { res.setHeader('Cache-Control', 'public, max-age=3600'); res.setHeader('X-Robots-Tag', 'noindex'); res.type('text/markdown').send(llms(config)); });
  app.get('/sitemap.xml', (req, res) => { res.setHeader('Cache-Control', 'public, max-age=3600'); res.setHeader('X-Robots-Tag', 'noai'); res.type('application/xml').send(sitemap(config)); });
  let streams = 0;
  app.use('/about/media', (req, res, next) => {
    if (streams >= MEDIA_STREAMS) { res.setHeader('Retry-After', '5'); res.setHeader('Cache-Control', 'no-store'); return res.status(503).type('text/plain').send('Locker is busy. Try again shortly.'); }
    streams++; let done = false; const end = () => { if (!done) { done = true; streams--; } };
    res.on('finish', end); res.on('close', end);
    res.setHeader('X-Robots-Tag', 'noai, noimageai');
    next();
  });
  app.use('/about/img', (req, res, next) => { res.setHeader('X-Robots-Tag', 'noai, noimageai'); next(); });
}
module.exports = {render, sitemap, llms, robots, install, size, span, MEDIA_STREAMS};

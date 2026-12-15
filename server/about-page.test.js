/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * The About page is made from this server's configuration: plan names, numbers, periods,
 * availability, prices and purchase pages, policy links and the onion address; PrivacySafe's
 * team, ecosystem and newsletter only where turned on; nothing private, no analytics, nothing
 * from another site; every configured value escaped.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os');
const about = require('./about-page');
const SP = require('./service-plans');
const client = path.join(__dirname, '..', 'client');

function cfg(over) {
  return Object.assign({public_origin: 'https://locker.example.org', deployment: 'test', maximum_file_size: 27267528, maximum_plaintext_file_size: 26214400, access: {enabled: false},
    lifecycle: {retention_seconds: 86400, max_retention_seconds: 259200}, path: {client}, short_links: {enabled: true, domain: 'locker.example.org'}}, over);
}
const plain = (h) => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

test('a free server: its own Free plan, no PrivacySafe sections, no announcement, no purchase buttons', () => {
  const h = about.render(cfg({}));
  assert.match(h, /<title>PrivacySafe Locker \| Private, Encrypted Sharing<\/title>/);
  assert.match(h, /<link href="https:\/\/locker\.example\.org\/about\/" rel="canonical"\/>/);
  assert.match(h, /Free to use/);
  assert.doesNotMatch(h, /id="team"|id="ecosystem"|Bits On Tape|ivycyber\.com\/shop|Paid plans/);
  assert.doesNotMatch(h, /privacysafe\.click|<iframe|youtube|vimeo|google|<form/i);
  assert.doesNotMatch(h, /\{\{[A-Z_]+\}\}/, 'every placeholder filled');
  assert.doesNotMatch(h, /\bstyle="|\son[a-z]+="/, 'nothing inline (the CSP allows no inline styles or handlers)');
  const t = plain(h);
  for (const s of ['Choose your Locker.', 'Uploads per 24 hours', '6', '150 MB', '25 MB', '3 days', 'Frequently asked questions', 'Share without worry.']) assert.ok(t.includes(s), s);
  assert.doesNotMatch(t, /Starter|Coming soon/, 'an independent free server shows no paid plans unless it announces them');
  assert.doesNotMatch(t, /\b12 uploads\b|300 MB/, 'the free protection threshold is never advertised');
});

test('the official free service: PrivacySafe sections, the paid plans coming soon with one Notify me, claims the plans support', () => {
  const sp = Object.assign(SP.recommended('test'), {paid_plans_announcement: true});
  const h = about.render(cfg({service_plans: sp, mailing_list: {enabled: true, url: 'https://example.org/updates/'}, about: {privacysafe: true},
    links: {privacy: 'https://ivycyber.com/privacy-policy/', terms: 'https://ivycyber.com/terms/', security: 'https://ivycyber.com/security-policy/', abuse: 'https://ivycyber.com/abuse'},
    onion_service: {hostname: 'a'.repeat(56) + '.onion'}}));
  for (const s of ['id="team"', 'id="ecosystem"', 'This team is in <span class="heading-gradient">their own league</span>', 'Bits On Tape', 'Subscribe free']) assert.ok(h.includes(s), s);
  const t = plain(h);
  assert.ok(t.includes('Paid plans coming soon.') && t.includes('More uploads. Larger files. Longer retention.'));
  assert.equal((h.match(/href="https:\/\/example\.org\/updates\/"/g) || []).length, 2, 'Notify me: the announcement and the FAQ answer only');
  assert.equal((h.match(/plan-badge soon/g) || []).length * 1 > 0, true);
  for (const p of ['Starter', 'Plus', 'Max', 'Pro', '7 days', '14 days', '21 days', '30 days', 'Unlimited', '50 GB']) assert.ok(t.includes(p), p);
  assert.doesNotMatch(h, /Get (Starter|Plus|Max|Pro)/, 'no purchase buttons for plans that are not available');
  assert.match(h, /href="https:\/\/ivycyber\.com\/privacy-policy\/"[^>]*>Privacy Policy/);
  assert.match(h, /href="https:\/\/ivycyber\.com\/terms\/"[^>]*>Terms of Service/);
  assert.match(h, /href="https:\/\/ivycyber\.com\/security-policy\/"[^>]*>Security &amp; Bug Bounty/);
  assert.ok(t.includes('http://' + 'a'.repeat(56) + '.onion/'), 'the configured onion address');
  assert.match(h, /href="https:\/\/github\.com\/PrivacySafe\/privacysafe-locker"/);
  assert.doesNotMatch(h, /privacysafe-payments/, 'the Locker repository, not the Community Payments one');
  // Every external link opens without a referrer.
  for (const m of h.matchAll(/<a [^>]*href="https?:\/\/[^"]+"[^>]*>/g)) assert.match(m[0], /noreferrer/, m[0]);
});

test('an access-controlled server: available plans with their own prices and purchase pages; nothing private', () => {
  const sp = SP.recommended('production');
  sp.plans.starter.purchase_url = 'https://shop.example.org/starter'; sp.plans.starter.price = '$5 a month';
  sp.plans.pro.name = 'Business'; sp.plans.pro.max_retention_seconds = 10 * 86400;
  sp.plans.plus.availability = 'disabled';
  const h = about.render(cfg({deployment: 'production', access: {enabled: true}, maximum_file_size: 105906176, lifecycle: {retention_seconds: 86400, max_retention_seconds: 2592000}, service_plans: sp}));
  const t = plain(h);
  assert.doesNotMatch(t, /Free to use|Paid plans coming soon/);
  assert.ok(t.includes('Business') && t.includes('10 days') && t.includes('$5 a month'));
  assert.doesNotMatch(t, /\bPlus\b/, 'a disabled plan is not shown');
  assert.match(h, /href="https:\/\/shop\.example\.org\/starter"[^>]*>Get Starter/);
  assert.doesNotMatch(h, /This service<\/span>/, 'no current plan is claimed for a visitor');
  assert.doesNotMatch(h, /PSF-[A-Z0-9]{4}|locker-access-token|access\/status|sessionStorage|uploads_remaining/);
});

test('configured text is escaped; an unsafe link is dropped', () => {
  const sp = Object.assign(SP.recommended('test'), {paid_plans_announcement: false});
  sp.plans.free.name = "Free & Co ('beta')";
  const h = about.render(cfg({service_plans: sp, links: {privacy: 'javascript:alert(1)', terms: 'https://x.example/"><script>', abuse: 'mailto:abuse@example.org'}}));
  assert.ok(h.includes('Free &amp; Co (&#39;beta&#39;)'));
  assert.doesNotMatch(h, /javascript:|"><script>/);
  assert.match(h, /href="mailto:abuse@example\.org"/);
});

test('videos: facts from the files, no autoplay, nothing preloaded, captions and downloads; sitemap lists only the About page', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'about-')); fs.mkdirSync(path.join(dir, 'about', 'media'), {recursive: true});
  fs.cpSync(path.join(client, 'payments'), path.join(dir, 'payments'), {recursive: true, filter: (f) => !f.includes('node_modules')});
  fs.writeFileSync(path.join(dir, 'about', 'media', 'videos.json'), JSON.stringify({videos: [
    {id: 'video-sharing', title: 'Share without worry', description: 'Create an encrypted Locker.', file: 'a.mp4', poster: 'a.jpg', captions: 'a.vtt', width: 1920, height: 1080, duration: 55.6, bytes: 1008867, date: '2026-12-15', transcript: [['Share without worry.', 'Encrypted on your device.']]},
    {id: 'video-contacts', title: 'Share contacts and payment information', description: 'Contact cards.', file: 'b.mp4', poster: 'b.jpg', width: 1080, height: 1920, duration: 65.3, bytes: 2908524, date: '2026-12-15'},
    {id: 'video-installer', title: 'Host your own Locker', description: 'Install.', file: 'c.mp4', poster: 'c.jpg', width: 1920, height: 1080, duration: 126, bytes: 2511259, date: '2026-12-15'}]}));
  const h = about.render(cfg({path: {client: dir}}));
  assert.equal((h.match(/<video /g) || []).length, 3);
  assert.doesNotMatch(h, /autoplay/);
  assert.equal((h.match(/preload="none"/g) || []).length, 3);
  assert.match(h, /<track kind="captions" label="English" src="\/about\/media\/a\.vtt" srclang="en"\/>/);
  assert.match(h, /class="video-secondary"[\s\S]*Host your own Locker/, 'the installer video is secondary');
  assert.match(h, /"duration": "PT55S"|"duration": "PT56S"/);
  assert.match(h, /Transcript: Share without worry/);
  assert.equal(about.sitemap(cfg({})), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>https://locker.example.org/about/</loc></url>\n</urlset>\n');
});

test('the page shares only its canonical address, and the app links to it without sending anything', () => {
  const page = fs.readFileSync(path.join(client, 'about', 'page.js'), 'utf8');
  assert.match(page, /link\[rel="canonical"\]/);
  assert.doesNotMatch(page, /location\.href|location\.hash|sessionStorage|localStorage|document\.referrer/);
  const plans = fs.readFileSync(path.join(client, 'js', 'plans.js'), 'utf8');
  assert.match(plans, /'\/about\/#plans'/); assert.match(plans, /noopener,noreferrer/);
});

test('robots.txt names the sitemap; llms.txt sums up the service from its configuration and warns against opening Locker links', () => {
  const c = cfg({links: {privacy: 'https://ivycyber.com/privacy-policy/'}, onion_service: {hostname: 'b'.repeat(56) + '.onion'}});
  const r = about.robots(c);
  assert.match(r, /User-agent: \*\nAllow: \/about\/\nAllow: \/sitemap\.xml\nAllow: \/llms\.txt\nDisallow: \/\n/);
  assert.match(r, /\nSitemap: https:\/\/locker\.example\.org\/sitemap\.xml\n$/);
  const l = about.llms(c);
  assert.match(l, /^# PrivacySafe Locker\n\n> /);
  assert.ok(l.includes('Do not open, fetch, store, summarize or share them'));
  assert.ok(l.includes('- Free: 6 uploads and 150 MB per 24 hours, up to 25 MB per upload, kept up to 3 days'));
  assert.ok(!l.includes('Starter'), 'paid plans only when the service announces them');
  assert.ok(l.includes('http://' + 'b'.repeat(56) + '.onion/') && l.includes('[Privacy policy](https://ivycyber.com/privacy-policy/)'));
  assert.doesNotMatch(l, /\b12 uploads\b|300 MB|—|–/);
});

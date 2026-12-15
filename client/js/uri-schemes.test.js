/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * A corpus of 330 URI schemes and URL tricks (registered, browser-internal, OS and app
 * handlers, and redirect parameters such as ?url= and target=) turned into payloads and
 * pushed through every place Locker makes a link from input. Nothing may come out
 * except https: (and mailto: for email, tel: for phone).
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('./contact-card.js');
const M = require('./markdown.js');
const F = require('./contact-files.js');
const FS = require('./file-safety.js');
const SCHEMES = ["../", "./", "/", "//", "aaa:", "aaas:", "about:", "acap:", "acct:", "acr:", "adc:", "address:", "adiumxtra:", "admin:", "afp:", "afs:", "aich:", "aim:", "amss:", "app:", "apt:", "attachment:", "aw:", "barion:", "beshare:", "bitcoin:", "bitprint:", "blob:", "bolo:", "btih:", "btmh:", "calculator:", "calendar:", "call?", "callto:", "cap:", "chat?", "chrome:", "chrome-extension:", "cid:", "cli:", "coap:", "coaps:", "com-eventbrite-attendee:", "command:", "command?", "config:", "content:", "crid:", "cvs:", "dab:", "data:", "database:", "dav:", "dchub:", "dict:", "dlna-playcontainer:", "dlna-playsingle:", "dns:", "dntp:", "doi:", "drm:", "dtn:", "dvb:", "dweb:", "ed2k:", "ed2kftp:", "example:", "examples:", "facetime:", "fax:", "feed:", "file:", "filesystem:", "finger:", "fish:", "fm:", "freenet:", "freeplane:", "ftp:", "gemini:", "geo:", "gg:", "git:", "gizmoproject:", "gnome:", "go:", "gopher:", "gtalk:", "guid:", "h323:", "haiku:", "hcp:", "host:", "iax:", "ical:", "icap:", "icon:", "id:", "ietf:", "im:", "imap:", "info:", "iotdisco:", "ipfs:", "ipn:", "ipns:", "ipp:", "ipps:", "irc:", "irc6:", "ircs:", "iris:", "iris.beep:", "iris.lws:", "iris.xpc:", "iris.xpcs:", "itms:", "jabber:", "jar:", "java:", "javascript:", "jdbc:", "jms:", "js:", "json:", "keyparc:", "kzhash:", "lastfm:", "ldap:", "ldaps:", "lightning:", "magnet:", "mailserver:", "mailto:", "maps:", "market:", "md5:", "message:", "method:", "mid:", "mms:", "modem:", "mozilla:", "ms-access:", "ms-excel:", "ms-help:", "ms-infopath:", "msnim:", "ms-powerpoint:", "ms-project:", "ms-publisher:", "msrp:", "msrps:", "ms-settings:", "ms-settings-airplanemode:", "ms-settings-bluetooth:", "ms-settings-camera:", "ms-settings-cellular:", "ms-settings-cloudstorage:", "ms-settings-emailandaccounts:", "ms-settings-language:", "ms-settings-location:", "ms-settings-lock:", "ms-settings-nfctransactions:", "ms-settings-notifications:", "ms-settings-power:", "ms-settings-privacy:", "ms-settings-proximity:", "ms-settings-screenrotation:", "ms-settings-wifi:", "ms-settings-workplace:", "ms-spd:", "msteams:", "mstreams:", "ms-visio:", "ms-word:", "mtqp:", "mumble:", "mupdate:", "mvn:", "mysql:", "namespace:", "news:", "nfs:", "ni:", "nih:", "nntp:", "notes:", "oci:", "odbc:", "oid:", "opaquelocktoken:", "open?", "openpgp4fpr:", "oracle:", "pa?", "pack:", "palm:", "paparazzi:", "payto:", "pkcs11:", "platform:", "pop:", "port:", "pres:", "prospero:", "proxy:", "psibr:", "psns:", "psyc:", "python:", "?q=", "q=", "query:", "rdar:", "redis:", "rediss:", "reload:", "res:", "resource:", "rmi:", "roam:", "rss:", "rsync:", "rtmfp:", "rtmp:", "rtsp:", "s3:", "secondlife:", "sendIM?", "server:", "service:", "session:", "sftp:", "sgn:", "sgnl:", "sha1:", "shc:", "shttp:", "sieve:", "sip:", "sips:", "skype:", "slack:", "smb:", "sms:", "snews:", "snmp:", "soap.beep:", "soap.beeps:", "soldat:", "somejdbcvendor:", "spotify:", "sqlserver:", "ssh:", "steam:", "stratum:", "stratum+tcp:", "stun:", "stuns:", "svn:", "svn+ssh:", "system:", "tag:", "target=", "teamspeak:", "tel:", "telnet:", "tftp:", "tg:", "things:", "thismessage:", "tiger:", "tip:", "tn3270:", "token:", "torrent:", "tree:", "trueconf:", "turn:", "turns:", "tv:", "uap3:", "udp:", "unreal:", "uri:", "?url=", "url:", "url=", "urn:", "user:", "ut2004:", "vemmi:", "ventrilo:", "viber:", "videotex:", "view-source:", "vnc:", "wais:", "w3n:", "w3n-app:", "web+", "web:", "webcal:", "word:", "ws:", "wss:", "wtai:", "wyciwyg:", "xboxliveapp-", "xcon:", "xcon-userid:", "xfire:", "xml:", "xmlrpc.beep:", "xmlrpc.beeps:", "xmpp:", "xri:", "?xs=", "xs=", "?xt=", "xt=", "ymsgr:", "z39.50:", "z39.50r:", "z39.50s:", "zip:", "zoommtg:", "zoomus:"];
const payloads = SCHEMES.flatMap((s) => [s + 'alert(1)', s + '//evil.example/x', s + 'https://evil.example/', ' ' + s.toUpperCase() + '//evil.example', '\u0000' + s + '//evil.example']);
const allowed = (id, u) => /^https:\/\//.test(u) || (id === 'email' && /^mailto:/.test(u)) || (id === 'phone' && /^tel:\+\d+$/.test(u));

test('contact card fields never produce a link outside https, mailto and tel', () => {
  let tried = 0;
  for (const svc of C.SERVICES) for (const p of payloads) {
    tried++;
    const v = C.check(svc.id, p);
    if (v === null) continue;
    const u = C.link(svc.id, v);
    if (u !== null) assert.ok(allowed(svc.id, u), svc.id + ': ' + JSON.stringify(p) + ' -> ' + u);
    if (svc.id === 'website') assert.ok(/^https:\/\//.test(v), 'website ' + JSON.stringify(p) + ' -> ' + v);
  }
  assert.ok(tried > 30000);
});

test('Markdown memo links allow only https, http and mailto', () => {
  for (const p of payloads) {
    const h = M.safeHref(p);
    if (h !== null) assert.ok(/^(https?:|mailto:)/.test(h), JSON.stringify(p) + ' -> ' + h);
  }
  for (const s of ['javascript:', 'data:', 'blob:', 'file:', 'view-source:', 'chrome:', 'chrome-extension:', 'ms-settings:', 'vbscript:'])
    assert.strictEqual(M.safeHref(s + 'x'), null, s);
});

test('imported cards turn no scheme into a link', () => {
  const md = '# X\n\n' + SCHEMES.map((s, i) => '- ' + C.SERVICES[i % C.SERVICES.length].label + ': [x](' + s + '//evil.example)').join('\n');
  const r = F.fromMarkdown(md);
  for (const it of (r ? r.card.items : [])) { const u = C.link(it.s, it.v); if (u) assert.ok(allowed(it.s, u), it.s + ' ' + u); }
});

test('scheme-like file names lose their colons and slashes', () => {
  for (const s of SCHEMES) { const n = FS.cleanName(s + '//evil.example/run.exe'); assert.ok(!/[:/\\]/.test(n), n); }
});

/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';

// Tor Browser's native Onion-Location discovery uses a header or a meta tag.
// Do not test User-Agent or try to detect Tor users: browsers handle discovery.
const V3_HOST = /^[a-z2-7]{56}\.onion$/;
const SHORT_CODE = /^[A-Za-z0-9_-]{16}$/;

function configuredHost(config) {
  const option = config.onion_service;
  if (option === undefined) return null;
  if (!option || typeof option !== 'object' || Array.isArray(option) ||
      typeof option.hostname !== 'string')
    throw new Error('onion_service.hostname must be an optional v3 onion hostname');
  if (option.hostname === '') return null;
  if (!V3_HOST.test(option.hostname))
    throw new Error('Invalid onion_service.hostname (expected a 56-character v3 onion hostname)');
  return option.hostname;
}

function originHost(config) {
  let origin;
  try { origin = new URL(config.public_origin); }
  catch (_) { throw new Error('Onion discovery requires a valid public_origin HTTPS URL'); }
  if (origin.protocol !== 'https:' || origin.username || origin.password ||
      origin.search || origin.hash || origin.pathname !== '/' ||
      origin.port || !origin.hostname || origin.hostname.endsWith('.onion'))
    throw new Error('Onion discovery requires public_origin to be a clearnet HTTPS origin');
  return origin.hostname;
}

function validate(config) {
  const host = configuredHost(config);
  if (host) originHost(config);
  return host;
}

function location(config, req) {
  const host = configuredHost(config);
  if (!host || !req.secure || !req.hostname ||
      req.hostname.toLowerCase() !== originHost(config)) return null;
  if (req.path !== '/' && req.path !== '/index.html') return null;
  // Preserve the application's sole supported query parameter (optional short
  // code) without reflecting untrusted query text in a response header or HTML.
  const code = req.query && req.query.s;
  const query = typeof code === 'string' && SHORT_CODE.test(code) ? '?s=' + code : '';
  return 'http://' + host + req.path + query;
}

// The About page's onion counterpart, under the same conditions as the app's.
function aboutLocation(config, req) {
  const host = configuredHost(config);
  if (!host || !req.secure || !req.hostname || req.hostname.toLowerCase() !== originHost(config)) return null;
  return 'http://' + host + '/about/';
}

function indexWithMeta(indexHtml, onionLocation) {
  if (typeof indexHtml !== 'string' || !indexHtml.includes('<head>'))
    throw new Error('Locker HTML is missing a head element');
  if (typeof onionLocation !== 'string' ||
      !/^http:\/\/[a-z2-7]{56}\.onion\/(?:index\.html)?(?:\?s=[A-Za-z0-9_-]{16})?$/.test(onionLocation))
    throw new Error('Invalid Onion-Location meta URL');
  // This is only generated from validated configuration and an opaque code.
  // It does not include URL fragments, keys, filenames or client-side data.
  return indexHtml.replace('<head>', '<head>\n<meta http-equiv="onion-location" content="' + onionLocation + '"/>');
}

module.exports = {aboutLocation, configuredHost, validate, location, indexWithMeta};

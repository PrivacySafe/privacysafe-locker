/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

'use strict';
// Configured retention and size policy. Does not prune identifier reservations; only the server process does that.
const fs=require('fs'),path=require('path');
const DEFAULT_RETENTION=24*60*60;
function settings(config) {
 const l=config.lifecycle||{};
 return {retentionSeconds:l.retention_seconds===undefined?DEFAULT_RETENTION:l.retention_seconds,
 cleanupIntervalSeconds:l.cleanup_interval_seconds===undefined?60:l.cleanup_interval_seconds,
 maxRetentionSeconds:l.max_retention_seconds===undefined?14*24*60*60:l.max_retention_seconds,
 timezone:l.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',
 maximumFileSize:config.maximum_file_size};
}
function validate(config) {
 const c=settings(config);
 if (!Number.isSafeInteger(c.retentionSeconds)||c.retentionSeconds<60||c.retentionSeconds>31536000) throw Error('Invalid lifecycle.retention_seconds');
 if (!Number.isSafeInteger(c.maxRetentionSeconds)||c.maxRetentionSeconds<c.retentionSeconds||c.maxRetentionSeconds>90*24*60*60) throw Error('Invalid lifecycle.max_retention_seconds (at most 90 days, at least retention_seconds)');
 try { new Intl.DateTimeFormat('en',{timeZone:c.timezone}); } catch (_) { throw Error('Invalid lifecycle.timezone'); }
 if (!Number.isSafeInteger(c.cleanupIntervalSeconds)||c.cleanupIntervalSeconds<10||c.cleanupIntervalSeconds>86400) throw Error('Invalid lifecycle.cleanup_interval_seconds');
 if (!Number.isSafeInteger(c.maximumFileSize)||c.maximumFileSize<1||c.maximumFileSize>2147483648) throw Error('Invalid maximum_file_size');
 return c;
}
// Deletes only what is conclusively over: expired, opened as often as allowed, or with a
// missing, erased or malformed record. A Locker whose record can't be read right now (EIO,
// EACCES, ...) is kept and checked again at the next sweep; it is never served meanwhile.
function removeExpired(config,now=Date.now()) {
 validate(config);
 const meta=require('./locker-meta');
 let removed=0,skipped=0,retry=0;
 if(!meta.storageReady(config)) return {removed,skipped,retry:1};
 for (const name of fs.readdirSync(config.path.store)) {
  if(!require('./identifier-namespace').IDENT.test(name)) {skipped++;continue;}
  const pathname=path.join(config.path.store,name);
  let st;try {st=fs.lstatSync(pathname);}catch(e){if(e.code!=='ENOENT')retry++;continue;}
  if(!st.isFile()) {skipped++;continue;}
  if (require('./size-policy').storedTooLarge(st.size)||meta.removable(config,name,now)) {
   try{fs.unlinkSync(pathname);removed++;meta.erase(config,name);}catch(e){skipped++;}
  } else if (meta.status(config,name,now)==='unavailable') retry++;
 }
 return {removed,skipped,retry};
}
module.exports={settings,validate,removeExpired};

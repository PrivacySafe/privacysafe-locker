/* SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later */
'use strict';
const fs=require('node:fs'),path=require('node:path');
function overlaps(a,b){return a===b||a.startsWith(b+path.sep)||b.startsWith(a+path.sep);}
function validateDirectories(c){
 const dirs=[c.path.store,c.path.client,c.path.temp,c.path.reservations];
 // Validate even when aliases are disabled if their directory already exists.
 if(fs.existsSync(c.path.short_links))dirs.push(c.path.short_links);
 if(c.access&&c.access.enabled)dirs.push(c.access.accounts_dir);
 const real=dirs.map(d=>{const st=fs.lstatSync(d);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Unsafe storage directory');return fs.realpathSync(d);});
 for(let i=0;i<real.length;i++)for(let j=i+1;j<real.length;j++)if(overlaps(real[i],real[j]))throw Error('Storage directories must be distinct and non-nested');
}
function removeInterruptedUploads(dir){
 let removed=0;
 for(const name of fs.readdirSync(dir)){
  if(!/^[a-f0-9]{40}\.tmp$/.test(name))continue;
  const f=path.join(dir,name),st=fs.lstatSync(f);
  if(!st.isFile())continue;
  fs.unlinkSync(f);removed++;
 }
 return removed;
}
const disallowed=['range','if-range','if-none-match','if-modified-since','if-match','if-unmodified-since'];
function fullDownload(headers){return !disallowed.some(h=>Object.hasOwn(headers,h));}
module.exports={validateDirectories,removeInterruptedUploads,fullDownload};

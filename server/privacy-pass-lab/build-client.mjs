// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Explicit build step, never fetches dependencies or remote executable code.
import {build,version} from 'esbuild';
import {existsSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=dirname(fileURLToPath(import.meta.url));
if(version!=='0.25.12')throw Error('Pinned esbuild 0.25.12 required');
if(!existsSync(resolve(root,'package-lock.json')))throw Error('Reviewed dependency lockfile required');
const out=await build({entryPoints:[resolve(root,'client.mjs')],bundle:true,platform:'browser',format:'esm',target:'es2022',write:false,legalComments:'inline',logLevel:'warning'});
if(out.outputFiles.length!==1)throw Error('Unexpected build output');
const web=resolve(root,'../../client/js/privacy-pass-bundle.mjs');
const ext=resolve(root,'../../../privacysafe-locker-extension');
for(const dest of [web]){if(!existsSync(dirname(dest)))continue;let created=false;try{writeFileSync(dest+'.tmp',out.outputFiles[0].contents,{flag:'wx'});created=true;renameSync(dest+'.tmp',dest);created=false;}finally{if(created)unlinkSync(dest+'.tmp');}}

// License texts travel with the bundle (REUSE 3.3).
await (await import('./bundle-licenses.mjs')).install();
if(existsSync(resolve(ext,'manifest.json'))){const r=spawnSync(process.execPath,[resolve(root,'../../tools/export-extension-shared.mjs'),ext],{stdio:'inherit'});if(r.status!==0)throw Error('Extension shared bundle export failed');}

#!/usr/bin/env node
/*
 * SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

'use strict';
const fs=require('fs'),path=require('path'),lifecycle=require('./lifecycle');
const file=path.resolve(process.argv[2]||path.join(__dirname,'server.conf'));
const config=JSON.parse(fs.readFileSync(file,'utf8'));
const root=path.dirname(file);
config.path=config.path||{};
if(Object.prototype.hasOwnProperty.call(config.path||{},'i'))throw new Error('path.i was renamed path.store; update server.conf');
config.path.store=path.resolve(root,config.path.store||'../locker-store');
config.path.reservations=path.resolve(root,config.path.reservations||'../locker-reservations');
const outcome=lifecycle.removeExpired(config);
config.path.short_links=path.resolve(root,config.path.short_links||'../locker-short-links');
const shortLinks=require('./short-links');
outcome.shortLinks=shortLinks.cleanup(config);
process.stdout.write(JSON.stringify(outcome)+'\n');

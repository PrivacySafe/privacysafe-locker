// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Current epoch only. A bounded issuance count limits outstanding bearer authority.
import access from '../access.js';
import quota from '../quota.js';
export function authorizeDebit(config) {
  const epoch=Object.freeze({});
  const debit=(session,cap,previous)=>{
    if(typeof session!=='string'||session.length>4096||!quota.active(config))return false;
    const id=access.sessionGrant(config,{get:h=>h==='X-Locker-Access'?session:''});
    return !!id && quota.debitToken(config,access,id,cap,Date.now(),epoch,previous);
  };
  debit.close=()=>quota.clearTokenBudget(epoch);
  return debit;
}

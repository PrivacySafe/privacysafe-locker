// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Synthetic planning benchmark: no user or production observations.
import {classes} from './policy.mjs';
import size from '../size-policy.js';
const ceiling=size.limits(100,'MB').maxCipher;
const caps=classes(ceiling);
function row(plain){
 const padded=size.paddedSize(plain), cipher=padded+24+4096+16+16*Math.ceil(padded/1048576);
 const debit=caps.find(c=>c>=cipher);
 return {plain,padded,cipher,debit:debit??null,overCipher:debit===undefined?null:Number((debit/cipher).toFixed(3))};
}
const examples=[0,1024,100*1024,256*1024,1024**2,4*1024**2,16*1024**2,64*1024**2,100*1024**2].map(row);
const synthetic=Array.from({length:10000},(_,i)=>row(Math.floor(2**(26.6*i/9999))));
const sum=key=>synthetic.reduce((n,r)=>n+(r[key]||0),0);
console.log(JSON.stringify({ceiling,caps,examples,syntheticCount:synthetic.length,aggregateDebitToCipher:Number((sum('debit')/sum('cipher')).toFixed(3)),worstDebitToCipher:Math.max(...synthetic.map(r=>r.overCipher||0)),note:'Illustrative log-spaced distribution only; not customer traffic or a product-policy decision.'},null,2));

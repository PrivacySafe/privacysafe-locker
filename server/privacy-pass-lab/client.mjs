// SPDX-FileCopyrightText: 2026 Ivy Cyber LLC
// SPDX-License-Identifier: AGPL-3.0-or-later
// Browser-bundle entry candidate. No automatic networking, cookies or storage.
// The caller must obtain the shared public challenge/key from a trusted origin and
// verify the advertised class against the fixed service-wide policy.
export async function obtainToken({issuerPublicKey, challenge, sendBlindedRequest}) {
  const {publicVerif:p,TokenChallenge}=await import('./vendor/privacypass-ts-0.9.0/lib/src/index.js');
  const c=TokenChallenge.deserialize(new Uint8Array(challenge));
  if(c.tokenType!==2) throw Error('Unexpected token type');
  const client=new p.Client(p.BlindRSAMode.PSS);
  const request=(await client.createTokenRequest(c,new Uint8Array(issuerPublicKey))).serialize();
  if(request.length!==515) throw Error('Invalid issuance request');
  const response=await sendBlindedRequest(request);
  if(!(response instanceof Uint8Array)||response.length!==512) throw Error('Invalid issuance response');
  const token=(await client.finalize(client.deserializeTokenResponse(response))).serialize();
  if(token.length!==610) throw Error('Invalid finalized token');
  return token;
}

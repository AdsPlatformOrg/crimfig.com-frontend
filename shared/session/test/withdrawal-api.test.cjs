const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript');
function api(fetcher) {
  const root = path.resolve(__dirname, '../../../web/billing/src/lib'), cache = new Map();
  function load(name) {
    if (name === 'session') return {sessionFetch: fetcher};
    if (cache.has(name)) return cache.get(name);
    const exports = {}; cache.set(name, exports);
    const code = ts.transpileModule(fs.readFileSync(path.join(root, `${name}.ts`), 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
    vm.runInNewContext(code,{exports,Error,require:r=>load(r.replace('./','')),URL,URLSearchParams}); return exports;
  }
  return load('withdrawal-api');
}

const response = data => new Response(JSON.stringify({status:'success',data}));
const id='12345678-1234-4234-8234-123456789099';
const input={requestId:id,bankAccountId:'bank',amountUsd:5};
const quote={...input,quoteId:id,reference:'wd_'+'a'.repeat(40),amountUsdCents:500,grossKobo:50000,netKobo:49000,transferFeeKobo:1000,stampDutyKobo:0,totalFeeKobo:1000,rate:100,expiresAt:new Date(Date.now()+300000).toISOString()};
const proof={version:2,keyId:'auth-1',purpose:'owner_authorization',method:'email',audience:'financial-executor',environment:'test',digest:'d'.repeat(64),actorId:'u1',personId:'p1',nonce:'n1',issuedAt:Date.now(),expiresAt:Date.now()+300000,signature:'sig_valid'};
const refusal=(status,body={})=>new Response(JSON.stringify(body),{status});
test('recovery parameters never establish success',()=>{const a=api();assert.equal(a.withdrawalRequest('?paid=true'),null);assert.equal(a.withdrawalRequest('?withdrawal_request='+id),id);for(const q of ['?withdrawal_request=','?withdrawal_request=invalid','?withdrawal_request='+id+'&withdrawal_request='+id])assert.throws(()=>a.withdrawalRequest(q));});
test('quotes require matching identity, exact fees and current expiry',()=>{const a=api();assert.equal(a.validateWithdrawalQuote(quote,input),quote);for(const change of [{bankAccountId:'foreign'},{requestId:'foreign'},{netKobo:50000},{stampDutyKobo:50},{grossKobo:50000.5},{rate:NaN},{expiresAt:'invalid'},{expiresAt:new Date(0).toISOString()}])assert.throws(()=>a.validateWithdrawalQuote({...quote,...change},input));});
test('confirmation sends reviewed immutable details once',async()=>{const calls=[];const a=api(async(...args)=>{calls.push(args);return response({reference:quote.reference,status:'processing'});});await a.requestWithdrawal(quote,proof);assert.equal(calls.length,1);assert.equal(calls[0][0],'/api/v1/withdrawals');assert.deepEqual(JSON.parse(calls[0][1].body),{requestId:id,quoteId:id,bankAccountId:'bank',amountUsd:5,ownerProof:proof});});
test('expired confirmation cannot send a write',async()=>{let calls=0;const a=api(async()=>{calls++;});await assert.rejects(a.requestWithdrawal({...quote,expiresAt:new Date(0).toISOString()},proof));assert.equal(calls,0);});
test('ambiguous submission is never replayed',async()=>{let calls=0;const a=api(async()=>{calls++;throw Error('lost');});await assert.rejects(a.requestWithdrawal(quote,proof));assert.equal(calls,1);});
test('recovery reads only and rejects invented success',async()=>{const calls=[];const a=api(async(...args)=>{calls.push(args);return response({reference:quote.reference,status:'processing'});});assert.equal((await a.recoverWithdrawal(id)).status,'processing');assert.equal(calls[0][1],undefined);assert.equal(calls[0][0],'/api/v1/withdrawals/requests/'+id);await assert.rejects(api(async()=>response({reference:quote.reference,status:'success'})).recoverWithdrawal(id));});

test('unsent cancellation uses one explicit POST and accepts only confirmed cancellation',async()=>{const calls=[];const a=api(async(...args)=>{calls.push(args);return response({withdrawalId:'fixture',reference:quote.reference,status:'cancelled'});});assert.equal((await a.cancelUndispatchedWithdrawal(quote.reference)).status,'cancelled');assert.equal(calls.length,1);assert.equal(calls[0][1].method,'POST');assert.equal(calls[0][0],'/api/v1/withdrawals/'+quote.reference+'/cancel');await assert.rejects(api(async()=>response({status:'processing'})).cancelUndispatchedWithdrawal(quote.reference));});

test('refund breakdown requires terminal status and exact conservation',async()=>{const refund={grossUsdCents:500,refundUsdCents:490,retainedUsdCents:10,retainedKobo:1000};const value={reference:quote.reference,status:'reversed',refund};assert.equal((await api(async()=>response(value)).recoverWithdrawal(id)).refund.refundUsdCents,490);for(const bad of [{...value,status:'processing'},{...value,refund:{...refund,refundUsdCents:500}},{...value,refund:{...refund,retainedKobo:-1}}])await assert.rejects(api(async()=>response(bad)).recoverWithdrawal(id));});

test('availability is read only and never guesses',async()=>{
  const open={available:true,reason:null,availableUsdCents:900,readyAt:null,minimumUsdCents:500,maximumUsdCents:50000};
  for(const bad of [{},{available:'true'},{reason:'invented'},{available:false},{availableUsdCents:null},{availableUsdCents:-1},{available:false,reason:'waiting_period'}])
    await assert.rejects(api(async()=>response(Object.keys(bad).length?{...open,...bad}:{})).withdrawalAvailability());
  const calls=[];const read=await api(async(...args)=>{calls.push(args);return response({...open,available:false,reason:'waiting_period',readyAt:new Date().toISOString()});}).withdrawalAvailability();
  assert.equal(read.reason,'waiting_period');assert.equal(calls[0][0],'/api/v1/withdrawals/availability');assert.equal(calls[0][1],undefined);
});
test('step-up authorization preparation rejects invalid quote or missing receipt',async()=>{
  const a=api();
  // Negative first: expired quote
  await assert.rejects(a.prepareWithdrawalAuthorization({...quote,expiresAt:new Date(0).toISOString()}));
  // Negative: invalid server response reference or missing digest
  await assert.rejects(api(async()=>response({reference:'invalid',digest:'abc'})).prepareWithdrawalAuthorization(quote));
  await assert.rejects(api(async()=>response({reference:quote.reference})).prepareWithdrawalAuthorization(quote));
  // Positive: valid preparation
  const calls=[];
  const prep=await api(async(...args)=>{calls.push(args);return response({reference:quote.reference,digest:'a'.repeat(64),state:'awaiting_authorization'});}).prepareWithdrawalAuthorization(quote);
  assert.equal(prep.reference,quote.reference);
  assert.equal(prep.state,'awaiting_authorization');
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],'/api/v1/withdrawals/authorizations');
  assert.deepEqual(JSON.parse(calls[0][1].body),{requestId:id,quoteId:id,bankAccountId:'bank',amountUsd:5});
});

test('an emailed code needs a valid reference and a complete reply',async()=>{
  let sent=0;await assert.rejects(api(async()=>{sent++;}).emailWithdrawalCode('invalid_ref'));assert.equal(sent,0);
  const good={challengeId:id,sentTo:'o***@example.test',resendAt:Date.now()+60000};
  for(const bad of [{challengeId:'x'},{sentTo:''},{resendAt:'soon'}])await assert.rejects(api(async()=>response({...good,...bad})).emailWithdrawalCode(quote.reference));
  const calls=[];assert.equal((await api(async(...args)=>{calls.push(args);return response(good);}).emailWithdrawalCode(quote.reference)).sentTo,good.sentTo);
  assert.equal(calls[0][0],'/api/v1/financial-authorizations/withdrawals/'+quote.reference+'/challenges');
  await assert.rejects(api(async()=>refusal(429,{message:'Wait before you ask again.'})).emailWithdrawalCode(quote.reference),/Wait before/);
  await assert.rejects(api(async()=>refusal(503,{message:'smtp internal'})).emailWithdrawalCode(quote.reference),/could not send your code/);
});

test('a code is sent once, and a lost reply only reads the saved confirmation',async()=>{
  const none=api(async()=>assert.fail('no request'));
  await assert.rejects(none.confirmFinancialCode('x','123456','owner_authorization'));
  for(const code of ['','12345','1234567','abcdef'])await assert.rejects(none.confirmFinancialCode(id,code,'owner_authorization'));
  const calls=[];const ok=await api(async(...args)=>{calls.push(args);return response(proof);}).confirmFinancialCode(id,'012345','owner_authorization');
  assert.deepEqual({...ok},proof);assert.equal(calls.length,1);assert.deepEqual(JSON.parse(calls[0][1].body),{code:'012345'});
  let reads=0;await assert.rejects(api(async(url,init)=>{if(!init)reads++;return refusal(403,{code:'CODE_REJECTED'});}).confirmFinancialCode(id,'123456','owner_authorization'),/wrong or has expired/);assert.equal(reads,0,'a refused code is not retried');
  const lost=saved=>{const seen=[];return {seen,run:api(async(url,init)=>{seen.push(init?.method??'GET');if(init)throw Error('lost');return response(saved);}).confirmFinancialCode(id,'123456','owner_authorization')};};
  const back=lost({challengeId:id,state:'confirmed',proof});assert.equal((await back.run).signature,'sig_valid');assert.deepEqual(back.seen,['POST','GET']);
  for(const bad of [{challengeId:id,state:'awaiting_confirmation',proof:null},{challengeId:'other',state:'confirmed',proof},...[{version:1},{method:'totp'},{purpose:'independent_review'},{signature:''},{digest:'d'},{environment:'x'}].map(x=>({challengeId:id,state:'confirmed',proof:{...proof,...x}}))])
    await assert.rejects(lost(bad).run);
});

test('a request that was never made is reported as such',async()=>{await assert.rejects(api(async()=>refusal(404)).recoverWithdrawal(id),e=>e.status===404&&/no money was set aside/.test(e.message));});

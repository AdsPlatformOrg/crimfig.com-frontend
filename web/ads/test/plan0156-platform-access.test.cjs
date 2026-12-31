const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),{JSDOM}=require('jsdom');
// React checks for a page when it loads. Without one it uses old browser workarounds that fail on focus.
const blank=new JSDOM('');Object.assign(global,{window:blank.window,document:blank.window.document}); if (!globalThis.navigator) global.navigator = blank.window.navigator; // Node 20 has none.
const React=require('react'),{createRoot}=require('react-dom/client');
const id='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const accounts=[{id,email:'me@example.test',status:'ACTIVE',name:null},{id:other,email:'ada@example.test',status:'ACTIVE',name:'Ada Obi'}];
const overview=(requests=[],grants=[],audit=[])=>({actorId:id,accounts,grants,requests,audit,roles:[{key:'super_admin',label:'Platform Admin',scopes:['auth','ads']}]});
async function mount(fetcher,run){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://ads.example.test/admin/access'}),prior={window:global.window,document:global.document,IS_REACT_ACT_ENVIRONMENT:global.IS_REACT_ACT_ENVIRONMENT};Object.assign(global,{window:dom.window,document:dom.window.document,IS_REACT_ACT_ENVIRONMENT:true});
 const native=tag=>React.forwardRef(({children,variant,scrollLabel,phoneCards,forceMount,onValueChange,...props},ref)=>React.createElement(tag,{...props,ref},children));
 const part=React.createContext(null),Tabs=({value,onValueChange,children})=>React.createElement(part.Provider,{value:{value,onValueChange}},children);
 const TabsTrigger=({value,children})=>{const tabs=React.useContext(part);return React.createElement('button',{onClick:()=>tabs.onValueChange(value)},children);};
 const TabsContent=({value,forceMount,children,...props})=>React.useContext(part).value===value||forceMount?React.createElement('div',props,children):null;
 const Dialog=({open,children})=>open?React.createElement('div',{role:'dialog'},children):null,Bare=({children})=>children??null;
 const Field=({label,hint,children})=>React.createElement('label',null,label,children,hint);
 const {loadSource}=require('./fixtures/ui-components.cjs'),{SearchSelect}=loadSource('components/ui/search-select.tsx'),codeInput=loadSource('../../../shared/ui/code-input/CodeInput.tsx');
 const ui={SearchSelect,Tabs,TabsTrigger,TabsContent,TabsList:native('div'),Dialog,DialogPortal:Bare,DialogOverlay:Bare,DialogPanel:native('div'),DialogTitle:native('h2'),DialogDescription:native('p'),Field,Input:native('input'),Select:native('select'),Button:native('button'),Badge:native('span'),Card:native('div'),CardContent:native('div'),Table:native('table'),TableHeader:native('thead'),TableBody:native('tbody'),TableRow:native('tr'),TableHead:native('th'),TableCell:native('td')};
 const dependencies={'../../../../../shared/ui/code-input/CodeInput':codeInput,'./PlatformAccess.module.css':{default:{}},'./MfaResetRequests':{MfaResetRequests:()=>null},'@/lib/session':{sessionFetch:fetcher},'../ui':ui};
 const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/components/console/PlatformAccessView.tsx'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,URLSearchParams,require: name => name === '@/components/ui/action-feedback' ? require('./fixtures/action-feedback.cjs') : dependencies[name]?? require('./fixtures/dates.cjs')(name) ?? require(name),crypto:require('node:crypto').webcrypto});
 const root=createRoot(document.getElementById('root'));try{await React.act(async()=>root.render(React.createElement(exports.PlatformAccessView)));await run(dom);}finally{await React.act(async()=>root.unmount());Object.assign(global,prior);dom.window.close();}
}
const result=data=>({ok:true,json:async()=>({status:'success',data})});
const change=async(element,value)=>{const props=element[Object.keys(element).find(key=>key.startsWith('__reactProps'))];await React.act(async()=>props.onChange({target:{value}}));};
const older={id:'00000000-0000-4000-8000-000000000009',email:'old@example.test',status:'ACTIVE',name:'Older Person'};
const search=url=>{const text=new URL(url,'https://x.test').searchParams.get('search').toLowerCase();return result([...accounts,older].filter(item=>[item.id,item.email,item.name??''].some(value=>value.toLowerCase().includes(text))));};
const settle=ms=>React.act(async()=>new Promise(done=>setTimeout(done,ms)));
const choose=async text=>{await React.act(async()=>document.querySelector('[role=combobox]').click());await change(document.querySelector('[role=combobox]'),text);await settle(320);await React.act(async()=>document.querySelector('[role=option]').click());};
const enterCode=()=>change(document.querySelector('form input[autocomplete=one-time-code]'),'123456');
const click=text=>React.act(async()=>[...document.querySelectorAll('button')].find(button=>button.textContent===text).click());
test('authority failure shows an honest error and no role-management form',async()=>{
 await mount(async()=>({ok:false}),async()=>{assert.match(document.body.textContent,/unavailable|permission/);assert.equal(document.querySelector('form'),null);});
});
test('requester cannot approve own proposal; a different reviewer needs a six-digit fresh code',async()=>{
 const requests=[{id:'own',target_user_id:other,role_key:'super_admin',scope:'auth',action:'grant',reason:'Owner proposal',requested_by:id,state:'pending',expires_at:'2099-01-01T00:00:00Z'},{id:'other',target_user_id:other,role_key:'super_admin',scope:'auth',action:'grant',reason:'Independent proposal',requested_by:other,state:'pending',expires_at:'2099-01-01T00:00:00Z'}];
 const calls=[];await mount(async(url,options)=>{calls.push({url,options});return result(overview(requests));},async()=>{
  assert.match(document.body.textContent,/different Platform Admin must review your request/);const approve=[...document.querySelectorAll('button')].filter(button=>button.textContent==='Approve');assert.equal(approve.length,1);assert.equal(approve[0].disabled,true);
  const input=document.querySelector('article input');assert.equal(input.autocomplete,'one-time-code');await change(input,'123456');assert.equal(approve[0].disabled,false);assert.equal(calls.some(call=>call.options?.method==='POST'),false,'a full code waits for the button');
  await React.act(async()=>approve[0].click());const sent=calls.find(call=>call.options?.method==='POST');assert.match(sent.url,/other\/decision$/);assert.deepEqual(JSON.parse(sent.options.body),{decision:'approve',code:'123456'});assert.equal(document.querySelector('article input').value,'');
 });
});
test('ambiguous proposal retries retain business identity and clear the MFA field',async()=>{
 const posts=[];await mount(async(url,options)=>{if(options?.method==='POST'){posts.push(JSON.parse(options.body));throw Error('Lost acknowledgement');}return url.includes('/accounts?')?search(url):result(overview());},async dom=>{
  await click('Give access');await choose('ADA@example');const inputs=document.querySelectorAll('form input:not([name=staff-account])');assert.equal([...document.querySelectorAll('form label')].some(label=>/reason/i.test(label.textContent)),false);await change(inputs[1],'123456');
  await React.act(async()=>document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true})));assert.equal(inputs[1].value,'');
  await change(inputs[1],'654321');await React.act(async()=>document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true})));
  assert.equal(posts.length,2);assert.equal(posts[0].requestId,posts[1].requestId);assert.equal(posts[0].targetUserId,other);assert.match(document.body.textContent,/request was not confirmed|Lost acknowledgement/);
 });
});
const grant=(over={})=>({id:'g1',user_id:other,role_key:'super_admin',scope:'ads',state:'active',account_status:'ACTIVE',mfa_enabled:true,expires_at:null,...over});
test('staff, reviews and history show names and emails; the account ID is only in the details dialog',async()=>{
 const request={id:'r1',target_user_id:other,role_key:'super_admin',scope:'auth',action:'grant',reason:'Cover',requested_by:id,state:'approved',approved_by:other,expires_at:'2026-01-01T00:00:00Z'};
 const event={id:'a1',target_user_id:other,role_key:'super_admin',scope:'auth',action:'approved',actor_id:id,approver_id:null,reason:'Cover',created_at:'2026-01-01T00:00:00Z'};
 await mount(async()=>result(overview([request],[grant(),grant({id:'g2',scope:'auth'}),grant({id:'g3',user_id:id,state:'revoked'})],[event])),async()=>{
  const rows=[...document.querySelectorAll('tbody tr')];assert.equal(rows.length,2);assert.match(rows[0].textContent,/Ada Obiada@example.test.*Ads.*Accounts/);assert.match(rows[1].textContent,/me@example.test.*No current access/);
  assert.doesNotMatch(document.body.textContent,/00000000-/);
  await click('History');assert.match(document.body.textContent,/Ada Obi/);assert.match(document.body.textContent,/me@example.test/);assert.doesNotMatch(document.body.textContent,/00000000-/);
  await click('Staff');await click('View details');assert.match(document.querySelector('[role=dialog]').textContent,new RegExp(other));
  await click('Remove access');const form=document.querySelector('form');assert.match(form.textContent,/Ada Obiada@example.test.*Platform Admin · Ads/);assert.equal(form.querySelector('select'),null);
 });
});
test('access can be given to an account outside the loaded list, found by name',async()=>{
 const posts=[];await mount(async(url,options)=>{if(options?.method==='POST'){posts.push(JSON.parse(options.body));return result({});}return url.includes('/accounts?')?search(url):result(overview());},async dom=>{
  await click('Give access');await choose('older');assert.equal(document.querySelector('[role=combobox]').value,'Older Person');assert.match(document.querySelector('form').textContent,/old@example.test/);assert.doesNotMatch(document.querySelector('form').textContent,/00000000-/);
  await React.act(async()=>document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true})));assert.match(document.body.textContent,/Enter the 6 digits/);await enterCode();assert.equal(posts.length,0,'nothing is sent without a code or before the button');
  await React.act(async()=>document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true})));assert.equal(posts[0].targetUserId,older.id);
 });
});
test('typed text that is not a chosen account sends nothing',async()=>{
 const posts=[];await mount(async(url,options)=>{if(options?.method==='POST')posts.push(url);return url.includes('/accounts?')?search(url):result(overview());},async dom=>{
  await click('Give access');await change(document.querySelector('[role=combobox]'),'nobody@example.test');await settle(320);assert.match(document.body.textContent,/No account matches/);
  await React.act(async()=>document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true})));
  assert.equal(posts.length,0);assert.match(document.body.textContent,/Choose an account from the list/);
 });
});
test('an authenticator still in its waiting period says so and sends nothing',async()=>{
 await mount(async url=>result(url.endsWith('/action-confirmations/status')?{authenticator:'waiting',readyFrom:'2099-01-01T00:00:00Z'}:overview()),async()=>{
  assert.match(document.body.textContent,/too new/);assert.match(document.body.textContent,/2099/);
  await click('Give access');assert.equal(document.querySelector('form button[type=submit]').disabled,true);
 });
});
test('the approval time follows the backend, and none is shown when it sends none',async()=>{
 for(const [minutes,text] of [[4320,'within 3 days'],[1440,'within 1 day'],[15,'within 15 minutes'],[undefined,null]])await mount(async(url,options)=>options?.method==='POST'?result({}):url.includes('/accounts?')?search(url):result({...overview(),proposalValidityMinutes:minutes}),async dom=>{
  await click('Give access');const shown=document.querySelector('[role=dialog]').textContent;assert.ok(shown.includes(text?`approve this ${text}. You both need`:'approve this. You both need'),shown);
  await choose('ADA@example');await enterCode();await React.act(async()=>document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true})));
  assert.ok(document.body.textContent.includes(text?`must review it ${text}.`:'must review it.'));
 });
});

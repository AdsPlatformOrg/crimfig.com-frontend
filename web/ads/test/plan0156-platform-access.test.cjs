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
 const ui={SearchSelect,Tabs,TabsTrigger,TabsContent,TabsList:native('div'),Dialog,DialogPortal:Bare,DialogOverlay:Bare,DialogPanel:native('div'),DialogTitle:native('h2'),DialogDescription:native('p'),Field,Input:native('input'),Checkbox:({label,hint,...props})=>React.createElement('label',null,React.createElement('input',{...props,type:'checkbox'}),label,hint),Select:native('select'),Button:native('button'),Badge:native('span'),Card:native('div'),CardContent:native('div'),Table:native('table'),TableHeader:native('thead'),TableBody:native('tbody'),TableRow:native('tr'),TableHead:native('th'),TableCell:native('td')};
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
  await click('Give access');await choose('ADA@example');const inputs=document.querySelectorAll('form input[role=combobox],form input[autocomplete=one-time-code]');assert.equal([...document.querySelectorAll('form label')].some(label=>/reason/i.test(label.textContent)),false);await change(inputs[1],'123456');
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
  const rows=[...document.querySelectorAll('tbody tr')];assert.equal(rows.length,2);assert.match(rows[0].textContent,/Ada Obiada@example.test.*Platform Admin, incomplete.*\+ Manage admin access/);assert.match(rows[1].textContent,/me@example.test.*No current access/);
  assert.doesNotMatch(document.body.textContent,/00000000-/);
  await click('History');assert.match(document.body.textContent,/Ada Obi/);assert.match(document.body.textContent,/me@example.test/);assert.doesNotMatch(document.body.textContent,/00000000-/);
  await click('People');await click('View details');assert.match(document.querySelector('[role=dialog]').textContent,/Has only: Ads, Accounts/);assert.match(document.querySelector('[role=dialog]').textContent,new RegExp(other));
  await click('Remove');const form=document.querySelector('form');assert.match(form.textContent,/Ada Obiada@example.test.*Platform Admin.*removes every Platform Admin page and every Advanced power/);assert.equal(form.querySelector('select'),null);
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
const submit=dom=>React.act(async()=>document.querySelector('form').dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true})));
const tick=async label=>{const box=[...document.querySelectorAll('form label')].find(item=>item.textContent.startsWith(label)).querySelector('input');const props=box[Object.keys(box).find(key=>key.startsWith('__reactProps'))];await React.act(async()=>props.onChange({target:{checked:true}}));};
const full=(over={})=>[grant({...over,id:'f1'}),grant({...over,id:'f2',scope:'billing'}),grant({...over,id:'f3',role_key:'platform_admin',scope:'auth'})];
const sends=(posts,data,computers=[])=>async(url,options)=>{if(options?.method==='POST'){posts.push({url,body:JSON.parse(options.body)});return result({});}return url.includes('/accounts?')?search(url):url.endsWith('/approval-computers')?result({registered:computers}):result(data);};
test('PLAN-0224: Platform Admin is one choice, and an Advanced power is sent only when it is ticked',async()=>{
 for(const advanced of [false,true]){const posts=[];await mount(sends(posts,overview(),[{email:'ada@example.test',state:'registered',usableFrom:null}]),async dom=>{
  await click('Give access');assert.ok([...document.querySelectorAll('input[type=checkbox]')].every(box=>!box.checked),'nothing dangerous is ticked for you');
  assert.deepEqual([...document.querySelectorAll('form option')].map(item=>item.textContent),['Platform Admin']);await choose('ADA@example');
  if(advanced){await tick('Approve withdrawals');assert.match(document.querySelector('form').textContent,/already have a registered computer/);}
  await enterCode();await submit(dom);assert.equal(posts.length,1);const {requestId,...sent}=posts[0].body;assert.match(posts[0].url,/platform-access\/changes$/);
  assert.deepEqual(sent,{targetUserId:other,action:'grant',choices:advanced?['platform_admin','approve_withdrawals']:['platform_admin'],code:'123456'});
 });}
});
test('PLAN-0224: a Platform Admin gets only the ticked power, which ends with their Platform Admin access',async()=>{
 const posts=[],ends='2099-01-01T00:00:00.000Z';await mount(sends(posts,overview([],full({expires_at:ends}))),async dom=>{
  await click('Give access');await choose('ADA@example');await tick('Manage admin access');await enterCode();await submit(dom);
  assert.deepEqual(posts[0].body.choices,['manage_access']);assert.equal(posts[0].body.grantExpiresAt,ends);
 });
});
test('PLAN-0224: other roles are still one saved row, and the whole-service parts are not offered alone',async()=>{
 const posts=[],data=overview();data.roles=[...data.roles,{key:'platform_admin',label:'Platform Admin (Accounts pages)',scopes:['auth']},{key:'ads_reviewer',label:'Ads Reviewer',scopes:['ads']}];
 await mount(sends(posts,data),async dom=>{
  await click('Give access');assert.deepEqual([...document.querySelectorAll('form option')].map(item=>item.textContent),['Platform Admin','Ads Reviewer']);
  await change(document.querySelector('form select'),'ads_reviewer');assert.equal(document.querySelectorAll('input[type=checkbox]').length,0);await choose('ADA@example');await enterCode();await submit(dom);
  assert.match(posts[0].url,/\/proposals$/);assert.equal(posts[0].body.roleKey,'ads_reviewer');assert.equal(posts[0].body.scope,'ads');assert.equal(posts[0].body.action,'grant');
 });
});
test('PLAN-0224: one card and one code for a whole request, with Advanced powers explained',async()=>{
 const row=(key,role_key,scope,over={})=>({id:key,group_id:'group',choices:['platform_admin','approve_withdrawals'],target_user_id:other,role_key,scope,action:'grant',reason:'No reason asked',requested_by:other,state:'pending',expires_at:'2099-01-01T00:00:00Z',...over});
 const rows=over=>[row('a','super_admin','ads',over),row('b','super_admin','billing',over),row('c','platform_admin','auth',over),row('d','super_admin','auth_finance',over)];
 const posts=[];await mount(sends(posts,overview(rows())),async()=>{
  assert.match(document.body.textContent,/Needs review \(1\)/);assert.equal(document.querySelectorAll('article').length,1);assert.match(document.querySelector('article').textContent,/Give Platform Admin \+ Approve withdrawals.*cannot be called back/);
  await change(document.querySelector('article input'),'123456');await click('Approve');assert.match(posts[0].url,/changes\/group\/decision$/);
 });
 await mount(sends([],overview(rows({target_user_id:id}))),async()=>{assert.match(document.body.textContent,/cannot approve access for yourself/);assert.ok(![...document.querySelectorAll('article button')].some(button=>button.textContent==='Approve'));});
 await mount(sends([],overview(rows({state:'approved',approved_by:id,decided_at:'2026-01-01T00:00:00Z'}))),async()=>{await click('History');assert.equal(document.querySelectorAll('tbody tr').length,1);});
});
test('PLAN-0224: the second admin is warned when completing access switches on withdrawals',async()=>{
 const request={id:'a',group_id:'group',choices:['platform_admin'],target_user_id:other,role_key:'super_admin',scope:'billing',action:'grant',reason:'No reason asked',requested_by:other,state:'pending',expires_at:'2099-01-01T00:00:00Z'},approver=grant({id:'f4',scope:'auth_finance'});
 for(const [grants,warned] of [[[grant(),approver],true],[[grant(),grant({id:'f2',scope:'billing'}),approver],false],[[grant()],false]])await mount(sends([],overview([request],grants)),async()=>assert.equal(/also lets them approve withdrawals/.test(document.querySelector('article').textContent),warned));
});
test('PLAN-0224: removing one Advanced power sends only that power',async()=>{
 const posts=[];await mount(sends(posts,overview([],[...full(),grant({id:'f4',scope:'auth_finance'})])),async dom=>{
  assert.match(document.querySelector('tbody').textContent,/Platform Admin\+ Approve withdrawals/);await click('View details');
  await React.act(async()=>document.querySelector('[aria-label="Remove Approve withdrawals"]').click());assert.match(document.querySelector('form').textContent,/rewards will stop/);await enterCode();await submit(dom);
  const {requestId,...sent}=posts[0].body;assert.deepEqual(sent,{targetUserId:other,action:'revoke',choices:['approve_withdrawals'],code:'123456'});
 });
});
test('PLAN-0224: someone without Manage admin access is told what is missing',async()=>{
 await mount(async()=>({ok:false,status:403}),async()=>{assert.match(document.body.textContent,/needs Manage admin access/);assert.equal(document.querySelector('form'),null);});
});

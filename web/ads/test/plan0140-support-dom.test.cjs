const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');const ts=require('typescript');const React=require('react');const {JSDOM}=require('jsdom');
function load(file,deps={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText,{exports,require:n=>deps[n]??require(n),window:global.window,navigator:{clipboard:{writeText:async text=>{copied.push(text);}}},crypto:require('node:crypto').webcrypto,URLSearchParams,setTimeout,clearTimeout});return exports;}
async function fixture(run,url='https://ads.example.test/support'){const dom=new JSDOM('<div id="root"></div>',{url});const old={window:global.window,document:global.document,act:global.IS_REACT_ACT_ENVIRONMENT};global.window=dom.window;global.document=dom.window.document;global.IS_REACT_ACT_ENVIRONMENT=true;const {createRoot}=require('react-dom/client');const root=createRoot(document.getElementById('root'));try{await run(root,document.getElementById('root'),dom.window);}finally{await React.act(()=>root.unmount());global.window=old.window;global.document=old.document;global.IS_REACT_ACT_ENVIRONMENT=old.act;dom.window.close();}}
const copied=[];
const TICKET='11111111-1111-4111-8111-111111111111',OTHER='22222222-2222-4222-8222-222222222222';
const response=(data,status=200)=>({ok:status<400,status,json:async()=>({data})});
const SupportCenter=()=>load(path.resolve(__dirname,'../../../shared/ui/support/SupportCenter.tsx'),{'./SupportCenter.module.css':{default:{}}}).SupportCenter;
/** Follows the address the way the app's router does. */
const component=()=>{const Center=SupportCenter();return props=>{const [path,setPath]=React.useState(window.location.pathname);React.useEffect(()=>{const sync=()=>setPath(window.location.pathname);const {history}=window;for(const name of ['pushState','replaceState']){const change=history[name].bind(history);history[name]=(...given)=>{change(...given);sync();};}window.addEventListener('popstate',sync);},[]);return React.createElement(Center,{...props,path});};};
async function input(win,node,value){await React.act(()=>{const setter=Object.getOwnPropertyDescriptor(node.tagName==='TEXTAREA'?win.HTMLTextAreaElement.prototype:win.HTMLInputElement.prototype,'value').set;setter.call(node,value);node.dispatchEvent(new win.Event('input',{bubbles:true}));node.dispatchEvent(new win.Event('change',{bubbles:true}));});}
test('support validates before writes, retains draft on failure and reuses retry key',async()=>fixture(async(root,el,win)=>{
 const writes=[];let fail=true;const request=async(url,init)=>{if(init?.method==='POST'){writes.push(JSON.parse(init.body));return fail?response(null,503):response({id:TICKET,ticket_number:'#01'});}return url.includes('/'+TICKET)&&!url.includes('?')?response({id:TICKET,ticket_number:'#01',subject:'A problem',status:'open',updated_at:new Date().toISOString(),messages:[]}):response([]);};
 await React.act(()=>root.render(React.createElement(component(),{request})));const form=el.querySelector('form');await React.act(()=>form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true})));assert.equal(writes.length,0);assert.match(el.textContent,/at least 3/);
 await input(win,el.querySelector('#support-subject'),'A problem');await input(win,el.querySelector('#support-body'),'Please help with this issue.');await React.act(()=>form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true})));assert.equal(writes.length,1);assert.equal(el.querySelector('#support-body').value,'Please help with this issue.');assert.match(form.querySelector('[role="alert"]').textContent,/What you wrote is still here/);
 fail=false;await React.act(()=>form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true})));assert.equal(writes[0].requestId,writes[1].requestId);assert.match(el.querySelector('article [role="status"]').textContent,/Thank you, we have your message\. We will look into it and email you as soon as we reply\. Your number is #01\./);
}));
test('support admin separates public reply and private note controls',async()=>fixture(async(root,el)=>{await React.act(()=>root.render(React.createElement(component(),{admin:true,request:async()=>response([])})));assert.match(el.textContent,/They never see private notes/);assert.ok([...el.querySelectorAll('label')].some(x=>x.textContent.startsWith('Category')));assert.doesNotMatch(el.textContent,/New request/);assert.doesNotMatch(el.textContent,/in progress|waiting on user/);}));
test('support displays active support@crimfig.com email and honors defaultCategory without fake data',async()=>fixture(async(root,el,win)=>{
 const writes=[];const request=async(url,init)=>{if(init?.method==='POST'){writes.push(JSON.parse(init.body));return response({id:OTHER,ticket_number:'#0000002'});}return url.includes('/'+OTHER)?response({id:OTHER,ticket_number:'#0000002',subject:'Payout help',category:'billing',status:'open',updated_at:new Date().toISOString(),messages:[]}):response([]);};
 await React.act(()=>root.render(React.createElement(component(),{request,defaultCategory:'billing'})));
 const mailLink=el.querySelector('a[href="mailto:support@crimfig.com"]');assert.ok(mailLink);assert.equal(mailLink.textContent,'support@crimfig.com');
 const select=el.querySelector('select');assert.equal(select.value,'billing');
 await input(win,el.querySelector('#support-subject'),'Payout help');await input(win,el.querySelector('#support-body'),'Please verify my payout reference.');
 await React.act(()=>el.querySelector('form').dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true})));
 assert.equal(writes.length,1);assert.equal(writes[0].category,'billing');
}));
test('billing, auth, and ads support wiring removes mock tickets and exposes support@crimfig.com',()=>{
 const billingHub=fs.readFileSync(path.resolve(__dirname,'../../billing/src/components/console/BillingSupportHub.tsx'),'utf8');
 assert.doesNotMatch(billingHub,/BIL-202610-001/);assert.match(billingHub,/SupportCenter/);assert.match(billingHub,/defaultCategory="billing"/);
 const billingNext=fs.readFileSync(path.resolve(__dirname,'../../billing/next.config.ts'),'utf8');
 assert.match(billingNext,/\/api\/v1\/auth\/:path\*/);
 const authShell=fs.readFileSync(path.resolve(__dirname,'../../auth/src/components/AuthConsoleShell.tsx'),'utf8');
 assert.match(authShell,/href:\s*'\/support'/);
 for (const rel of ['../src/components/landing/LandingFooter.tsx','../../auth/src/components/landing/LandingFooter.tsx','../../billing/src/components/landing/LandingFooter.tsx']){
  const footer=fs.readFileSync(path.resolve(__dirname,rel),'utf8');
  assert.match(footer,/mailto:support@crimfig\.com/,rel);
 }
});
test('opening a support request acknowledges only displayed customer messages', async () => fixture(async (root, el, win) => {
 const ticket = { id: TICKET, ticket_number: '#02', subject: 'Need help', category: 'technical', status: 'open', priority: 'normal', updated_at: new Date().toISOString() };
 const messages = [
  { id: 'customer', body: 'Need help', created_at: ticket.updated_at },
  { id: 'staff', body: 'Staff reply', created_at: ticket.updated_at, is_staff_reply: true },
 ];
 const receipts = [];
 let refreshed = 0;
 win.addEventListener('crimfig:support-read', () => refreshed++);
 const request = async (url, init) => {
  if (init?.method === 'POST') {
   receipts.push({ url, body: JSON.parse(init.body) });
   return response({ read: true });
  }
  return url.endsWith('/' + TICKET) ? response({ ...ticket, messages }) : response([ticket]);
 };
 await React.act(() => root.render(React.createElement(component(), { admin: true, request })));
 assert.equal(receipts.length, 0);
 const row = el.querySelector(`a[href="/admin/support/${TICKET}"]`);
 assert.ok(row);
 await React.act(() => row.click());
 assert.deepEqual(receipts, [{
  url: '/api/v1/auth/support/admin/tickets/' + TICKET + '/read',
  body: { messageIds: ['customer'] },
 }]);
 assert.equal(refreshed, 1);
}, 'https://ads.example.test/admin/support'));

const row = (id, number) => ({ id, ticket_number: number, subject: `Request ${number}`, category: 'technical', status: 'open', priority: 'normal', updated_at: new Date().toISOString(), messages: [] });
const service = (statuses = {}) => {
 const sent = [];
 const request = async (url, init) => {
  sent.push(`${init?.method ?? 'GET'} ${url}`);
  const id = /\/tickets\/([^/?]+)/.exec(url)?.[1];
  if (!id) return response([row(TICKET, '#01'), row(OTHER, '#02')]);
  return statuses[id] ? response(null, statuses[id]) : response(row(id, id === TICKET ? '#01' : '#02'));
 };
 return { request, sent };
};
const settle = () => React.act(() => new Promise(done => setTimeout(done, 20)));
const showPage = async (root, props) => { await React.act(() => root.render(React.createElement(component(), props))); await settle(); };

test('a link to one request opens it, moves to its heading and changes nothing', async () => fixture(async (root, el, win) => {
 const { request, sent } = service();
 await showPage(root, { request });
 assert.match(win.document.activeElement.textContent, /#01\s+Request #01/);
 assert.equal(win.document.activeElement.tagName, 'H2');
 assert.ok(sent.every(call => call.startsWith('GET ')));
 const button = [...el.querySelectorAll('button')].find(node => node.textContent === 'Copy link');
 await React.act(() => button.click()); await settle();
 assert.deepEqual(copied, [`https://ads.example.test/support/${TICKET}`]);
 assert.match(el.textContent, /Link copied/);
}, `https://ads.example.test/support/${TICKET}?workspace=promoter`));

test('opening a request adds one Back step, and Back returns to its row in the list', async () => fixture(async (root, el, win) => {
 await showPage(root, { request: service().request });
 const before = win.history.length;
 const link = el.querySelector(`a[href="/support/${OTHER}"]`);
 await React.act(() => link.click()); await settle();
 assert.equal(win.location.pathname + win.location.search, `/support/${OTHER}?workspace=promoter`);
 assert.equal(win.history.length, before + 1);
 assert.equal(win.document.activeElement.tagName, 'H2');
 assert.match(win.document.activeElement.textContent, /Request #02/);
 await React.act(() => link.click());
 assert.equal(win.history.length, before + 1, 'a second click on the open request adds no step');
 await React.act(() => new Promise(done => { win.addEventListener('popstate', () => done(), { once: true }); win.history.back(); })); await settle();
 assert.equal(win.location.pathname, '/support');
 assert.equal(win.document.activeElement.getAttribute('href'), `/support/${OTHER}`);
 assert.match(el.textContent, /Choose a request/);
}, 'https://ads.example.test/support?workspace=promoter'));

test('links in old emails still open the same request', async () => fixture(async (root, el, win) => {
 const before = win.history.length;
 await showPage(root, { request: service().request, admin: true });
 assert.equal(win.location.href, `https://ads.example.test/admin/support/${TICKET}`);
 assert.equal(win.history.length, before);
 assert.equal(win.document.activeElement.tagName, 'H2');
 assert.match(win.document.activeElement.textContent, /Request #01/);
}, `https://ads.example.test/admin/support?ticket=${TICKET}`));

for (const [name, id, status, words] of [
 ['an unknown request, or another person\'s', TICKET, 404, /could not find this request/],
 ['a request without permission', TICKET, 403, /do not have access to this request/],
 ['a broken link', 'not-a-request', 0, /could not find this request/],
 ['a service failure', TICKET, 503, /could not open this request.*Try again/],
]) test(`${name} gets a plain message`, async () => fixture(async (root, el, win) => {
 const { request, sent } = service({ [TICKET]: status });
 await showPage(root, { request });
 assert.match(el.textContent, words);
 assert.equal(win.document.activeElement.tagName, 'H2');
 if (!status) assert.equal(sent.some(call => call.includes('not-a-request')), false);
}, `https://ads.example.test/support/${id}`));

test('customers and staff each read the status in their own words', async () => {
 const list = ['open', 'in_progress', 'waiting_on_user', 'resolved', 'closed'].map((status, i) => ({ ...row(TICKET.slice(0, -1) + i, `#0${i}`), status }));
 const shown = el => [...el.querySelectorAll('a[data-ticket] strong + span')].map(node => node.textContent);
 await fixture(async (root, el) => {
  await showPage(root, { request: async () => response(list) });
  assert.deepEqual(shown(el), ['Waiting for us', 'Waiting for us', 'We replied', 'Solved', 'Solved']);
  assert.match(el.textContent, /Never send passwords, codes or card details/);
 });
 await fixture(async (root, el) => {
  await showPage(root, { request: async () => response(list), admin: true });
  assert.deepEqual(shown(el), ['New', 'In progress', 'Waiting for customer', 'Solved', 'Closed']);
 }, 'https://ads.example.test/admin/support');
});

test('a reply being written stays with its own request', async () => fixture(async (root, el, win) => {
 await showPage(root, { request: service().request });
 const go = async id => { await React.act(() => el.querySelector(`a[href="/support/${id}"]`).click()); await settle(); };
 const box = () => el.querySelector('article textarea');
 await go(TICKET); await input(win, box(), 'Only for the first request');
 await go(OTHER); assert.equal(box().value, '');
 await go(TICKET); assert.equal(box().value, 'Only for the first request');
}));

test('a refused message says what to do, and a failed list never looks empty', async () => {
 await fixture(async (root, el, win) => {
  await showPage(root, { request: async (url, init) => init?.method === 'POST' ? response(null, 403) : response([]) });
  await input(win, el.querySelector('#support-subject'), 'A problem'); await input(win, el.querySelector('#support-body'), 'Please help with this issue.');
  await React.act(() => el.querySelector('form').dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true })));
  assert.match(el.querySelector('form [role="alert"]').textContent, /confirmed your email/);
  assert.equal(el.querySelector('#support-body').value, 'Please help with this issue.');
 });
 await fixture(async (root, el) => {
  await showPage(root, { request: async () => response(null, 503) });
  assert.match(el.textContent, /could not load the requests/);
  assert.doesNotMatch(el.textContent, /no requests yet/);
 });
});

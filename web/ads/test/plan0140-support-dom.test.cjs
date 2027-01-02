const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');const ts=require('typescript');const React=require('react');const {JSDOM}=require('jsdom');
function load(file,deps={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText,{exports,require:n=>deps[n]??require(n),window:global.window,process:{env:{}},navigator:{clipboard:{writeText:async text=>{copied.push(text);}}},crypto:require('node:crypto').webcrypto,URLSearchParams,setTimeout,clearTimeout});return exports;}
async function fixture(run,url='https://ads.example.test/support'){const dom=new JSDOM('<div id="root"></div>',{url});const old={window:global.window,document:global.document,act:global.IS_REACT_ACT_ENVIRONMENT};global.window=dom.window;global.document=dom.window.document;global.IS_REACT_ACT_ENVIRONMENT=true;const {createRoot}=require('react-dom/client');const root=createRoot(document.getElementById('root'));try{await run(root,document.getElementById('root'),dom.window);}finally{await React.act(()=>root.unmount());global.window=old.window;global.document=old.document;global.IS_REACT_ACT_ENVIRONMENT=old.act;dom.window.close();}}
const copied=[];
const TICKET='11111111-1111-4111-8111-111111111111',OTHER='22222222-2222-4222-8222-222222222222';
const response=(data,status=200)=>({ok:status<400,status,json:async()=>({data})});
const shared=file=>path.resolve(__dirname,'../../../shared/ui',file);
const help=()=>load(shared('help/HelpAnswers.tsx'),{'../origins':{ecosystemOrigin:app=>`https://${app}.example.test`},'./answers':load(shared('help/answers.ts')),'./HelpAnswers.module.css':{default:{}}});
const SupportCenter=()=>load(shared('support/SupportCenter.tsx'),{'./SupportCenter.module.css':{default:{}},'../help/HelpAnswers':help(),'./support-about':load(shared('support/support-about.ts'))}).SupportCenter;
/** Follows the address the way the app's router does. */
const component=()=>{const Center=SupportCenter();return props=>{const [path,setPath]=React.useState(window.location.pathname);React.useEffect(()=>{const sync=()=>setPath(window.location.pathname);const {history}=window;for(const name of ['pushState','replaceState']){const change=history[name].bind(history);history[name]=(...given)=>{change(...given);sync();};}window.addEventListener('popstate',sync);},[]);return React.createElement(Center,{...props,path});};};
async function input(win,node,value){await React.act(()=>{const setter=Object.getOwnPropertyDescriptor(node.tagName==='TEXTAREA'?win.HTMLTextAreaElement.prototype:win.HTMLInputElement.prototype,'value').set;setter.call(node,value);node.dispatchEvent(new win.Event('input',{bubbles:true}));node.dispatchEvent(new win.Event('change',{bubbles:true}));});}
test('support validates before writes, retains draft on failure and reuses retry key',async()=>fixture(async(root,el,win)=>{
 const writes=[];let fail=true;const request=async(url,init)=>{if(init?.method==='POST'){writes.push(JSON.parse(init.body));return fail?response(null,503):response({id:TICKET,ticket_number:'#01'});}return url.includes('/'+TICKET)&&!url.includes('?')?response({id:TICKET,ticket_number:'#01',subject:'A problem',status:'open',updated_at:new Date().toISOString(),messages:[]}):response([]);};
 await React.act(()=>root.render(React.createElement(component(),{request})));const form=el.querySelector('form');await React.act(()=>form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true})));assert.equal(writes.length,0);assert.match(el.textContent,/at least 10/);
 await input(win,el.querySelector('#support-body'),'Please help with this issue.');await React.act(()=>form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true})));assert.equal(writes.length,1);assert.equal(el.querySelector('#support-body').value,'Please help with this issue.');assert.match(form.querySelector('[role="alert"]').textContent,/What you wrote is still here/);
 fail=false;await React.act(()=>form.dispatchEvent(new win.Event('submit',{bubbles:true,cancelable:true})));assert.equal(writes[0].requestId,writes[1].requestId);assert.match(el.querySelector('article [role="status"]').textContent,/Thank you, we have your message\. We will look into it and email you as soon as we reply\. Your number is #01\./);
}));
test('support admin separates public reply and private note controls',async()=>fixture(async(root,el)=>{await React.act(()=>root.render(React.createElement(component(),{admin:true,request:async()=>response([])})));assert.match(el.textContent,/They never see private notes/);assert.ok([...el.querySelectorAll('label')].some(x=>x.textContent.startsWith('Topic')));assert.doesNotMatch(el.textContent,/Send us a message/);assert.doesNotMatch(el.textContent,/in progress|waiting on user/);}));
test('support displays active support@crimfig.com email and honors defaultCategory without fake data',async()=>fixture(async(root,el,win)=>{
 const writes=[];const request=async(url,init)=>{if(init?.method==='POST'){writes.push(JSON.parse(init.body));return response({id:OTHER,ticket_number:'#0000002'});}return url.includes('/'+OTHER)?response({id:OTHER,ticket_number:'#0000002',subject:'Payout help',category:'billing',status:'open',updated_at:new Date().toISOString(),messages:[]}):response([]);};
 await React.act(()=>root.render(React.createElement(component(),{request,defaultCategory:'billing'})));
 const mailLink=el.querySelector('a[href="mailto:support@crimfig.com"]');assert.ok(mailLink);assert.equal(mailLink.textContent,'support@crimfig.com');
 const select=el.querySelector('select');assert.equal(select.value,'billing');
 await input(win,el.querySelector('#support-body'),'Please verify my payout reference.');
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
 assert.match(el.textContent, /Find an answer/);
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
  await showPage(root, { request: async (url, init) => init?.method === 'POST' ? { ...response(null, 409), json: async () => ({ code: 'SUPPORT_LIMIT' }) } : response([]) });
  await input(win, el.querySelector('#support-body'), 'Please help with this issue.');
  await React.act(() => el.querySelector('form').dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true })));
  assert.match(el.querySelector('form [role="alert"]').textContent, /Confirm your email to send more/);
  assert.equal(el.querySelector('#support-body').value, 'Please help with this issue.');
 });
 await fixture(async (root, el) => {
  await showPage(root, { request: async () => response(null, 503) });
  assert.match(el.textContent, /could not load the requests/);
  assert.doesNotMatch(el.textContent, /no requests yet/);
 });
});

const button = (el, words) => [...el.querySelectorAll('button')].find(node => node.textContent === words);
const press = async (el, words) => { await React.act(() => button(el, words).click()); await settle(); };
const desk = (change = {}, answers = {}) => {
 const sent = [];
 const ticket = { ...row(TICKET, '#01'), customer_name: 'Ada Obi', customer_email: 'a•••@example.test', email_updates: true, waiting_since: new Date(Date.now() - 3 * 36e5).toISOString(), assigned_to_staff_id: null,
  messages: [{ id: 'first', body: 'Hello', created_at: new Date().toISOString() }, { id: 'newest', body: 'Any news?', created_at: new Date().toISOString() }], ...change };
 const request = async (url, init) => {
  const body = init?.body ? JSON.parse(init.body) : undefined;
  if (!url.endsWith('/read')) sent.push({ url, method: init?.method ?? 'GET', body });
  for (const [end, answer] of Object.entries(answers)) if (url.endsWith(end) && init?.method) return answer;
  if (url.endsWith('/staff')) return response([{ id: OTHER, name: 'Sam' }]);
  if (url.endsWith('/' + TICKET) && !init?.method) return response(ticket);
  return init?.method && !url.endsWith('/search') ? response({ id: TICKET, ticket_number: '#01', email_updates: change.email_updates }) : response([ticket]);
 };
 return { request, sent };
};
const ADMIN = 'https://ads.example.test/admin/support';

test('a private note keeps its own text and can never be sent as a reply', async () => fixture(async (root, el, win) => {
 const { request, sent } = desk();
 await showPage(root, { request, admin: true });
 const box = () => el.querySelector('article textarea');
 await press(el, 'Private note'); await input(win, box(), 'Looks like fraud');
 assert.equal(button(el, 'Send reply'), undefined); assert.equal(button(el, 'Send and mark solved'), undefined);
 await press(el, 'Reply'); assert.equal(box().value, '');
 await press(el, 'Private note'); assert.equal(box().value, 'Looks like fraud');
 await press(el, 'Save private note');
 const { body } = sent.find(call => call.url.endsWith('/replies'));
 assert.equal(body.internal, true); assert.equal(body.solve, undefined);
 assert.ok(button(el, 'Send reply'), 'goes back to Reply after saving');
}, `${ADMIN}/${TICKET}`));

test('send and mark solved names the newest message, and a refusal keeps the text', async () => fixture(async (root, el, win) => {
 const { request, sent } = desk({}, { '/replies': { ...response(null, 409), json: async () => ({ code: 'SUPPORT_NEW_MESSAGE' }) } });
 await showPage(root, { request, admin: true });
 await input(win, el.querySelector('article textarea'), 'It is fixed'); await press(el, 'Send and mark solved');
 const { body } = sent.find(call => call.url.endsWith('/replies'));
 assert.equal(body.solve, true); assert.equal(body.lastSeenMessageId, 'newest'); assert.equal(body.internal, false);
 assert.match(el.querySelector('article [role="alert"]').textContent, /customer has written again/);
 assert.equal(el.querySelector('article textarea').value, 'It is fixed');
 assert.equal(sent.at(-1).method, 'GET', 'shows the new message');
}, `${ADMIN}/${TICKET}`));

test('staff see who waits and how long, and take or give a request by name', async () => fixture(async (root, el, win) => {
 const { request, sent } = desk({ email_updates: false });
 await showPage(root, { request, admin: true });
 assert.match(sent[0].url, /queue=needs_reply/);
 assert.match(el.querySelector('a[data-ticket]').textContent, /Ada Obi.*Waiting 3 hours/);
 assert.match(el.textContent, /has not confirmed their email/);
 await press(el, 'Take this');
 assert.deepEqual(sent.find(call => call.method === 'PATCH').body, { take: true });
 const who = [...el.querySelectorAll('article select')].find(node => node.textContent.includes('Sam'));
 await React.act(() => { who.value = OTHER; who.dispatchEvent(new win.Event('change', { bubbles: true })); });
 await press(el, 'Save changes');
 assert.deepEqual(sent.filter(call => call.method === 'PATCH').at(-1).body, { assignedTo: OTHER });
}, `${ADMIN}/${TICKET}`));

test('a searched email address stays out of every address', async () => fixture(async (root, el, win) => {
 const { request, sent } = desk();
 await showPage(root, { request, admin: true });
 const before = sent.length;
 await input(win, el.querySelector('input[type="search"]'), 'ada@example.test'); await settle();
 assert.equal(sent.length, before, 'typing alone does not search');
 await press(el, 'Search');
 assert.deepEqual(sent.at(-1).body, { offset: '0', text: 'ada@example.test' });
 assert.ok(sent.every(call => !call.url.includes('ada')) && !win.location.href.includes('ada'));
 await press(el, 'Clear search'); assert.match(sent.at(-1).url, /queue=needs_reply/);
}, ADMIN));

test('a customer can solve, write again on a solved request, but not on a closed one', async () => {
 const at = `https://ads.example.test/support/${TICKET}`;
 await fixture(async (root, el) => {
  const { request, sent } = desk();
  await showPage(root, { request }); await press(el, 'This is solved');
  assert.deepEqual(sent.find(call => call.method === 'POST').body, {});
  assert.match(el.querySelector('article [role="status"].undefined, article form [role="status"]').textContent, /Marked as solved/);
 }, at);
 await fixture(async (root, el) => {
  await showPage(root, { request: desk({ status: 'resolved' }).request });
  assert.match(el.textContent, /Write here to open it again/); assert.ok(el.querySelector('article textarea')); assert.equal(button(el, 'This is solved'), undefined);
 }, at);
 await fixture(async (root, el) => {
  await showPage(root, { request: desk({ status: 'closed' }).request });
  assert.match(el.textContent, /This request is closed/); assert.equal(el.querySelector('article textarea'), null);
 }, at);
});

test('someone with an unconfirmed email is asked to come back, not promised an email', async () => fixture(async (root, el, win) => {
 await showPage(root, { request: desk({ email_updates: false }).request });
 await input(win, el.querySelector('#support-body'), 'The email did not arrive.');
 await press(el, 'Send message');
 const note = el.querySelector('article [role="status"]').textContent;
 assert.match(note, /Please come back here to read our reply/); assert.doesNotMatch(note, /email you/);
}));
test('a problem page fills in the form, and the item goes with the message once', async () => fixture(async (root, el, win) => {
 const writes = [];
 const request = async (url, init) => { if (init?.method === 'POST') { writes.push(JSON.parse(init.body)); return response({ id: TICKET, ticket_number: '#01' }); } return /tickets\/1/.test(url) ? response({ ...row(TICKET, '#01'), about: { kind: 'campaign', name: 'Rainy sale' } }) : response([]); };
 await showPage(root, { request, app: 'ads' });
 assert.equal(el.querySelector('select').value, 'campaign_moderation');
 assert.match(el.querySelector('form').textContent, /About the campaign you came from/);
 assert.equal(win.document.activeElement.textContent.trim(), 'Send us a message');
 await input(win, el.querySelector('#support-body'), 'My campaign was suspended and I do not know why.');
 await React.act(() => el.querySelector('form').dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }))); await settle();
 assert.equal(writes[0].about, `campaign:${OTHER}`); assert.equal(writes[0].app, 'ads'); assert.equal(writes[0].subject, 'My campaign was suspended and I do not know why.');
 assert.match(el.querySelector('article').textContent, /About the campaign: Rainy sale/);
 assert.equal(win.location.search, '?workspace=advertiser', 'the item leaves the address');
}, `https://ads.example.test/support?workspace=advertiser&about=campaign:${OTHER}`));
test('the item can be removed before sending', async () => fixture(async (root, el, win) => {
 const writes = [];
 await showPage(root, { request: async (url, init) => { if (init?.method === 'POST') writes.push(JSON.parse(init.body)); return response(init ? { id: TICKET, ticket_number: '#01' } : []); } });
 await React.act(() => [...el.querySelectorAll('button')].find(node => node.textContent === 'Remove').click());
 assert.doesNotMatch(el.textContent, /you came from/); assert.equal(win.location.search, '');
 await input(win, el.querySelector('#support-body'), 'Something else went wrong.');
 await React.act(() => el.querySelector('form').dispatchEvent(new win.Event('submit', { bubbles: true, cancelable: true }))); await settle();
 assert.equal('about' in writes[0], false);
}, `https://ads.example.test/support?about=slot:${OTHER}`));
test('Help & Support shows our newest reply first, then the answers, the form and the messages', async () => fixture(async (root, el) => {
 const waiting = { ...row(TICKET, '#01'), status: 'waiting_on_user' };
 await showPage(root, { request: async () => response([waiting, { ...row(OTHER, '#02'), status: 'waiting_on_user' }]) });
 assert.match(el.textContent, /We replied to you\. Request #01 and 1 more below\./);
 const order = [...el.querySelectorAll('h1, h2')].map(node => node.textContent.trim());
 assert.deepEqual(order, ['Help & Support', 'Common questions', 'Send us a message', 'Your messages']);
 await React.act(() => el.querySelector(`a[href="/support/${TICKET}"]`).click()); await settle();
 assert.equal(el.querySelector('input[type="search"]'), null, 'an open message shows alone');
 assert.ok([...el.querySelectorAll('a')].some(node => node.textContent === 'Back to Help & Support'));
}));

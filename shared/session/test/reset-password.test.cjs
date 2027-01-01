const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const app=path.resolve(__dirname,'../../../web/auth/src');
/** Renders the real reset page with a small stand-in for React, and records every request it sends. */
function mount({token='reset-token',status=200}={}){
 let cursor=0,tree;const slots=[],sent=[];
 const react={createElement:(type,props,...children)=>({type,props:props||{},children}),Suspense:'Suspense',useState(value){const i=cursor++;if(!(i in slots))slots[i]=value;return [slots[i],next=>{slots[i]=next;}];}};
 const custom={react,'next/navigation':{useSearchParams:()=>new URLSearchParams({token})},'@/lib/config':{getApiUrl:url=>url},'../../../../../shared/ui/localization/LocalizationProvider':{useLanguage:()=>({locale:'en'})}};
 const cache={};
 function load(file){
  if(cache[file])return cache[file];const exports=cache[file]={};
  const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
  vm.runInNewContext(source,{exports,React:react,URL,URLSearchParams,Response,fetch:async(url,init)=>{sent.push({url,body:JSON.parse(init.body)});return Response.json({message:'ok'},{status});},require:name=>{
   if(name in custom)return custom[name];
   const target=name.startsWith('@/')?path.join(app,name.slice(2)):path.resolve(path.dirname(file),name);
   return fs.existsSync(target+'.ts')?load(target+'.ts'):new Proxy({},{get:(_t,key)=>String(key)});
  }});
  return exports;
 }
 const page=load(path.join(app,'app/reset-password/page.tsx')).default(),Content=(function find(node){if(node.type==='Suspense')return node.children[0].type;for(const child of node.children)if(child?.children){const hit=find(child);if(hit)return hit;}})(page);
 const nodes=()=>{const out=[];(function visit(node){if(Array.isArray(node))return node.forEach(visit);if(!node||typeof node!=='object')return;out.push(node);visit(node.children);})(tree);return out;};
 const text=node=>typeof node==='string'?node:Array.isArray(node)?node.map(text).join(''):node?.children?text(node.children):'';
 const render=()=>{cursor=0;tree=Content();};render();
 return {sent,copy:load(path.join(app,'lib/auth-copy.ts')).getAuthEntryCopy('en'),link:href=>nodes().find(node=>node.props.href===href),byId:id=>nodes().find(node=>node.props.id===id),text,
  alert:()=>text(nodes().find(node=>node.type==='Alert')),
  async submit(password,confirm=password){for(const [id,value] of [['new-password',password],['confirm-new-password',confirm]]){nodes().find(node=>node.props.id===id).props.onChange({target:{value}});render();}await nodes().find(node=>node.type==='form').props.onSubmit({preventDefault(){}});render();}};
}
test('the reset page states the full password rules beside the field',()=>{
 const page=mount(),input=page.byId('new-password');
 assert.equal(page.text(page.byId(input.props['aria-describedby'])),page.copy.passwordGuidance);
 for(const rule of [/8 characters/,/uppercase/,/lowercase/,/number/,/special character/])assert.match(page.copy.passwordGuidance,rule);
});
test('a weak or mismatched password names the problem and sends nothing',async()=>{
 for(const [password,needs] of [['Abcde1!','length'],['Ab1!'+'x'.repeat(125),'tooLong'],['abcdefg1!','upper'],['ABCDEFG1!','lower'],['Abcdefgh!','number'],['Abcdefgh1','special']]){
  const page=mount();await page.submit(password);
  assert.equal(page.alert(),page.copy.passwordNeeds.replace('{list}',page.copy.passwordRequirements[needs]));assert.equal(page.sent.length,0);
 }
 const page=mount();await page.submit('Abcdef1!','Abcdef1?');assert.match(page.alert(),/do not match/);assert.equal(page.sent.length,0);
});
test('a password that meets every rule is sent exactly as typed',async()=>{
 const page=mount();await page.submit(' Exact1! ');
 assert.deepEqual(page.sent,[{url:'/api/v1/auth/reset-password',body:{token:'reset-token',newPassword:' Exact1! '}}]);
});
test('a missing or refused link offers a new one instead of the form',async()=>{
 const missing=mount({token:''});assert.equal(missing.byId('new-password'),undefined);assert.match(missing.alert(),/new one/);assert.ok(missing.link('/forgot-password'));
 const refused=mount({status:400});await refused.submit('Abcdef1!');assert.equal(refused.byId('new-password'),undefined);assert.ok(refused.link('/forgot-password'));
});
test('a busy or broken service keeps the form and what was typed',async()=>{
 for(const [status,words] of [[429,/Too many/],[500,/could not change/]]){const page=mount({status});await page.submit('Abcdef1!');assert.match(page.alert(),words);assert.equal(page.byId('new-password').props.value,'Abcdef1!');}
});

'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { withBrowserRefreshLock } from '@crimfig/session';
import { LanguagePicker } from '../../../../shared/ui/localization/LanguagePicker';
import { useLanguage } from '../../../../shared/ui/localization/LocalizationProvider';
import { publishedLocales } from '../../../../shared/ui/localization/locale';
import { getAuthEntryCopy } from '../lib/auth-copy';
import { getApiUrl } from '../lib/config';
import { loginDestination } from '../lib/login-return';
import { saveMfaChallenge } from '../lib/mfa';
import { openSignupSuccess } from '../lib/signup-success';
import { clearRefusedGoogleAdCookies } from '../lib/google-ad-choice';
import { AuthEntryError, authEntryLink, authEntryResponse, missingPasswordRequirements } from '../lib/auth-entry';
import { AuthBrandHeader } from './AuthBrandHeader';
import { AlreadySignedIn } from './AlreadySignedIn';
import { AuthHelpLink } from './AuthHelpLink';
import { PasswordField } from './PasswordField';
import { Alert } from './ui/alert';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
type FieldErrors={email?:string;password?:string;news?:string};
export function AuthEntryForm({mode}:{mode:'login'|'signup'}){
 const { locale } = useLanguage();
 const copy = getAuthEntryCopy(locale);
 const signup=mode==='signup',busy=useRef(false);
 // Nothing is chosen for the person, so a yes is always their own.
 const [news,setNews]=useState<boolean|null>(null);
 const [email,setEmail]=useState(''),[password,setPassword]=useState('');
 const [visible,setVisible]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[created,setCreated]=useState(false),[search,setSearch]=useState('');
 const [fieldErrors,setFieldErrors]=useState<FieldErrors>({});
 const form=useRef<HTMLFormElement>(null),focusProblem=useRef(false);
 const alive=useRef(true);
 useEffect(()=>{alive.current=true;setSearch(window.location.search);clearRefusedGoogleAdCookies();return()=>{alive.current=false;};},[]);
 // Move to the first field with a problem once it is enabled again.
 useEffect(()=>{if(loading||!focusProblem.current)return;focusProblem.current=false;form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();},[loading,fieldErrors]);
 function showFieldErrors(errors:FieldErrors){focusProblem.current=true;setFieldErrors(errors);}
 function checkFields():FieldErrors{
  const errors:FieldErrors={},address=email.trim();
  if(!address)errors.email=copy.emailMissing;
  else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))errors.email=copy.emailInvalid;
  if(!password)errors.password=signup?copy.newPasswordMissing:copy.passwordMissing;
  else if(signup){
   const missing=missingPasswordRequirements(password);
   if(missing.length)errors.password=copy.passwordNeeds.replace('{list}',missing.map(item=>copy.passwordRequirements[item]).join('; '));
  }
  if(signup&&news===null)errors.news=copy.news.missing;
  return errors;
 }
 async function submit(event:React.FormEvent){
  event.preventDefault();if(busy.current)return;setVisible(false);setError('');
  const errors=checkFields();
  if(errors.email||errors.password||errors.news){showFieldErrors(errors);return;}
  setFieldErrors({});busy.current=true;setLoading(true);
  try{
   const request=()=>fetch(getApiUrl(`/api/v1/auth/${mode}`),{method:'POST',credentials:'include',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),password,...(signup?{emailNews:news}:{})})});
   const response=signup?await request():await withBrowserRefreshLock(window.location.origin,request);
   const data=await authEntryResponse(response);if(!alive.current)return;
   if(signup){if(typeof data.userId!=='string'||!data.userId)throw new AuthEntryError('unconfirmed');setPassword('');
    // The message shows here only when this browser cannot hand over to the success page.
    if(!openSignupSuccess(window.location.search,locale))setCreated(true);return;}
   const params=new URLSearchParams(window.location.search);
   if(data.requiresMfa===true){saveMfaChallenge(data.mfaChallengeToken,data.signInMethods);window.location.assign(authEntryLink('/login',window.location.search).replace('/login','/mfa-challenge'));}
   else {if(data.requiresMfa!==false||typeof data.accessToken!=='string'||!data.accessToken)throw new AuthEntryError('unconfirmed');window.location.assign(loginDestination(params));}
  }catch(problem){
   if(!alive.current)return;
   if(!(problem instanceof AuthEntryError))setError(copy.genericError);
   else if(problem.problem==='exists')showFieldErrors({email:copy.problems.exists});
   else setError(copy.problems[problem.problem]);
  }
  finally{busy.current=false;if(alive.current){setVisible(false);setLoading(false);}}
 }
 const prefix=signup?'signup':'login';
 return <main className="auth-entry" data-theme="light"><Card className="auth-entry-card">
  {publishedLocales.length > 1 && <LanguagePicker publishedOnly />}
  <AuthBrandHeader appearance="light" title={signup?copy.signUpTitle:copy.signInTitle} subtitle={signup?copy.signUpSubtitle:copy.signInSubtitle}/>
  {!signup&&<AlreadySignedIn/>}
  {created?<div><Alert variant="success">{copy.accountCreated}</Alert><Button asChild variant="secondary"><Link href={authEntryLink('/login',search)}>{copy.backToSignIn}</Link></Button></div>:<form ref={form} onSubmit={submit} aria-busy={loading} noValidate>
   <div><label htmlFor={`${prefix}-email`}>{copy.emailLabel}</label>
    <Input id={`${prefix}-email`} type="email" autoComplete="email" required value={email} onChange={event=>{setEmail(event.target.value);setFieldErrors(current=>({...current,email:undefined}));}} aria-invalid={fieldErrors.email?true:undefined} aria-describedby={fieldErrors.email?`${prefix}-email-error`:undefined} disabled={loading}/>
    {fieldErrors.email&&<p id={`${prefix}-email-error`} className="auth-entry-error" role="alert">{fieldErrors.email}</p>}
   </div>
   <div><div className="auth-entry-label"><label htmlFor={`${prefix}-password`}>{copy.passwordLabel}</label>{!signup&&<Link href={authEntryLink('/forgot-password',search)}>{copy.forgotPassword}</Link>}</div>
    <PasswordField id={`${prefix}-password`} visible={visible} onToggle={()=>setVisible(value=>!value)} value={password} onChange={event=>{setPassword(event.target.value);setFieldErrors(current=>({...current,password:undefined}));}} required autoComplete={signup?'new-password':'current-password'} aria-invalid={fieldErrors.password?true:undefined} aria-describedby={fieldErrors.password?`${prefix}-password-error`:signup?'signup-password-help':undefined} disabled={loading}/>
    {fieldErrors.password?<p id={`${prefix}-password-error`} className="auth-entry-error" role="alert">{fieldErrors.password}</p>:signup&&<p id="signup-password-help" className="auth-entry-help">{copy.passwordGuidance}</p>}
   </div>
   {signup&&<fieldset className="auth-entry-news" aria-describedby={`signup-news-note${fieldErrors.news?' signup-news-error':''}`}>
    <legend>{copy.news.question}</legend>
    <p id="signup-news-note" className="auth-entry-help">{copy.news.note}</p>
    <div>{([[true,copy.news.yes],[false,copy.news.no]] as const).map(([value,label])=><label key={label}>
     <input type="radio" name="signup-news" required checked={news===value} onChange={()=>{setNews(value);setFieldErrors(current=>({...current,news:undefined}));}} aria-invalid={fieldErrors.news?true:undefined} disabled={loading}/>{label}
    </label>)}</div>
    {fieldErrors.news&&<p id="signup-news-error" className="auth-entry-error" role="alert">{fieldErrors.news}</p>}
   </fieldset>}
   {error&&<Alert variant="destructive">{error}</Alert>}
   <Button type="submit" loading={loading} disabled={loading}>{loading?(signup?copy.creatingAccountButton:copy.signingInButton):(signup?copy.createAccountButton:copy.signInButton)}</Button>
  </form>}
  <p className="auth-entry-footer">{signup?copy.alreadyHaveAccount:copy.newToCrimFig} <Link href={authEntryLink(signup?'/login':'/signup',search)}>{signup?copy.signInButton:copy.createAccountButton}</Link></p>
  <AuthHelpLink/>
 </Card></main>;
}

import { safeExplicitLoginReturnUrl } from './login-return';
import { supportedLocale } from '../../../../shared/ui/localization/locale';
export type PasswordRequirement='length'|'tooLong'|'upper'|'lower'|'number'|'special';
/** Lists what a new password still needs. Keep in step with SignupDto in the backend. */
export function missingPasswordRequirements(value:string):PasswordRequirement[]{
 const missing:PasswordRequirement[]=[];
 if(value.length<8)missing.push('length');
 if(value.length>128)missing.push('tooLong');
 if(!/[A-Z]/.test(value))missing.push('upper');
 if(!/[a-z]/.test(value))missing.push('lower');
 if(!/\d/.test(value))missing.push('number');
 if(!/[\W_]/.test(value))missing.push('special');
 return missing;
}
export function signupPasswordValid(value:string){return missingPasswordRequirements(value).length===0;}
export function authEntryLink(path:'/login'|'/signup'|'/forgot-password',search:string){
 const source=new URLSearchParams(search),target=new URLSearchParams();
 for(const key of ['client_id','redirect_uri','response_type','scope','state','code_challenge','code_challenge_method','prompt']){const value=source.get(key);if(value)target.set(key,value);}
 const locale=supportedLocale(source.get('lang'));if(locale)target.set('lang',locale);
 const safe=safeExplicitLoginReturnUrl(source.get('return_to'));if(safe)target.set('return_to',safe);
 return path+(target.size?'?'+target.toString():'');
}
export type AuthEntryProblem='credentials'|'suspended'|'exists'|'rejected'|'limited'|'unavailable'|'unconfirmed';
/** Carries a known problem code. The form chooses the words, so service messages are never shown. */
export class AuthEntryError extends Error{
 constructor(readonly problem:AuthEntryProblem){super('Auth request failed: '+problem);this.name='AuthEntryError';}
}
function responseProblem(status:number,message:unknown):AuthEntryProblem{
 if(status===429)return 'limited';
 if(status===401)return message==='Account suspended. Contact support.'?'suspended':'credentials';
 if(status===409)return 'exists';
 return status>=500?'unavailable':'rejected';
}
export async function authEntryResponse(response:Response){
 let data:any=null;try{data=await response.json();}catch{/* An unreadable body is handled below. */}
 if(!response.ok)throw new AuthEntryError(responseProblem(response.status,data?.message));
 if(!data||typeof data!=='object'||Array.isArray(data))throw new AuthEntryError('unconfirmed');
 return data;
}

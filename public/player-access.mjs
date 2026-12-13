const legacyAccessPattern=/(?:^|#mesa=)([\da-f-]{36})\.([\da-f]{40}|[\da-f]{64})$/i;
const compactAccessPattern=/(?:^|#mesa=)FORJA-([A-Za-z0-9_-]{48}|[A-Za-z0-9_-]{64})$/;

function hexToBytes(hex){
 const bytes=new Uint8Array(hex.length/2);
 for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(hex.slice(i*2,i*2+2),16);
 return bytes;
}
function bytesToHex(bytes){
 let out='';
 for(let i=0;i<bytes.length;i++)out+=bytes[i].toString(16).padStart(2,'0');
 return out;
}
function bytesToBase64Url(bytes){
 let bin='';
 for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);
 return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function base64UrlToBytes(str){
 const pad=str.length%4?'='.repeat(4-(str.length%4)):'';
 const bin=atob(str.replace(/-/g,'+').replace(/_/g,'/')+pad);
 const bytes=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 return bytes;
}

export function encodeAccessCode(id,key){
 const cleanId=String(id||'').replace(/-/g,'').toLowerCase();
 const cleanKey=String(key||'').toLowerCase();
 if(!/^[a-f0-9]{32}$/.test(cleanId)||!/^([a-f0-9]{40}|[a-f0-9]{64})$/.test(cleanKey))return id+'.'+key;
 return 'FORJA-'+bytesToBase64Url(hexToBytes(cleanId+cleanKey));
}

export function decodeAccessCode(raw){
 const cleaned=String(raw||'').replace(/\s+/g,'');
 const legacy=legacyAccessPattern.exec(cleaned);
 if(legacy)return {id:legacy[1].toLowerCase(),key:legacy[2].toLowerCase()};
 const compact=compactAccessPattern.exec(cleaned);
 if(!compact)return null;
 try{
  const hex=bytesToHex(base64UrlToBytes(compact[1]));
  if(hex.length!==72&&hex.length!==96)return null;
  const u=hex.slice(0,32);
  const id=u.slice(0,8)+'-'+u.slice(8,12)+'-'+u.slice(12,16)+'-'+u.slice(16,20)+'-'+u.slice(20);
  return {id,key:hex.slice(32)};
 }catch{return null;}
}

export function createAccessStorage(storage=()=>globalThis.localStorage){
 const memory=new Map();
 return {
  read(key){try{const value=storage().getItem(key);if(value!==null)return JSON.parse(value);}catch{}return memory.get(key)??null;},
  write(key,value){memory.set(key,value);try{storage().setItem(key,JSON.stringify(value));return true;}catch{return false;}},
  remove(key){memory.delete(key);try{storage().removeItem(key);}catch{}}
 };
}

// A public invitation never supersedes a previously authenticated player.
export async function restoreCampaignIdentity(access,{request,post,read,write,makeKey}={}){
 let row;
 try{
  row=await request('/'+access.id+'/session',{},access).then(r=>r.json());
  if(row.key)return {row,access:{id:access.id,key:row.key}};
 }catch(error){if(![401,403,404].includes(error.status))throw error;}
 if(!access.key)throw new Error('Não foi possível recuperar sua identificação. Use o código privado do jogador ou peça ao mestre para recuperar seu acesso à ficha.');
 row=await request('/'+access.id,{},access).then(r=>r.json());
 if(row.role!=='guest')return {row,access};
 const keys=read('forja.memberKeys')||{},saved=read('forja.campaigns')?.[access.id];
 keys[access.id]??=/^[a-f0-9]{64}$/.test(saved?.key||'')?saved.key:makeKey();
 write('forja.memberKeys',keys);
 row=await post('/'+access.id+'/join',{key:keys[access.id]},access);
 return {row,access:{id:access.id,key:row.key}};
}

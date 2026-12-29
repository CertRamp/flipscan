// Count distinct public listing URLs, not repeated references to the same listing.
export function listingKey(raw){
 if(typeof raw!=="string")return null;
 try{
  const u=new URL(raw);
  if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return null;
  u.hash="";
  for(const key of [...u.searchParams.keys()]){
   if(/^(utm_.+|fbclid|gclid|msclkid)$/i.test(key))u.searchParams.delete(key);
  }
  u.searchParams.sort();
  if(u.pathname.length>1)u.pathname=u.pathname.replace(/\/+$/,"");
  return u.toString();
 }catch{return null;}
}
export function validateMarketRange(low,high,sources){
 const unique=new Map();
 for(const s of Array.isArray(sources)?sources:[]){
  if(!s||s.match!=="exact"||s.currency!=="EUR"||!Number.isFinite(s.price)||s.price<=0||!["sold","offered"].includes(s.status))continue;
  const key=listingKey(s.url);
  if(!key)continue;
  const previous=unique.get(key);
  // Conflicting prices for the same listing are not reliable evidence.
  if(!previous)unique.set(key,{source:s,price:s.price,conflict:false});
  else if(previous.price!==s.price)previous.conflict=true;
 }
 const evidence=[...unique.values()].filter(x=>!x.conflict).map(x=>x.source);
 if(!Number.isFinite(low)||!Number.isFinite(high)||low<=0||high<low)return {low:null,high:null,evidence};
 if(evidence.length<2)return {low:null,high:null,evidence};
 const prices=evidence.map(s=>s.price);
 if(low<Math.min(...prices)||high>Math.max(...prices))return {low:null,high:null,evidence};
 return {low,high,evidence};
}

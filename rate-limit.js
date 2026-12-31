export function createRateLimiter({limit=20,windowMs=3600000,maxKeys=1000,now=Date.now}={}) {
 const hits=new Map();
 return {allow(key){
  const t=now();
  for(const [k,v] of hits) if(v.at(-1)<=t-windowMs) hits.delete(k);
  const h=hits.get(key)||[];
  if(h.length>=limit)return false;
  if(!hits.has(key)&&hits.size>=maxKeys)return false;
  h.push(t);hits.set(key,h);return true;
 }};
}

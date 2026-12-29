export function validateMarketRange(low,high,sources){
 const evidence=sources.filter(s=>s.match==="exact"&&s.currency==="EUR"&&Number.isFinite(s.price)&&s.price>0&&["sold","offered"].includes(s.status));
 if(!Number.isFinite(low)||!Number.isFinite(high)||low<=0||high<low)return {low:null,high:null,evidence};
 if(evidence.length<2)return {low:null,high:null,evidence};
 const prices=evidence.map(s=>s.price);
 if(low<Math.min(...prices)||high>Math.max(...prices))return {low:null,high:null,evidence};
 return {low,high,evidence};
}

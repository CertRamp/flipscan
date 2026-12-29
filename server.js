import express from "express";
import dotenv from "dotenv";
dotenv.config();
const app=express();
app.set("trust proxy",1);
app.get("/healthz",(req,res)=>res.send("ok"));
app.use((req,res,next)=>{
 res.set("X-Content-Type-Options","nosniff");
 res.set("Referrer-Policy","no-referrer");
 if(!process.env.APP_PASSWORD) return res.status(503).send('Passwortschutz nicht konfiguriert.');
 const auth=req.headers.authorization||"";
 let pass=""; try{pass=Buffer.from(auth.split(" ")[1]||"","base64").toString().split(":").slice(1).join(":")}catch{}
 if(pass!==process.env.APP_PASSWORD){res.set("WWW-Authenticate",'Basic realm="FlipScan"');return res.sendStatus(401)} next();
});
const hits=new Map();
app.use("/api", (req,res,next)=>{const k=req.ip, now=Date.now(); const h=(hits.get(k)||[]).filter(t=>t>now-3600000); if(h.length>=20)return res.status(429).json({error:"Scanlimit erreicht (20 pro Stunde)."}); h.push(now);hits.set(k,h);if(hits.size>1000)hits.clear();next();});
app.use(express.json({limit:"12mb"}));
app.use(express.static("public"));
function validateMarketRange(low,high,sources){
 const evidence=sources.filter(s=>s.match==="exact"&&s.currency==="EUR"&&Number.isFinite(s.price)&&s.price>0&&["sold","offered"].includes(s.status));
 if(!Number.isFinite(low)||!Number.isFinite(high)||low<=0||high<low)return {low:null,high:null,evidence};
 if(evidence.length<2)return {low:null,high:null,evidence};
 const prices=evidence.map(s=>s.price);
 if(low<Math.min(...prices)||high>Math.max(...prices))return {low:null,high:null,evidence};
 return {low,high,evidence};
}
app.post("/api/analyze",async(req,res)=>{
 try{
  if(!process.env.OPENAI_API_KEY) return res.status(503).json({error:"OPENAI_API_KEY fehlt auf dem Server."});
  const {image,images,price,fees=13,extra=5,target=5}=req.body||{};
  const photos=Array.isArray(images)?images:(image?[image]:[]);
  if(![price,fees,extra,target].every(v=>Number.isFinite(Number(v))&&Number(v)>=0)||Number(fees)>=100)return res.status(400).json({error:"Ungültige Eingaben."});
  if(photos.length<1||photos.length>3||!photos.every(x=>typeof x==="string"&&x.length<=4000000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x))) return res.status(400).json({error:"Bitte 1 bis 3 gültige JPEG-, PNG- oder WebP-Bilder auswählen."});
  const prompt=`Analysiere diesen Flohmarktgegenstand auf Deutsch. Es können bis zu drei Fotos desselben Gegenstands sein. Nutze alle Bilder gemeinsam für die Identifikation; unterscheide Vorderseite, Rückseite, Modellnummer und Detailaufnahme nur wenn sichtbar. Widersprüche oder nicht lesbare Details offen benennen. Angebotspreis: ${Number(price)} EUR (vom Nutzer eingegeben, nicht aus dem Foto ableiten). Identifiziere Marke, Modell, Alter nur soweit sichtbar. Keine erfundenen Fakten. Nutze Websuche für Vergleichspreise. Unterscheide exakt identische Produkte, Varianten und Jahrgänge. Nur öffentlich auffindbare, konkrete Quellen mit tatsächlicher URL; keine erfundenen Links oder Preise. Wenn keine konkrete Quelle gefunden wird, leeres sources-Array. Keine reine KI-Schätzung als Marktpreis. In jedem Quellentitel Preis und Währung sowie Status (angeboten/verkauft/unbekannt) und Übereinstimmung (exakt/ähnlich/unbekannt) angeben, soweit belegt. Pro Quelle strukturierte Felder: price (Zahl oder null), currency (ISO-Code oder null), status (sold/offered/unknown), match (exact/similar/unknown). Nur direkt belegte Angaben; bei Zweifeln null bzw. unknown. Bei unbekanntem Status nicht als verkauft darstellen. Unterscheide aktive Angebote von nachweislich verkauften Artikeln. Nenne ausdrücklich, welche Preisbasis vorliegt; keine Behauptung eines abgeschlossenen Verkaufs ohne Beleg. Schätze einen plausiblen Wiederverkaufsbereich in EUR, nur bei ausreichend belastbarer Evidenz als beide Zahlen, sonst beide null. Keine Preisableitung allein aus ähnlichen Jahrgängen. In basis konkrete Evidenz, Angebotsstatus und Grenzen erklären. Nenne Quellen-URLs nur wenn tatsächlich gefunden; pro Quelle Titel mit Preis, Währung, Status (verkauft/angeboten/unbekannt) und Übereinstimmung (exakt/ähnlich), soweit belegt. Echtheit nicht als verifiziert ausgeben. Antworte ausschließlich als JSON mit Feldern: name,category,era,confidence (0-100 Identifikationssicherheit),condition (array),risks (array),market_low (number|null),market_high (number|null),basis (string),sources (array von {title,url,price,currency,status,match}),verdict (green/yellow/red),summary (string), followup (string|null): genau eine konkrete deutsche Bitte um ein zusätzliches Foto desselben Gegenstands, wenn Identität, Modell oder Zustand unklar sind; sonst null. Keine personenbezogenen Daten erfragen.`;
  const r=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4.1",tools:[{type:"web_search_preview"}],text:{format:{type:"json_schema",name:"flipscan_result",strict:true,schema:{type:"object",additionalProperties:false,properties:{name:{type:"string"},category:{type:"string"},era:{type:"string"},confidence:{type:"number"},condition:{type:"array",items:{type:"string"}},risks:{type:"array",items:{type:"string"}},market_low:{type:["number","null"]},market_high:{type:["number","null"]},basis:{type:"string"},sources:{type:"array",items:{type:"object",additionalProperties:false,properties:{title:{type:"string"},url:{type:"string"},price:{type:["number","null"]},currency:{type:["string","null"]},status:{type:"string",enum:["sold","offered","unknown"]},match:{type:"string",enum:["exact","similar","unknown"]}},required:["title","url","price","currency","status","match"]}},verdict:{type:"string",enum:["green","yellow","red"]},summary:{type:"string"},followup:{type:["string","null"]}},required:["name","category","era","confidence","condition","risks","market_low","market_high","basis","sources","verdict","summary","followup"]}}},input:[{role:"user",content:[{type:"input_text",text:prompt},...photos.map(image_url=>({type:"input_image",image_url,detail:"auto"}))]}]})});
  const d=await r.json();
  if(!r.ok) return res.status(502).json({error:"Der Analysedienst ist vorübergehend nicht verfügbar. Bitte später erneut versuchen."});
  const out=d.output?.filter(x=>x.type==="message").flatMap(x=>x.content||[]).find(x=>x.type==="output_text");
  if(d.status==="incomplete"||!out?.text)return res.status(502).json({error:"Die Analyse konnte nicht vollständig abgeschlossen werden. Bitte erneut versuchen."});
  let parsed;try{parsed=JSON.parse(out.text);}catch{return res.status(502).json({error:"Die KI-Antwort konnte nicht verarbeitet werden. Bitte erneut versuchen."});}
  if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))return res.status(502).json({error:"Ungültiges Analyseergebnis."});
  if(parsed.followup!==null)parsed.followup=String(parsed.followup).trim().slice(0,350)||null;
  parsed.confidence=Math.max(0,Math.min(100,Number(parsed.confidence)||0));
  parsed.sources=(Array.isArray(parsed.sources)?parsed.sources:[]).filter(s=>{try{const u=new URL(s.url);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&typeof s.title==="string"&&s.title.trim().length>0}catch{return false}}).slice(0,10);
  const low=parsed.market_low,high=parsed.market_high;
  const checked=validateMarketRange(low,high,parsed.sources);
  parsed.market_low=checked.low;parsed.market_high=checked.high;
  if(checked.low===null)parsed.basis="Keine ausreichend gestützte Marktspanne: mindestens zwei vom Modell als exakt und in EUR belegte Vergleichspreise mit bekanntem Status erforderlich; die Spanne muss innerhalb dieser Preise liegen. Quellen und Angaben sind nicht unabhängig verifiziert.";
  const valid=parsed.market_low!==null;
  const marketLow=parsed.market_low,marketHigh=parsed.market_high;
  const f=Number(fees)/100,c=Number(extra),t=Number(target),p=Number(price);
  const profit=v=>Math.round((v*(1-f)-c-p)*100)/100;
  const max=v=>Math.max(0,Math.floor((v*(1-f)-c-t)*100)/100);
  const margin=valid?{low:profit(marketLow),high:profit(marketHigh),maxLow:max(marketLow),maxHigh:max(marketHigh)}:null;
  const score=valid?Math.max(0,Math.min(100,Math.round((parsed.confidence||0)*.35+Math.min(100,checked.evidence.length*20)*.25+(margin.low>=t?100:margin.high<0?10:50)*.4))):null;
  res.json({...parsed,margin,score,price:p});
 }catch(e){console.error("FlipScan analysis failed:",e.name);if(!res.headersSent)res.status(500).json({error:"Die Analyse ist fehlgeschlagen. Bitte erneut versuchen."});}
});
if(!process.env.OPENAI_API_KEY) console.warn("Warnung: OPENAI_API_KEY fehlt");
app.listen(process.env.PORT||3000,()=>console.log("FlipScan bereit"));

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
app.post("/api/analyze",async(req,res)=>{
 try{
  if(!process.env.OPENAI_API_KEY) return res.status(503).json({error:"OPENAI_API_KEY fehlt auf dem Server."});
  const {image,price,fees=13,extra=5,target=5}=req.body;
  if(![price,fees,extra,target].every(v=>Number.isFinite(Number(v))&&Number(v)>=0)||Number(fees)>=100)return res.status(400).json({error:"Ungültige Eingaben."});
  if(!/^data:image\/(jpeg|png|webp);base64,/.test(image||"")) return res.status(400).json({error:"Bitte ein JPEG-, PNG- oder WebP-Bild auswählen."});
  const prompt=`Analysiere diesen Flohmarktgegenstand auf Deutsch. Angebotspreis: ${Number(price)} EUR (vom Nutzer eingegeben, nicht aus dem Foto ableiten). Identifiziere Marke, Modell, Alter nur soweit sichtbar. Keine erfundenen Fakten. Nutze Websuche für Vergleichspreise. Unterscheide exakt identische Produkte, Varianten und Jahrgänge. Nur öffentlich auffindbare, konkrete Quellen mit tatsächlicher URL; keine erfundenen Links oder Preise. Wenn keine konkrete Quelle gefunden wird, leeres sources-Array. Keine reine KI-Schätzung als Marktpreis. Unterscheide Angebote von verkauften Artikeln. Schätze einen plausiblen Wiederverkaufsbereich in EUR, nur bei ausreichend belastbarer Evidenz als beide Zahlen, sonst beide null. Keine Preisableitung allein aus ähnlichen Jahrgängen. In basis konkrete Evidenz, Angebotsstatus und Grenzen erklären. Nenne Quellen-URLs nur wenn tatsächlich gefunden; pro Quelle Titel mit Preis, Währung, Status (verkauft/angeboten/unbekannt) und Übereinstimmung (exakt/ähnlich), soweit belegt. Echtheit nicht als verifiziert ausgeben. Antworte ausschließlich als JSON mit Feldern: name,category,era,confidence (0-100 Identifikationssicherheit),condition (array),risks (array),market_low (number|null),market_high (number|null),basis (string),sources (array von {title,url}),verdict (green/yellow/red),summary (string).`;
  const r=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4.1",tools:[{type:"web_search_preview"}],text:{format:{type:"json_schema",name:"flipscan_result",strict:true,schema:{type:"object",additionalProperties:false,properties:{name:{type:"string"},category:{type:"string"},era:{type:"string"},confidence:{type:"number"},condition:{type:"array",items:{type:"string"}},risks:{type:"array",items:{type:"string"}},market_low:{type:["number","null"]},market_high:{type:["number","null"]},basis:{type:"string"},sources:{type:"array",items:{type:"object",additionalProperties:false,properties:{title:{type:"string"},url:{type:"string"}},required:["title","url"]}},verdict:{type:"string",enum:["green","yellow","red"]},summary:{type:"string"}},required:["name","category","era","confidence","condition","risks","market_low","market_high","basis","sources","verdict","summary"]}}},input:[{role:"user",content:[{type:"input_text",text:prompt},{type:"input_image",image_url:image,detail:"auto"}]}]})});
  const d=await r.json();
  if(!r.ok) return res.status(502).json({error:d.error?.message||"KI-Anfrage fehlgeschlagen"});
  const out=d.output?.filter(x=>x.type==="message").flatMap(x=>x.content).find(x=>x.type==="output_text");
  const parsed=JSON.parse(out.text);
  const low=parsed.market_low,high=parsed.market_high;
  if(!parsed.sources?.length||!Number.isFinite(low)||!Number.isFinite(high)||low<0||high<low){parsed.market_low=null;parsed.market_high=null;}
  const valid=parsed.market_low!==null;
  const f=Number(fees)/100,c=Number(extra),t=Number(target),p=Number(price);
  const profit=v=>Math.round((v*(1-f)-c-p)*100)/100;
  const max=v=>Math.max(0,Math.floor((v*(1-f)-c-t)*100)/100);
  const margin=valid?{low:profit(low),high:profit(high),maxLow:max(low),maxHigh:max(high)}:null;
  const score=valid?Math.max(0,Math.min(100,Math.round((parsed.confidence||0)*.35+Math.min(100,parsed.sources.length*20)*.25+(margin.low>=t?100:margin.high<0?10:50)*.4))):null;
  res.json({...parsed,margin,score,price:p});
 }catch(e){res.status(500).json({error:"Analyse fehlgeschlagen: "+e.message});}
});
if(!process.env.OPENAI_API_KEY) console.warn("Warnung: OPENAI_API_KEY fehlt");
app.listen(process.env.PORT||3000,()=>console.log("FlipScan bereit"));

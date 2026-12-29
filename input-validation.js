const limits={price:1000000,fees:99.99,extra:1000000,target:1000000};
export function parseInputs(body={}){
 const values={price:body.price,fees:body.fees??13,extra:body.extra??5,target:body.target??5};
 const result={};
 for(const [key,value] of Object.entries(values)){
  if(typeof value!=="number"&&typeof value!=="string")return null;
  if(typeof value==="string"&&!/^\d+(?:\.\d{1,2})?$/.test(value.trim()))return null;
  const n=Number(value);
  if(!Number.isFinite(n)||n<0||n>limits[key]||Math.round(n*100)!==n*100&&Math.abs(Math.round(n*100)-n*100)>1e-8)return null;
  result[key]=n;
 }
 return result;
}
export function validPhoto(data){
 if(typeof data!=="string"||data.length>4000000)return false;
 const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
 if(!m)return false;
 const b=Buffer.from(m[2],"base64");
 if(b.toString("base64")!==m[2])return false;
 if(m[1]==="jpeg")return b.length>=12&&b[0]===255&&b[1]===216&&b[2]===255;
 if(m[1]==="png")return b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 return b.length>=16&&b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP";
}

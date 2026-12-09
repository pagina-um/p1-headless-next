/** Node route helpers for individual passwordless audience access. */
import { ACCESS_ADMIN, accessConfigured, accessEnabled, accessHash, getAccessUser, randomHex, registerAccessUser, accessRate, saveAccessChallenge, consumeAccessChallenge, claimAccessNotification, finishAccessNotification, cleanExpiredAccessRecords, listStoredAccessUsers, changeStoredAccess, type AccessIdentity, type AccessUser } from "./audiencias-access-store";
import { AudienciasLoginError, requireAudienciasOrigin } from "./audiencias-login";
const CHALLENGE_TTL=600;

export function requireAccessConfig() {
  if(!accessEnabled()||!accessConfigured())throw new AudienciasLoginError("O serviço de acessos individuais ainda não está configurado.",503);
}
export async function accessBody(request:Request) {
  requireAudienciasOrigin(request);
  if(request.headers.get("content-type")?.split(";")[0].trim()!=="application/json"||!request.body)throw new AudienciasLoginError("Pedido inválido.",400);
  const length=request.headers.get("content-length");
  if(length&&(!/^\d+$/.test(length)||Number(length)>2048))throw new AudienciasLoginError("Pedido demasiado extenso.",413);
  const reader=request.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
  let body="",size=0;
  const deadline=Date.now()+5000;
  try{
    while(true){
      const remaining=deadline-Date.now();
      if(remaining<=0)throw new AudienciasLoginError("Pedido demasiado demorado.",408);
      let timer:ReturnType<typeof setTimeout>|undefined;
      const part=await Promise.race([reader.read(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new AudienciasLoginError("Pedido demasiado demorado.",408)),remaining);})]).finally(()=>{if(timer)clearTimeout(timer);});
      if(part.done)break;
      size+=part.value.byteLength;
      if(size>2048)throw new AudienciasLoginError("Pedido demasiado extenso.",413);
      body+=decoder.decode(part.value,{stream:true});
    }
    const result=JSON.parse(body+decoder.decode());
    if(!result||typeof result!=="object"||Array.isArray(result))throw new Error("Invalid body");
    return result as Record<string,unknown>;
  }catch(error){
    await reader.cancel().catch(()=>undefined);
    if(error instanceof AudienciasLoginError)throw error;
    throw new AudienciasLoginError("Pedido inválido.",400);
  }finally{reader.releaseLock();}
}
async function rate(key:string,limit:number,seconds:number) {
  if(await accessRate(key,seconds)>limit)throw new AudienciasLoginError("Demasiadas tentativas. Tenta novamente mais tarde.",429);
}
async function requestIP(request:Request) {
  return accessHash((request.headers.get("x-vercel-forwarded-for")||"unknown").split(",")[0].trim().slice(0,100));
}
async function mail(to:string,subject:string,text:string) {
  if(process.env.VERCEL_ENV==="preview"&&to!==ACCESS_ADMIN)throw new Error("Preview recipient not permitted");
  const response=await fetch("https://api.postmarkapp.com/email",{
    method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000),
    headers:{Accept:"application/json","X-Postmark-Server-Token":process.env.POSTMARK_SERVER_TOKEN!.trim(),"Content-Type":"application/json"},
    body:JSON.stringify({From:"Página UM <"+(process.env.EMAIL_FROM_ADDRESS||"geral@paginaum.pt")+">",To:to,Subject:(process.env.VERCEL_ENV==="preview"?"[TESTE] ":"")+subject,TextBody:text,MessageStream:"outbound",TrackOpens:false,TrackLinks:"None"}),
  });
  if(!response.ok)throw new Error("Mail provider unavailable");
  const result=await response.json();
  if(result.ErrorCode!==0)throw new Error("Mail provider unavailable");
}
export async function sendAccessCode(request:Request,email:string) {
  if(process.env.VERCEL_ENV==="preview"&&email!==ACCESS_ADMIN)throw new AudienciasLoginError("Nesta versão de teste, só a direcção pode receber códigos.",403);
  const key=await accessHash(email);
  await rate("send:ip:"+await requestIP(request),8,600);
  await rate("send:email:"+key,3,600);
  await rate(email===ACCESS_ADMIN?"send:admin":"send:global",email===ACCESS_ADMIN?12:50,3600);
  await cleanExpiredAccessRecords();
  const code=randomHex(6),digest=await accessHash(email+":"+code);
  await saveAccessChallenge(key,digest,CHALLENGE_TTL);
  await mail(email,"PÁGINA UM | Código de acesso à Audiência","Código de utilização única: "+code.toUpperCase()+"\n\nIntroduz o código na página de entrada. Válido por 10 minutos. Não partilhes este código. Se não pediste acesso, ignora esta mensagem.");
}
export async function verifyAccessCode(request:Request,email:string,rawCode:unknown):Promise<{identity?:AccessIdentity;message?:string}> {
  if(process.env.VERCEL_ENV==="preview"&&email!==ACCESS_ADMIN)throw new AudienciasLoginError("Nesta versão de teste, só a direcção pode receber códigos.",403);
  await rate("verify:ip:"+await requestIP(request),30,600);
  if(typeof rawCode!=="string"||rawCode.length>32)throw new AudienciasLoginError("Código inválido ou expirado.",400);
  const code=rawCode.trim().toLowerCase().replace(/[\s-]/g,"");
  if(!/^[a-f0-9]{12}$/.test(code))throw new AudienciasLoginError("Código inválido ou expirado.",400);
  const key=await accessHash(email);
  if(!await consumeAccessChallenge(key,await accessHash(email+":"+code)))throw new AudienciasLoginError("Código inválido ou expirado.",401);
  if(email===ACCESS_ADMIN)return {identity:{email,role:"admin",generation:"admin"}};
  let user=await getAccessUser(email);
  if(!user){
    const now=new Date().toISOString();
    user=await registerAccessUser({email,status:"pending",generation:randomHex(16),requestedAt:now,changedAt:now});
    if(!user)throw new AudienciasLoginError("Não foi possível registar o pedido. Contacta a direcção.",503);
  }
  if(user.status==="approved")return {identity:{email,role:"reader",generation:user.generation}};
  if(user.status==="revoked")return {message:"O acesso não está autorizado. Contacta a direcção."};
  const claim=await claimAccessNotification(key);
  if(claim){
    try{
      await mail(ACCESS_ADMIN,"PÁGINA UM | Novo pedido de acesso à Audiência","Pedido com endereço de e-mail confirmado: "+email+"\n\nEntra na área de administração da Audiência para aprovar ou recusar o pedido. https://paginaum.pt/audiencias/administracao\n\nNenhum acesso é concedido automaticamente.");
      await finishAccessNotification(key,claim,true);
    }catch{
      await finishAccessNotification(key,claim,false).catch(()=>undefined);
      return {message:"Pedido registado. Não foi possível enviar a notificação; volta a confirmar o e-mail mais tarde ou contacta a direcção."};
    }
  }
  return {message:"Pedido registado. Aguarda a autorização da direcção. Depois, entra com um novo código."};
}
export async function listAccessUsers():Promise<AccessUser[]> { return listStoredAccessUsers(); }
export async function changeAccess(email:string,status:"approved"|"revoked") {
  if(email===ACCESS_ADMIN)throw new AudienciasLoginError("Não é possível alterar o administrador.",400);
  const changed=await changeStoredAccess(email,status);
  if(changed==="missing")throw new AudienciasLoginError("Pedido não encontrado.",404);
  if(changed==="unchanged")return {notified:true};
  if(status==="approved"){
    try{await mail(email,"PÁGINA UM | Acesso à Audiência autorizado","O teu acesso foi aprovado. Entra em https://paginaum.pt/audiencias/entrar e pede um novo código de utilização única.");}
    catch{return {notified:false};}
  }
  return {notified:true};
}

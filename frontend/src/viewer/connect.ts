export type RemotePlayer={id:string;nick:string;lat:number;lon:number;heading:number;mode:"walk"|"car"|"fly"};
export type RoomMessage={id:number;sender:string;nick:string;body:string};
export type RoomSession={id:string;room:string;token:string;owner:boolean};
export const CONNECT_API="https://niko-connect.vercel.app/api";
export async function connectRequest<T>(path:string,body?:object,token?:string,signal?:AbortSignal):Promise<T>{
 const res=await fetch(CONNECT_API+path,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body??{}),signal:signal??AbortSignal.timeout(10000),cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"});
 if(!res.ok){let msg="Connexion impossible ("+res.status+")";try{const data=await res.json();if(typeof data.detail==="string")msg=data.detail;}catch{}throw Object.assign(new Error(msg),{status:res.status});}
 return res.json() as Promise<T>;
}

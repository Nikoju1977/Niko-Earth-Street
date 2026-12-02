/** Bounded destination wait. Clears its watchdog and abort listener on every exit. */
export function waitForDestination(tasks:Promise<void>[],signal:AbortSignal,timeoutMs=28000):Promise<"ready"|"timeout"|"cancelled">{
 if(signal.aborted)return Promise.resolve("cancelled");
 if(!Number.isFinite(timeoutMs)||timeoutMs<0)return Promise.reject(Error("Invalid destination timeout"));
 return new Promise((resolve,reject)=>{
  let settled=false;
  const cleanup=()=>{clearTimeout(timer);signal.removeEventListener("abort",cancel);};
  const finish=(status:"ready"|"timeout"|"cancelled")=>{if(settled)return;settled=true;cleanup();resolve(status);};
  const cancel=()=>finish("cancelled");
  const timer=setTimeout(()=>finish("timeout"),timeoutMs);
  signal.addEventListener("abort",cancel,{once:true});
  Promise.all(tasks).then(()=>finish("ready"),error=>{if(settled)return;settled=true;cleanup();reject(error);});
 });
}

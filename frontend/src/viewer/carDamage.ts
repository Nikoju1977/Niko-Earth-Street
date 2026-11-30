export type ImpactKind="decor"|"traffic"|"unknown";
export type Damage={front:number;rear:number;engine:number;lastSpeed:number;lastKind:ImpactKind;shock:number;cooldown:number;count:number};
export const newDamage=():Damage=>({front:0,rear:0,engine:0,lastSpeed:0,lastKind:"unknown",shock:0,cooldown:0,count:0});
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const finiteOr=(v:number,fallback:number)=>Number.isFinite(v)?v:fallback;
export function impact(d:Damage,speed:number,kind:ImpactKind):Damage{
 if(!Number.isFinite(speed)||kind==="unknown"||Math.abs(speed)<2.2||d.cooldown>0)return d;
 const kmh=Math.abs(speed)*3.6;
 const severity=clamp((kmh/85)**1.65*.63,.025,.85)*(kind==="traffic"?.78:1);
 return {...d,front:clamp(d.front+(speed>0?severity:0),0,1),rear:clamp(d.rear+(speed<0?severity:0),0,1),engine:clamp(d.engine+severity*(speed>0?.85:.40),0,1),lastSpeed:kmh,lastKind:kind,shock:clamp(kmh/65,.12,1),cooldown:.7,count:d.count+1};
}
export function tickDamage(d:Damage,dt:number):Damage{const t=clamp(Number.isFinite(dt)?dt:0,0,.1);if(!d.shock&&!d.cooldown)return d;return {...d,shock:Math.max(0,d.shock-t*1.7),cooldown:Math.max(0,d.cooldown-t)};}
export function health(d:Damage){const engine=finiteOr(d.engine,1),front=finiteOr(d.front,1),rear=finiteOr(d.rear,1);return Math.round(100*(1-clamp(Math.max(engine,(front+rear)*.5),0,1)));}
export function driveFactor(d:Damage){const engine=finiteOr(d.engine,1);return engine>=.95?0:clamp(Math.max(.15,1-engine*.9),0,1);}
export function repairDamage(_d:Damage):Damage{return newDamage();}

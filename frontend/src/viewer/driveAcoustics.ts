// Original synthesized acoustic profiles; not actual recordings.
export const MOTOR_PROFILES={
 classic:{label:"V8 classique",pulses:4,tone:1,exhaust:1,brightness:1},
 sport:{label:"V10 sport",pulses:5,tone:.9,exhaust:.65,brightness:1.55},
 suv:{label:"V6 tout-terrain",pulses:3,tone:.95,exhaust:.8,brightness:.7},
 roadster:{label:"4 cylindres",pulses:2,tone:.8,exhaust:.65,brightness:1.35},
 rally:{label:"4 cylindres turbo",pulses:2,tone:1,exhaust:1.1,brightness:1.7},
 pickup:{label:"V8 utilitaire",pulses:4,tone:1.05,exhaust:1.15,brightness:.6},
 gt:{label:"V12 GT",pulses:6,tone:.85,exhaust:.55,brightness:1.2},
 electric:{label:"Électrique simulé",pulses:0,tone:0,exhaust:0,brightness:1}
} as const;
export type MotorId=keyof typeof MOTOR_PROFILES;
const bounded=(v:number|undefined,f:number,a:number,b:number)=>Math.max(a,Math.min(b,typeof v==="number"&&Number.isFinite(v)?v:f));
export function driveAcoustics(id:MotorId,input:{rpm?:number;load?:number;speed?:number;slip?:number;vertical?:number;airborne?:boolean;disabled?:boolean}){
 const p=MOTOR_PROFILES[id]??MOTOR_PROFILES.classic,rpm=bounded(input.rpm,850,850,6500),load=bounded(input.load,0,0,1),speed=bounded(Math.abs(input.speed??0),0,0,300),slip=bounded(Math.abs(input.slip??0),0,0,1),air=!!input.airborne;
 return {frequency:Math.max(20,rpm/60*p.pulses),filter:Math.min(7000,380+rpm*.34*p.brightness+load*1100),motor:input.disabled?0:p.tone*(air?.07:.14+load*.20),exhaust:p.exhaust*(.18+load*.42),wind:Math.min(.23,speed/900),tyres:air?0:Math.min(.15,speed/1500+slip*.11),squeal:air?0:slip*slip*.13,turbine:115+speed*.8+Math.abs(bounded(input.vertical,0,-80,80))*8,electricHz:90+speed*8+load*180,electricGain:id==="electric"&&!input.disabled&&!air?(speed>1||load>.02?.025+load*.085:0):0};
}
export function directRadioUrl(raw:string):string|null{
 if(typeof raw!=="string"||raw.length>2048)return null;
 try{const u=new URL(raw.trim());if(u.protocol!=="https:"||u.username||u.password||!u.hostname)return null;return u.href;}catch{return null;}
}

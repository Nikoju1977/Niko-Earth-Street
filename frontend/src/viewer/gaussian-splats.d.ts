declare module "@mkkellogg/gaussian-splats-3d" {
 import {Group} from "three";
 export const SceneFormat:{Splat:number};
 export class DropInViewer extends Group {
  constructor(options?:Record<string,unknown>);
  addSplatScene(path:string,options?:Record<string,unknown>):PromiseLike<unknown>;
  dispose():Promise<void>;
 }
}

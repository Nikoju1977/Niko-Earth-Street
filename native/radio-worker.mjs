import {createMusicWav} from './radio-music.mjs';
self.onmessage=e=>{try{const buffer=createMusicWav(e.data);self.postMessage({buffer},[buffer]);}catch(err){self.postMessage({error:String(err.message||err)});}};

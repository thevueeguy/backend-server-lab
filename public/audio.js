const phrases={"online": "Control room online. All systems nominal.", "clear": "All systems nominal.", "warn": "Attention. Server load is approaching capacity.", "critical": "Critical load. Additional capacity required.", "dropped": "Attention. Requests are being dropped. Bring another server online.", "down": "Service interruption. All servers are offline.", "reduced": "Server offline. Running at reduced capacity.", "recover": "Load stabilized. Normal operations resumed.", "restored": "Server back online.", "hot": "Service restored. Load remains high.", "full": "Critical load. Reduce incoming traffic.", "over": "Capacity exceeded. Reduce incoming traffic.", "up": "Service restored. All systems nominal.", "partial": "Service restored. Running at reduced capacity.", "test": "Audio check. Control room standing by."};
Object.assign(phrases,{"edge": "Unusual traffic at the edge. Check admission rates.", "api": "Application capacity is constrained. Check request volume.", "cache": "Cache efficiency has fallen. Database pressure is rising.", "sql": "Database throughput degraded. Check query capacity.", "pay": "Payment requests are timing out. Check the upstream service.", "kafka": "The event stream is falling behind. Check broker throughput.", "worker": "Consumer lag is rising. Check the processing rate.", "stable": "Incident contained. Checkout and fulfillment are stable.", "again": "A second incident has been detected. Check the dependency map."})
export const levels={Movement:.72,Fans:.29,Alarms:.39,Voice:.92};
export const muted={};
let ctx,master,noise,fan,hum,filter,voiceSource,voiceId=0,talk=false,clips={},oscGain;
export let enabled=false;
const gain=k=>enabled&&!muted[k]?levels[k]:0;
function bus(parent){
 const g=ctx.createGain();g.connect(parent);return g
}
const buses={};
export function sync(){
 if(!ctx)return
 for(const k in levels){
 const duck=talk?({Fans:.045,Movement:.20,Alarms:.16,Voice:1})[k]:1
 const v=buses[k].gain
 v.cancelScheduledValues(ctx.currentTime)
 v.setTargetAtTime(gain(k)*duck,ctx.currentTime,!gain(k)?.015:talk?.028:k==='Fans'?.36:.065)
 }
 if(!gain('Voice')&&talk)stopSpeech()
}
function init(){
 ctx=new AudioContext()
 master=ctx.createDynamicsCompressor();master.connect(ctx.destination)
 for(let k in levels)buses[k]=bus(master)
 noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
 const samples=noise.getChannelData(0)
 for(let j=0;j<samples.length;j++)samples[j]=Math.random()*2-1
 filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=1.7
 fan=bus(buses.Fans);fan.gain.value=0;filter.connect(fan)
 const src=ctx.createBufferSource();src.buffer=noise;src.loop=true;src.connect(filter);src.start()
 hum=ctx.createOscillator();hum.type='triangle';oscGain=bus(buses.Fans);oscGain.gain.value=0;hum.connect(oscGain);hum.start()
 for(const key of Object.keys(phrases)){
  clips[key]=fetch(window.voiceFiles?.[key]||'voice/'+key+'.mp3').then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>null)
 }
}
export function toggle(){
 if(!ctx)init()
 enabled=!enabled
 if(enabled)ctx.resume()
 else stopSpeech()
 sync()
}
export function airflow(u,n){
 if(!ctx)return
 const t=ctx.currentTime
 filter.frequency.setTargetAtTime(260+u*u*1380,t,.46)
 fan.gain.setTargetAtTime(n?(.11+.42*u)*Math.sqrt(n/2):0,t,.36)
 hum.frequency.setTargetAtTime(66+u*65+n*3,t,.55)
 oscGain.gain.setTargetAtTime(n?.024+.036*u:0,t,.28)
}
function note(f,end,len,amp,delay=0,channel='Movement',pan=0,type='sine'){
 if(!gain(channel))return
 const start=ctx.currentTime+delay
 const p=ctx.createStereoPanner();p.pan.value=pan;p.connect(buses[channel])
 const env=bus(p),v=env.gain
 v.setValueAtTime(.00001,start);v.exponentialRampToValueAtTime(amp,start+.009);v.exponentialRampToValueAtTime(.00001,start+len)
 let o
 if(type==='noise'){
  o=ctx.createBufferSource();o.buffer=noise
  let b=ctx.createBiquadFilter();b.type='bandpass';b.frequency.value=f;o.connect(b);b.connect(env)
 }else{
  o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(f,start);o.frequency.exponentialRampToValueAtTime(end,start+len);o.connect(env)
 }
 o.start(start);o.stop(start+len+.02)
}
export function motion(adding,pan=0){
 const hit=adding?.28:.02
 note(adding?310:800,adding?810:170,.54,.082,0,'Movement',pan,'triangle')
 note(1450,0,.23,.16,hit,'Movement',pan,'noise')
 note(205,48,.27,.43,hit,'Movement',pan)
 note(2400,800,.13,.09,hit+.055,'Movement',pan,'triangle')
 if(adding)note(920,970,.26,.07,.39,'Movement',pan)
}
export function alarm(grade){
 if(grade===0){note(440,440,.32,.14,0,'Alarms');note(660,660,.5,.12,.14,'Alarms');return}
 const pattern=grade===1?[523,440]:grade===2?[740,550,740]:[880,660,440,330]
 pattern.forEach((f,i)=>note(f,f,.32,.24,i*.19,'Alarms',0,'triangle'))
}
function subtitle(key){
 const bar=document.getElementById('broadcast')
 if(!bar)return
 bar.hidden=!key
 bar.querySelector('span').textContent=phrases[key]||''
}
export function stopSpeech(){
 voiceId++
 if(voiceSource){
 const old=voiceSource
 old.onended=null
 old.stop(ctx.currentTime+.04)
 voiceSource=null
 }
 talk=false;subtitle(null);sync()
}
export function narrate(text,key,delay=600){
 stopSpeech()
 if(!gain('Voice'))return
 const id=voiceId
 setTimeout(async()=>{
 if(id!==voiceId||!gain('Voice'))return
 const clip=await clips[key]
 if(id!==voiceId||!gain('Voice'))return
 if(!clip){
 document.getElementById('audioInfo').textContent='Voice unavailable. Try downloading the offline edition.'
 return
 }
 talk=true;sync()
 const src=ctx.createBufferSource()
 voiceSource=src
 src.buffer=clip;src.connect(buses.Voice)
 src.onended=()=>{
 if(id!==voiceId)return
 talk=false;voiceSource=null;subtitle(null);sync()
 }
 // Let the mix settle before the first syllable. 140ms is five attack time constants.
 src.start(ctx.currentTime+.14)
 subtitle(key)
 },delay)
}

import {tr} from './locale.js'
// Stored by action. The menu retains a dependable way back on every device.
export const DEFAULT_MAP={
  keys:{
    pedal:'KeyW',front:'KeyS',left:'KeyA',right:'KeyD',
    rear:'ShiftLeft',pump:'Space',backflip:'KeyQ',frontflip:'KeyE',
    rollLeft:'KeyZ',rollRight:'KeyX',nohand:'KeyJ',onefoot:'KeyK',
    barspin:'KeyL',tailwhip:'KeyU',extend:'KeyI',camera:'KeyC',
    guide:'KeyG',mute:'KeyM',previous:'BracketLeft',next:'BracketRight',
    retry:'KeyR',restart:'Backspace',pause:'KeyP'
  },
  pad:{
    pedal:7,front:6,rear:4,pump:5,nohand:0,onefoot:1,barspin:2,tailwhip:3,
    extend:11,camera:10,guide:12,mute:13,previous:14,next:15,retry:8
  },
  mouse:{pedal:1,front:2,pump:4}
}

const keyNames={
  ShiftLeft:'Shift',Backspace:'⌫',Space:'Space',BracketLeft:'[',BracketRight:']',
  Backslash:'\\',Slash:'/',Comma:',',Period:'.',Semicolon:';',Quote:"'",
  Minus:'−',Equal:'=',Backquote:'`',NumpadAdd:'N+',NumpadSubtract:'N−',
  NumpadMultiply:'N×',NumpadDivide:'N/',NumpadDecimal:'N.',IntlBackslash:'¦'
}
const padNames=['A','B','X','Y','LB','RB','LT','RT','View','Menu','L3','R3','D↑','D↓','D←','D→']
const mouseNames={1:['Left','左鍵'],2:['Right','右鍵'],4:['Middle','中鍵']}
export function keyCode(code){return code==='ShiftRight'?'ShiftLeft':code}
export function allowed(device,k){
  if(device==='keys')return typeof k==='string'&&(
    /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(k)||Object.hasOwn(keyNames,k))
  return Object.values(DEFAULT_MAP[device]).includes(k)
}
export function label(m,device,name){
  const k=(m.settings.bindings||DEFAULT_MAP)[device][name]
  if(device==='pad')return padNames[k]
  if(device==='mouse')return tr(m,...mouseNames[k])
  return keyNames[k]||k.replace(/^(?:Key|Digit)/,'').replace('Numpad','N')
}

export function readBindings(value){
  const maps={}
  for(const [device,defaults] of Object.entries(DEFAULT_MAP)){
    const map=maps[device]={...defaults}
    const raw=value?.[device]
    if(!raw)continue
    for(const name of Object.keys(map)){
      const key=raw[name]
      if(allowed(device,key))assign(map,name,key)
    }
  }
  return maps
}
export function assign(map,name,code){
  const other=Object.keys(map).find(n=>map[n]===code)
  if(other)map[other]=map[name]
  map[name]=code
  return other!==name?other:undefined
}

// Called only on the customize page. A press while listening belongs to the
// editor alone, even if it normally jumps, advances or opens the pause menu.
export function editBinding(m,key,value,{open,persist,ui,sound}){
  const d=m.mapDevice||'keys'
  const map=m.settings.bindings[d]
  if(m.capture){
    const {name}=m.capture
    const code=d==='pad'?Number(value):value
    if(key==='bind'){
      if(!allowed(d,code)){
        m.capture.invalid=true
        ui.draw(true)
        return true
      }
      m.changed=[name,assign(map,name,code)]
      sound.play('select')
      persist()
    }else if(!['cancel','pause','back'].includes(key))return true
    m.capture=null
  }else if(['device','left','right'].includes(key)){
    const devices=Object.keys(DEFAULT_MAP)
    m.changed=null
    m.mapDevice=key==='device'?value:devices[(devices.indexOf(d)+(key==='left'?2:1))%3]
    open('bindings')
    return true
  }else if(key==='assign'&&Object.hasOwn(map,value)){
    if(d==='mouse'){
      const btn=map[value]===4?1:map[value]*2
      m.changed=[value,assign(map,value,btn)]
      persist()
    }else m.capture={device:d,name:value}
  }else if(key==='defaults'){
    m.changed=null
    m.settings.bindings[d]={...DEFAULT_MAP[d]}
    persist()
  }else return false
  ui.draw(true)
  return true
}

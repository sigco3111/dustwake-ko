import {locales} from './locale.js'
import {clamp} from './math.js'
import {LINES} from './course.js'
import {medalFor} from './judging.js'
import {collection,unlocked} from './kits.js'
import {readBindings} from './bindings.js'
import {challenges} from './challenges.js'

const KEY='dustwake.records.1'
export const DEFAULTS={
  locale:'ko',quality:'high',camera:'helmet',volume:.8,music:true,sound:true,
  guide:true,ghost:'off',invert:false,assist:.9,distortion:1,shake:true,touch:false,kit:0
}
const inRange=(n,min,max,otherwise)=>Number.isFinite(n)?clamp(n,min,max):otherwise
const choice=(value,list)=>list.includes(value)?value:list[0]
export function sanitize(value) {
  const raw=value?.settings||{}
  const settings={...DEFAULTS}
  for(const k of ['sound','music','guide','invert','shake','touch']) {
    if(typeof raw[k]==='boolean')settings[k]=raw[k]
  }
  settings.quality=choice(raw.quality,['high','balanced','low'])
  settings.locale=choice(raw.locale,locales)
  settings.camera=choice(raw.camera,['helmet','pole','chase'])
  settings.ghost=choice(raw.ghost,['off','guide','best'])
  for(const k of ['volume','distortion','assist'])settings[k]=inRange(raw[k],0,1,DEFAULTS[k])
  const records=LINES.map(({id})=>{
    const r=value?.records?.[id]
    const score=inRange(r?.score,0,100,0)
    const stars=challenges.filter(c=>c.line===id&&Array.isArray(r?.stars)&&r.stars.includes(c.feature.s))
      .map(c=>c.feature.s)
    return {score,time:inRange(r?.time,0,86400,0),medal:medalFor(score),stars,
      finishes:Math.floor(inRange(r?.finishes,0,1e7,0))}
  })
  settings.kit=unlocked(records,raw.kit)?raw.kit:0
  settings.bindings=readBindings(raw.bindings)
  return {records,settings}
}
export function readSave(storage,quality='high'){
  let raw
  try{raw=JSON.parse((storage??globalThis.localStorage).getItem(KEY))}catch{}
  const data=sanitize(raw)
  if(!raw?.settings?.quality)data.settings.quality=quality
  return data
}
export function writeSave(data,storage){
  try{
    (storage??globalThis.localStorage).setItem(KEY,JSON.stringify(sanitize(data)))
    return true
  }catch{return false}
}
export function recordResult(data,result) {
  if(result.crashed||result.partial||!result.finished)return {score:false,time:false,medal:false}
  const r=data.records[result.line]
  const owned=collection(data.records)
  const best={
    score:result.marks.total>r.score,
    time:!r.time||result.time<r.time,
    medal:result.marks.medal>r.medal
  }
  if(best.score)r.score=result.marks.total
  if(best.time)r.time=result.time
  r.medal=medalFor(r.score)
  r.finishes++
  best.kits=collection(data.records).filter(i=>!owned.includes(i))
  return best
}

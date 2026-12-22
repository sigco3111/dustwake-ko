import {placeName} from '../locale.js'
import {altitude,FINISH,FORK,LINES,SUMMIT} from '../course.js'
import {clamp} from '../math.js'
import {marks} from '../judging.js'
import {icon,tr} from './base.js'

function elevation(line,b,card) {
  const x=s=>+(s/3).toFixed(1)
  const y=s=>+((SUMMIT-altitude(line,s))*.28).toFixed(1)
  const points=[]
  for(let s=0;s<=FINISH;s+=3)points.push(x(s)+','+y(s))
  const path='M'+points.join(' ')
  const dots=LINES[line].features.map(f=>{
    const past=f.s<=b.s
    const hit=card.landings.find(e=>Math.abs(e.lip-f.s)<1.25)
    const color=hit&&hit.grade!=='clean'?'#ff8244':f.s<card.start?'#67676a':past?'currentColor':'#fff8e8'
    return `<circle cx="${x(f.s)}" cy="${y(f.s)}" r="3.5" fill="${color}" stroke="#17191d" stroke-width="1.3"/>`
  }).join('')
  const sx=x(clamp(b.s,0,FINISH)),sy=+((SUMMIT-b.y)*.28).toFixed(1)
  return `<svg class="elevation" viewBox="-8 -9 416 121" aria-hidden="true">
    <defs>
      <linearGradient id="wash" x2="0" y2="1">
        <stop stop-color="currentColor" stop-opacity=".55"/><stop offset="1" stop-color="currentColor" stop-opacity=".04"/>
      </linearGradient>
      <clipPath id="ridden"><rect x="${x(card.start)}" y="-5" width="${Math.max(0,sx-x(card.start))}" height="120"/></clipPath>
    </defs>
    <path d="M0 0h400M0 35h400M0 70h400" stroke="#fff3" stroke-dasharray="3 4"/>
    <path d="${path}V107H0Z" fill="url(#wash)"/>
    <path d="${path}" stroke="#fff8e8" stroke-width="1.7" fill="none"/>
    <path d="${path}" stroke="currentColor" stroke-width="3.5" fill="none" clip-path="url(#ridden)"/>
    ${dots}
    <path d="M${sx} 107V${sy}" stroke="#fff8e8" stroke-width="1.5"/>
    <circle cx="${sx}" cy="${sy}" r="6" stroke="#fff8e8" stroke-width="3.5" fill="#17191d"/>
  </svg>`
}

function detail(m,f) {
  if(f.span)return f.span+' m '+tr(m,'gap','缺口')+' · '+f.approach.join('–')+' km/h · '+
    (f.preload?tr(m,'Preload','預壓'):tr(m,'No preload','免預壓'))
  if(f.fall)return f.fall+' m '+tr(m,'drop · Level the bike at the edge','落差 · 到崖邊時保持車身水平')
  if(f.s===FORK)return tr(m,['Take the left fork','Take the middle fork','Take the right fork'][m.line],
    ['走左邊岔路','走中間岔路','走右邊岔路'][m.line])
  if(f.kind==='jump')return f.wood?tr(m,'Timber ramp · Hold preload for height','木製跳台 · 持續預壓可跳得更高'):
    tr(m,'Dirt jump · Hold preload for height','土造跳台 · 持續預壓可跳得更高')
  if(f.kind==='berm')return f.turn<0?tr(m,'Left berm · Brake before the turn','左彎 · 入彎前煞車'):
    tr(m,'Right berm · Brake before the turn','右彎 · 入彎前煞車')
  if(f.kind==='chute')return tr(m,'Chute · Check speed before the descent','陡坡 · 下坡前先減速')
  if(f.kind==='ridge')return tr(m,'Exposed ridge · Stay in the center','狹窄山脊 · 保持在路線中央')
  if(f.kind==='rollers')return tr(m,'Pump the backs of the rollers','連續土坡 · 下坡時壓車')
  return tr(m,'Ride under the arch','穿過終點拱門')
}

export function profile(m){
  const {card,b,line}=m.ride
  const route=LINES[line]
  const ahead=route.features.filter(f=>f.s>b.s)
  ahead.push({s:FINISH,kind:'flag',name:tr(m,'Finish','終點')})
  const road=ahead.slice(0,2).map(f=>`<div class="route-note${f.turn<0?' left':''}">
    ${icon(f.kind)}<div><b>${placeName(m,f.name)}</b><small>${detail(m,f)}</small></div><strong>${Math.ceil(f.s-b.s)} m</strong>
  </div>`).join('')
  return `<aside class="profile" style="--tint:${route.color}">
    <div class="progress-label"><strong>${placeName(m,route.name)}</strong><b>${Math.floor(clamp(b.s/FINISH)*100)}%</b></div>
    ${elevation(line,b,card)}
    <div class="profile-data"><span>${tr(m,'Score','分數')} <b>${marks(card).total.toFixed(1)}</b></span>
    <span>${tr(m,'Air','滯空')} <b>${card.air.toFixed(1)} s</b></span>
    <span>${tr(m,'Clean','完美落地')} <b>${card.landings.length?card.clean+' / '+card.landings.length:'–'}</b></span></div>
    ${road}
  </aside>`
}

import {placeName} from '../locale.js'
import {tr,button,iconButton,icon,clockTime} from './base.js'
import {label} from '../bindings.js'
import {cameraName} from './options.js'
import {grades,combo} from './hud.js'
import {advice} from './finish.js'
import {currentJump,practiceTarget} from '../replay.js'

const keycap=(m,action,pad)=>m.device==='gamepad'?pad:label(m,'keys',action)
const hint=(m,text,key)=>m.touch?text:text+'  ·  '+key
const sign=n=>n?(n>0?' +':' ')+n.toFixed(1):''

function chapterName(m,jump){
  return placeName(m,jump.feature?.name)||(jump.reason?tr(m,'Crash','摔車'):tr(m,'Bunny hop','兔跳'))
}
function marks(m){
  const {duration,jumps}=m.film
  return jumps.map((j,i)=>{
    const kind=j.hero?'best-move':j.reason?'miss':''
    const name=chapterName(m,j)
    return `<button class="seek-mark ${kind}" data-action="mark.${i}" aria-label="${name}"
       style="left:${j.pivot/duration*100}%"><span>${name}</span></button>`
  }).join('')
}

export function replay(m){
  const {paused,override,highlight,hidden,jumps,rate,duration,time}=m.film
  if(hidden)return `<button class="reveal" data-action="guide" aria-label="${tr(m,'Show controls','顯示控制列')}"></button>`
  const titled=(key,text,symbol,hot,extra='')=>iconButton(key,hint(m,text,hot),symbol,extra)
  const skip=(action,en,zh,ico,pad)=>titled(action,tr(m,en,zh),ico,keycap(m,action,pad))
  const speed=rate?rate+'×':tr(m,'Auto','自動')
  const rateHelp=hint(m,tr(m,'Playback speed','播放速度'),'↓')
  const angleHelp=hint(m,tr(m,'Switch camera','切換視角'),keycap(m,'camera','L3'))
  return `<section class="page replay">
    <header>
      <div class="event-id"><b>${tr(m,'Replay','重播')}</b>
        <span id="angle"></span><em id="slow"></em></div>
      <div class="tools">
        <button id="practice-clip" data-action="practiceJump" hidden>
          ${m.touch?icon('ride'):'<kbd>'+keycap(m,'retry','View')+'</kbd>'}
          ${tr(m,'Practice','練習')} <b></b>
        </button>
        ${skip('guide','Hide controls','隱藏控制列','hide','X')}
        ${titled('back',m.film.review?tr(m,'Back','返回'):tr(m,'Results','成績'),'close',m.device==='gamepad'?'B':'Esc')}
      </div>
    </header>
    ${m.film.review||paused?`<div id="film-readout">
      <strong><b></b> km/h</strong>
      <span>${tr(m,'Pedal','踩踏')}<i></i></span>
      <span>${tr(m,'Brake','煞車')}<i></i></span>
      <span>${tr(m,'Preload','預壓')}<i></i></span>
    </div>`:''}
    <div class="film-lower">
      <div id="shot-caption"></div>
      <footer>
        <div class="film-controls">
          ${jumps.length?skip('previous','Previous jump','上一跳','skipBack','LB'):''}
          ${titled('pause',tr(m,'Play or pause','播放或暫停'),paused?'go':'pause',m.device==='gamepad'?'A':'Enter')}
          ${jumps.length?skip('next','Next jump','下一跳','skipNext','RB'):''}
          ${highlight!=null?titled('highlight',tr(m,'Best moment','最佳片段'),'star','↑','best-move'):''}
        </div>
        <div class="film-track">
          <div class="seek">
            <input type="range" id="transport" min="0" max="${duration}" step=".01" value="${time}" aria-label="${tr(m,'Position','播放位置')}">
            <div class="seek-points">${marks(m)}</div>
          </div>
          <b id="time"></b>
        </div>
        <div class="film-modes">
          ${button('camera',cameraName(m,override||'auto'),'camera','camera-mode','title="'+angleHelp+'"')}
          ${button('rate',speed,'speed','rate','title="'+rateHelp+'"')}
        </div>
      </footer>
    </div>
  </section>`
}
function describe(m,jump){
  const {hero,reason,hit}=jump
  const name=chapterName(m,jump)
  const title=reason?tr(m,...(advice[reason]||advice.Impact)):combo(m,hit.moves.map(t=>t.name))
  const stats=hit?`<span>${hit.air.toFixed(2)} s ${tr(m,'air','騰空')}</span>
    <span>${tr(m,...grades[hit.grade])}<strong>${sign(hit.gain)}</strong></span>`:''
  return `<div>${hero?icon('star'):''}<b>${name}</b>${stats}</div>
    ${title?'<h3>'+title+'</h3>':''}`
}
export function filmHud(m,root){
  const film=m.film
  if(film.hidden)return null
  const find=id=>root.querySelector('#'+id)
  const scrub=find('transport'),angle=find('angle'),slow=find('slow'),time=find('time')
  const caption=find('shot-caption'),points=[...root.querySelectorAll('.seek-mark')]
  const jumpButton=find('practice-clip')
  let current
  function put(el,text){
    if(el.textContent!==text)el.textContent=text
  }
  const readout=find('film-readout')
  const meter=readout?.querySelectorAll('i'),speed=readout?.querySelector('b')
  return b=>{
    if(readout&&b){
      readout.hidden=!!b.crash||!!b.finished
      put(speed,String(Math.round(b.speed*3.6)))
      const values=[b.pedal,Math.max(b.front,b.rear),b.preload]
      for(let i=0;i<values.length;i++)meter[i].style.transform='scaleX('+values[i].toFixed(2)+')'
    }
    put(angle,cameraName(m,m.cam))
    put(slow,film.speed===1?'':film.speed+'×')
    if(!film.seeking)scrub.value=film.time
    scrub.style.setProperty('--pct',film.time/film.duration*100+'%')
    put(time,clockTime(film.time||.001,1))
    const focus=currentJump(film)
    const target=practiceTarget(film)
    if(target)put(jumpButton.querySelector('b'),placeName(m,target.feature.name))
    if(jumpButton.hidden===!!target)jumpButton.hidden=!target
    if(current!==focus){
      current=focus
      caption.innerHTML=focus?describe(m,focus):''
      points.forEach((p,i)=>p.classList.toggle('now',film.jumps[i]===focus))
    }
  }
}

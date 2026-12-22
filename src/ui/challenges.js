import {placeName} from '../locale.js'
import {brand,button,icon,iconButton,tr,kitName} from './base.js'
import {combo} from './hud.js'
import {jersey} from './art.js'
import {label} from '../bindings.js'
import {LINES} from '../course.js'
import {challenges,totalStars,completed,exampleInput,activeMove} from '../challenges.js'

function gesture(m,name){
  const pad=m.device==='gamepad',touch=m.touch
  if(name==='spin')return touch?tr(m,'Slide →','右滑'):pad?'LS →':label(m,'keys','right')
  if(name==='table')return touch?'⇤':pad?'RS ←':label(m,'keys','rollLeft')
  if(name==='backflip'||name==='frontflip'){
    const back=(name==='backflip')!==m.settings.invert
    return touch?(back?'↶':'↷'):pad?(back?'LS ↓':'LS ↑'):label(m,'keys',back?'backflip':'frontflip')
  }
  if(touch)return tr(m,...{
    barspin:['Bars','轉把'],extend:['Fly','伸展'],tailwhip:['Whip','甩尾'],
    onefoot:['Foot','單腳'],nohand:['Hands','放手']
  }[name])
  return label(m,pad?'pad':'keys',name)
}
function controlsFor(m,c){
  const timing=m.board.demo.timing
  return [...new Set(c.moves)].map(name=>{
    const {start,end}=timing[name][0]
    const duration=name==='tailwhip'||name==='barspin'?tr(m,'Tap','點按'):(end-start).toFixed(2)+' s'
    return `<span><kbd data-demo="${name}">${gesture(m,name)}</kbd> <small>${duration}</small></span>`
  }).join(' + ')
}
export function challengePanel(m,root){
  const keys=root.querySelectorAll('[data-demo]')
  const {c,demo}=m.board
  const marker=root.querySelector('.air-track i')
  return ()=>{
    const t=m.board.clock-demo.launch
    const u=exampleInput(c,{airTime:t})
    marker.style.transform='scaleX('+Math.max(0,Math.min(1,t/demo.hit.air))+')'
    for(const key of keys){
      const name=key.dataset.demo
      key.classList.toggle('pressed',activeMove(u,name))
    }
  }
}
export function challengeMenu(m){
  const {c,i,demo}=m.board
  const done=totalStars(m.records),pad=m.device==='gamepad'
  const route=LINES[c.line]
  const rows=challenges.map((task,k)=>{
    if(task.line!==c.line)return ''
    const earned=completed(m.records,task)
    const id=(k+1+'').padStart(2,'0')
    return `<button data-action="challenges.${k}" aria-pressed="${k===i}" class="spot ${k===i?'selected':''} ${earned?'earned':''}">
      <i>${id}</i> <b>${placeName(m,task.feature.name)}</b>${icon('star')}</button>`
  }).join('')
  const over=tr(m,'Trick challenges','特技挑戰')
  const list=tr(m,'Choose jump','選擇跳台'),start=tr(m,'Start challenge','開始挑戰')
  const unlock=tr(m,'Win all stars for Night Flight','集滿星星解鎖夜航裝備')
  const ready=tr(m,'Night Flight unlocked','已解鎖夜航裝備')
  const triple=c.moves.includes('spin')&&c.moves.includes('backflip')
  const direction=m.settings.invert?'↗':'↘'
  const bars=gesture(m,'barspin'),flip=gesture(m,'backflip')
  const note=triple&&m.touch?tr(m,
    'Tap '+bars+' and slide right from '+flip+'. Land clean.',
    '點按「'+bars+'」並從 '+flip+' 向右滑，接著完美落地。'):
    triple&&pad?tr(m,'Press '+bars+' and hold LS '+direction+' together. Land clean.',
    '按下 '+bars+' 並將左搖桿推向 '+direction+'，接著完美落地。'):
    tr(m,'Automatic approach. Match the trick and land clean.','自動助跑。騰空時完成指定特技並完美落地。')
  return `<section class="page trials">
    <header><div class="event-id">${iconButton('back',tr(m,'Back','返回'),'back')}${brand()}</div>
      <div class="star-count">${jersey(5)}<small>${done===challenges.length?ready:unlock}</small>
        <b>${icon('star')}${done} / ${challenges.length}</b></div></header>
    <main>
      <h2>${over}</h2>
      <div class="jump-list">
        <div class="browse">${iconButton('left',tr(m,'Previous line','上一條路線'),'prev')}
          <strong>${placeName(m,route.name)}</strong>
          ${iconButton('right',tr(m,'Next line','下一條路線'),'next')}</div>
        <nav aria-label="${list}">${rows}</nav>
      </div>
      <div class="example">
        <span class="slow">${tr(m,'Demo','示範')} &nbsp; / &nbsp; ${demo.hit.air.toFixed(2)} s ${tr(m,'airtime','騰空')}</span>
        <h3>${combo(m,c.moves)}</h3>
        <div class="combination">${controlsFor(m,c)}</div>
        <div class="air-track"><i></i></div>
        <p>${note}</p>
      </div>
    </main>
    <footer>${button('begin',(m.touch?'':'<kbd>'+(pad?'A':'Enter')+'</kbd> ')+start,'next','action')}
      ${m.touch?'':`<div class="navigation"><kbd>↑ ↓</kbd>${list}<kbd>← →</kbd>${tr(m,'Line','路線')}</div>`}</footer>
  </section>`
}
export function challengeNote(m){
  const {c}=m.board
  const parts=[...new Set(c.moves)].map(name=>{
    const move=combo(m,c.moves.filter(key=>key===name))
    return `<span><kbd data-demo="${name}">${gesture(m,name)}</kbd> <b>${move}</b></span>`
  })
  return `<div class="trick-request">${parts.join(' + ')}</div>`
}
export function challengeTitle(m){
  const {won,earned,prize,challenge:c}=m.drill
  const heading=won?earned?tr(m,'Star earned','獲得星星'):tr(m,'Challenge clear','挑戰成功'):tr(m,'Trick challenge','特技挑戰')
  const unlocked=tr(m,'Kit unlocked','裝備解鎖')
  const hit=m.ride.card.landings[0]
  const turn=c.moves.includes('spin')||c.moves.some(n=>n.endsWith('flip'))
  const missing=c.moves.find(name=>!m.drill.timing[name])
  const hint=won?tr(m,'All moves landed cleanly.','完美落地，完成所有動作。'):
    missing?tr(m,'Use '+gesture(m,missing)+' in the air. Follow the timing in the demo.','騰空時按「'+gesture(m,missing)+'」，跟著示範節奏做。'):
    hit?.grade==='clean'?tr(m,'Match every move shown in the demo.','完成示範中的所有動作。'):
    turn?tr(m,'Release just before the last turn ends.','最後一圈快結束前就要放開。'):
    tr(m,'Start sooner and get back on the bike before landing.','提早出招，在著地前回到騎乘姿勢。')
  return `<div class="jump-title ${won?'has-star':''}"><div class="eyebrow">${icon('star')}${heading} &nbsp; ${totalStars(m.records)} / ${challenges.length}</div>
    <h2>${placeName(m,c.feature.name)}</h2>
    ${challengeNote(m)}
    <p>${hint}</p>
    ${prize?`<button class="claim" data-action="kits.5">${jersey(5)} ${unlocked} · ${kitName(m,5)} ${icon('next')}</button>`:''}</div>`
}

export function timingChart(m,hit,grade){
  const {target,timing,tries,challenge:c}=m.drill
  const total=target.hit.air
  const bar=(row,name)=>{
    const spans=row[name]||[]
    const seconds=spans.reduce((s,{start,end})=>s+end-start,0)
    const parts=spans.map(({start,end})=>`<i style="left:${100*start/total}%;width:${100*(end-start)/total}%"></i>`)
    return `<div class="trace-line"><div>${parts.join('')}</div><b>${seconds?seconds.toFixed(2)+' s':'—'}</b></div>`
  }
  const has=hit?.moves?.map(move=>move.name)||[]
  const rows=[...new Set(c.moves)].map(name=>{
    const required=c.moves.filter(key=>key===name)
    const full=has.filter(key=>key===name).length>=required.length
    return `<div class="move-row">
      <span>${combo(m,required)} ${full?icon('check'):''}</span>
      ${bar(target.timing,name)}${bar(timing,name)}
    </div>`
  })
  return `<div class="timings">
    <div class="match-head"><div>
      <b>${tr(m,'Try','嘗試')} ${tries} &nbsp; / &nbsp; ${total.toFixed(2)} s</b>
      <h3>${grade}</h3>
    </div>
    <div class="pair-key"><b>${tr(m,'Demo','示範')}</b><b>${tr(m,'You','你')}</b></div></div>
    ${rows.join('')}
    <div class="air-time"><small>${tr(m,'Takeoff','起跳')}</small><small>${tr(m,'Landing','落地')}</small></div>
  </div>`
}

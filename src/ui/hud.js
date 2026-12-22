import {placeName} from '../locale.js'
import {tr,button,iconButton,icon,clockTime} from './base.js'
import {label} from '../bindings.js'
import {advice,releaseCue} from '../coach.js'
import {teachingButton} from './school.js'
import {ghostName} from './options.js'
import {shortName} from './lines.js'
import {LINES,FINISH,FORK} from '../course.js'
import {marks,liveField} from '../judging.js'
import {MOVES,movesInFlight} from '../tricks.js'
import {clamp} from '../math.js'
const moves={nohand:'放雙手',onefoot:'單腳',barspin:'轉把',tailwhip:'甩尾繞車',
  extend:'飛身伸展',backflip:'後空翻',frontflip:'前空翻',spin:'360° 旋轉',table:'側傾壓車'}
export const grades={clean:['Clean','完美落地'],heavy:['Heavy','重落地'],sketchy:['Sketchy','不穩']}
const kinds={jump:['Jump','跳台'],ridge:['Ridge','山脊'],chute:['Chute','陡坡'],drop:['Drop','落差'],
  gap:['Gap','缺口'],berm:['Berm','傾斜彎'],rollers:['Rollers','連續土坡'],flag:['Finish','終點']}

export function moveName(m,key){
  return tr(m,MOVES[key].name,moves[key])
}
export function combo(m,tags) {
  const counts=new Map()
  for(const key of tags)counts.set(key,(counts.get(key)||0)+1)
  return Array.from(counts,([key,count])=>{
    if(count===1)return moveName(m,key)
    if(key==='spin')return 360*count+'°'
    return count+'× '+moveName(m,key)
  }).join(' + ')
}
export function touchPad(m){
  const {invert}=m.settings
  const hold=(key,label,cls='',aria='')=>`<button data-hold="${key}" class="${cls}" ${aria?'aria-label="'+aria+'"':''}>${label}</button>`
  const grabs=['nohand','onefoot','barspin','tailwhip','extend']
  return `<section class="pad">
    <div class="pad-left">
      <div class="movement">
        ${hold('backflip','↶','',moveName(m,invert?'frontflip':'backflip'))}
        ${hold('frontflip','↷','',moveName(m,invert?'backflip':'frontflip'))}
        ${hold('rollLeft','⇤','',tr(m,'Roll left','向左側傾'))}${hold('rollRight','⇥','',tr(m,'Roll right','向右側傾'))}
      </div>
      ${hold('steer',icon('prev')+'<i></i>'+icon('next'),'steer',tr(m,'Steer or spin','轉向或旋轉'))}
    </div>
    <div class="air-buttons">${grabs.map((move,i)=>hold(move,tr(m,['Hands','Foot','Bars','Whip','Fly'][i],['放手','單腳','轉把','甩尾','伸展'][i]))).join('')}</div>
    <div class="pad-right">
      ${hold('pump',tr(m,'Pump','預壓'),'pump')}${hold('pedal',tr(m,'Pedal','踩踏'),'pedal')}
      ${hold('rear',tr(m,'Skid','後煞'))}${hold('front',tr(m,'Brake','前煞'))}
    </div>
    </section>`
}
export function ready(m){
  const line=LINES[m.line],top=!m.ride.gate.index
  const controller=m.device==='gamepad'
  const f=line.features[m.ride.gate.index]
  const start=placeName(m,top?line.name:f.name)
  const ghost=m.mode==='practice'&&!m.drill
  const personal=m.settings.ghost==='best'
  const state=personal?(m.pace?clockTime(m.pace.track.duration):tr(m,'No time yet','尚無紀錄')):ghostName(m)
  const toggle=ghost?`<button data-action="set.ghost" class="pace-toggle ${m.pace?'enabled':''}">
    ${icon('ghost')}${tr(m,'Ghost','幽靈車手')} <b>${state}</b>${icon('next')}</button>`:''
  const leader=m.mode==='competition'&&!m.drill?liveField(m.runs,m.attempt).leader:null
  const board=leader?`<div class="leader">${icon('flag')} ${tr(m,'Leader','領先')} &nbsp; ${leader.player?tr(m,'You','你'):leader.name}<b>${leader.best.toFixed(1)}</b></div>`:''
  const get=name=>label(m,controller?'pad':m.device==='mouse'?'mouse':'keys',name)
  const pedal=get('pedal')
  const task=controller&&(pedal==='B'||pedal.startsWith('D'))?'A':pedal
  const direction=controller?'LS':m.device==='mouse'?tr(m,'Drag','拖曳'):get('left')+' '+get('right')
  const cue=m.drill&&!f.span?tr(m,'Try a new trick or improve your landing','嘗試新特技或改善落地'):
    top||f.s<=FORK?
    tr(m,['Left','Straight','Right'][line.id]+' at Split Horn',['靠左','直行','靠右'][line.id]+'通過 Split Horn'):
    f.span?gapCue(m,f):tr(m,...kinds[f.kind])+' · '+placeName(m,line.name)
  return `<section class="page ready">
    <header><div class="event-id">${iconButton('back',tr(m,'Back','返回'),'back')}<b>${shortName(m)}</b></div>
      <div class="tools">${iconButton('controls',tr(m,'Controls','操作說明'),'ride')}${iconButton('camera',tr(m,'Camera','視角'),'camera')}${iconButton('settings',tr(m,'Settings','設定'),'sliders')}</div></header>
    ${toggle}${board}
    <div class="get-set">
      <div><div class="ready-cue">${cue}</div><h2>${start}</h2></div>
      ${button('drop',(m.touch?'':'<kbd>'+task+'</kbd> ')+tr(m,'Drop in','出發'),'next','action','data-nav')}
      ${m.touch?'':`<div class="navigation"><kbd>${direction}</kbd>${tr(m,'Steer','轉向')}<kbd>${get('front')}</kbd>${tr(m,'Brake','前煞車')}<kbd>${get('pump')}</kbd>${tr(m,'Preload','預壓')}</div>`}
    </div></section>`
}
export function hud(m){
  return `<section class="in-ride ${m.touch?'mobile':''} ${m.frozen?'still':''}">
    <div class="approach"><div id="terrain"></div><div><div class="overline"><span id="category"></span><b id="dist"></b></div>
      <strong id="feature"></strong></div><div id="advice"></div>
    </div>
    <div class="ticker">
      <div><div class="overline">${m.screen==='tutorial'?tr(m,'Lesson','教學'):shortName(m)}</div>
        <strong id="points">0.0</strong></div>
      ${m.touch?iconButton('camera',tr(m,'Camera','視角'),'camera'):''}
      ${iconButton('pause',tr(m,'Pause','暫停'),'pause')}
      <div id="place" hidden><b id="rank"></b><span id="pursuit"></span></div>
      <span id="pace" hidden>${icon('ghost')}<b id="split"></b></span>
    </div>
    <div class="speed-box">
      <div class="speed-line"><strong id="speed">0</strong> <span>km/h</span></div>
      <div class="meter"><i id="effort"></i><i id="target"></i></div>
      <div id="loaded"><i></i>${tr(m,'Preload','預壓')}</div>
      <time id="time"></time>
    </div>
    <div id="combo"><strong id="move"></strong><span id="grade"></span></div>
    <div id="lesson"></div>
    ${m.touch?touchPad(m):''}
  </section>`
}

function gapCue(m,f){
  const key=m.touch?tr(m,'Pump','預壓'):label(m,m.device==='gamepad'?'pad':m.device==='mouse'?'mouse':'keys','pump')
  const load=f.preload?tr(m,'Hold '+key+' through takeoff','按住'+key+'直到起跳'):tr(m,'No preload','免預壓')
  return f.approach.join('–')+' km/h · '+load
}
function lineAdvice(m,f,b,hint){
  if(!hint)return ''
  const {action,range}=hint
  if(action==='route')return placeName(m,LINES[b.line].name)
  if(action==='fork')return tr(m,['Stay left','Straight','Stay right'][b.line],
    ['靠左','直行','靠右'][b.line])+' · '+placeName(m,LINES[b.line].name)
  const target=f.span?gapCue(m,f):range.join('–')+' km/h'
  if(action==='gap')return target
  return (action==='brake'?tr(m,'Brake','煞車'):tr(m,'Pedal','踩踏'))+' · '+target
}

export function instrumentPanel(root,m){
  const nodes=Object.fromEntries(Array.from(root.querySelectorAll('[id]')).map(el=>[el.id,el]))
  const prompts=root.querySelectorAll('[data-demo]')
  const text=(k,v)=>{if(nodes[k].textContent!==v)nodes[k].textContent=v}
  const field=m.mode==='competition'&&!m.drill?liveField(m.runs,m.attempt):null
  let prevFeature,prevIcon,previousLesson,prevRank
  return lesson=>{
    const {b,card,nextFeature}=m.ride
    const drill=m.drill
    if(drill?.challenge){
      // Anticipate a finger or thumb response, but use the real input's
      // onset to time release. Quick taps need no re-press after a catch.
      for(const key of prompts){
        const action=key.dataset.demo
        const goal=drill.challenge.moves.filter(move=>move===action).length
        const made=(card.landings[0]?.moves??b.airTricks).filter(move=>move.name===action).length
        key.parentElement.classList.toggle('caught',made>=goal)
        const from=drill.timing[action]?.[0]?.start??.1
        const demo=drill.target.timing[action][0]
        const tap=!!MOVES[action].duration
        const hold=tap?(drill.timing[action]?from+.1:.36):from+demo.end-demo.start-.16
        key.classList.toggle('pressed',m.settings.guide&&b.airTime<hold&&
          (!b.grounded&&!b.crash||b.grounded&&b.s<drill.target.feature.s&&drill.target.feature.s-b.s<b.speed*.095))
      }
    }
    const studying=(m.screen==='tutorial'||m.drill)&&!b.grounded
    const f=drill?.target.feature??(studying?LINES[b.line].features.find(x=>Math.abs(b.launch-x.s)<1):nextFeature)
    const speed=Math.round(b.speed*3.6)
    text('speed',String(speed))
    const points=marks(card).total
    text('points',m.drill?'#'+m.drill.tries:points.toFixed(1))
    if(field){
      const {rank,next}=field.place(points)
      nodes.place.hidden=!!b.crash
      if(rank!==prevRank){
        text('rank','#'+rank)
        text('pursuit',next?tr(m,'Next ','目標 ')+next.toFixed(1):tr(m,'Leading','領先'))
        nodes.place.classList.toggle('first',rank===1)
        prevRank=rank
      }
    }
    text('time',clockTime(b.time||.001))
    const race=m.pace?.kind==='best'
    nodes.pace.hidden=!race
    if(race){
      const delta=Math.round(m.pace.delta*100)/100
      nodes.pace.classList.toggle('ahead',delta<0)
      text('split',(delta>0?'+':'')+delta.toFixed(2)+' s')
    }
    const hint=m.settings.guide&&(!drill||b.s<f.s)?advice(b,f):null
    nodes.effort.style.transform='scaleX('+clamp(speed/94)+')'
    nodes.speed.classList.toggle('fast',hint?.action==='brake')
    nodes.target.hidden=!hint?.range
    if(hint?.range){
      const [low,high]=hint.range
      nodes.target.style.left=100*low/94+'%'
      nodes.target.style.width=100*(high-low)/94+'%'
    }
    nodes.loaded.hidden=b.preload<.05
    if(!nodes.loaded.hidden)nodes.loaded.firstChild.style.transform='scaleX('+b.preload+')'
    if(f!==prevFeature){
      const kind=f?.kind||'flag'
      if(prevIcon!==kind)nodes.terrain.innerHTML=icon(kind)
      nodes.terrain.classList.toggle('turn-left',f?.turn<0)
      text('feature',placeName(m,f?.name)||tr(m,'Dustwake','Dustwake'))
      text('category',tr(m,...kinds[kind])+(f?.span||f?.fall?' '+(f.span||f.fall)+' m':''))
      prevFeature=f
      prevIcon=kind
    }
    const outside=drill&&b.s>=f.s
    text('dist',studying?tr(m,'Air','騰空'):outside?'':Math.ceil((f?.s??FINISH)-b.s)+' m')
    nodes.advice.classList.toggle('urgent',hint?.action==='brake')
    text('advice',lineAdvice(m,f,b,hint))
    let move='',grade='',type=''
    const hit=card.landings.at(-1)
    if(!b.grounded&&b.airTime>.15){
      move=combo(m,movesInFlight(b))
      grade=b.airTime.toFixed(1)+' s'
      type='air'
      if(m.settings.guide&&m.mode==='practice'&&m.screen==='ride'&&releaseCue(b,drill?.challenge?.moves)){
        grade=tr(m,'Release','放開')+' · '+grade
        type='release'
      }
    }else if(hit&&hit.time>m.ride.restart.time&&b.time-hit.time<1.5){
      move=combo(m,hit.moves.map(t=>t.name))
      const gain=hit.gain
      grade=tr(m,...grades[hit.grade])+(gain===0?'':(gain>0?'  +':'  ')+gain.toFixed(1))
      type=hit.grade
    }
    text('move',drill?.challenge?'':move)
    text('grade',grade)
    if(nodes.grade.className!==type){
      nodes.grade.className=type
      nodes.points.className=!drill&&grades[type]?type:''
    }
    if(lesson!==previousLesson){
      nodes.lesson.innerHTML=previousLesson=lesson||''
      if(lesson&&m.touch){
        const name=teachingButton(m)
        for(const button of root.querySelectorAll('[data-hold]'))
          button.classList.toggle('prompt',name===button.dataset.hold)
      }
    }
  }
}

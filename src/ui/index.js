import {localeTags} from '../locale.js'
import {koFontCSS} from '../koreanFont.js'
import {styles,routeStyles,panelStyles} from './skin.js'
import {hudStyles} from './hudStyle.js'
import {finishStyles} from './finishStyle.js'
import {title} from './base.js'
import {kitStyles} from './kitStyle.js'
import {kits} from './kits.js'
import {lineChoice} from './lines.js'
import {placeLabels,nearestFeature} from './survey.js'
import {hud,instrumentPanel,ready} from './hud.js'
import {bindings,mapStyles} from './assign.js'
import {pause,options,controls} from './options.js'
import {crash,results,runout} from './finish.js'
import {replay,filmHud} from './film.js'
import {filmStyles} from './filmStyle.js'
import {comparison,comparisonStyles} from './comparison.js'
import {lessonStyles,lessonText,trained} from './school.js'
import {LINES} from '../course.js'
import {challengeMenu,challengePanel,challengeNote} from './challenges.js'
import {challengeStyles} from './challengeStyle.js'

const pages={title,kits,select:lineChoice,ready,ride:hud,tutorial:hud,trained,pause,runout,
  controls,bindings,settings:options,crash,results,replay,comparison,challenges:challengeMenu}

export function createUI(m,action){
  const css=document.createElement('style')
  css.textContent=styles+routeStyles+panelStyles+finishStyles+filmStyles+comparisonStyles+hudStyles+lessonStyles+kitStyles+mapStyles
  css.textContent+=challengeStyles+koFontCSS
  document.head.append(css)
  const root=document.createElement('div')
  root.id='interface'
  document.body.append(root)
  let items=[],active=0,panel=null
  function focus(index,scroll=true){
    if(!items.length)return
    active=(index+items.length)%items.length
    for(const [i,el] of items.entries())el.classList.toggle('active',i===active)
    if(scroll)items[active].scrollIntoView({block:'nearest',inline:'nearest'})
  }
  let orbit=null
  root.addEventListener('pointerdown',e=>{
    if(e.target.id==='transport'){
      m.film.seeking=true
      e.target.setPointerCapture(e.pointerId)
      return
    }
    if(!e.target.matches('[data-orbit]'))return
    e.target.setPointerCapture(e.pointerId)
    orbit={x:e.clientX,az:m.preview.az,id:e.pointerId}
  })
  root.addEventListener('pointermove',e=>{
    if(e.pointerId!==orbit?.id||m.screen!=='kits')return
    m.preview.angle=orbit.az+(e.clientX-orbit.x)*7/innerWidth
    action('scrub')
  })
  root.addEventListener('lostpointercapture',e=>{
    if(e.target.id==='transport'&&m.film)m.film.seeking=false
    orbit=null
  })
  root.addEventListener('click',e=>{
    if(m.screen==='select'&&m.mode==='practice'&&e.target.closest('.survey>svg')){
      const pick=nearestFeature(e.target.closest('.survey>svg'),e.clientX,e.clientY)
      if(pick)return action(pick)
    }
    const el=e.target.closest('[data-action]')
    if(el&&!el.disabled){
      el.blur?.()
      action(el.dataset.action)
    }
  })
  root.addEventListener('pointerover',e=>{
    if(m.screen==='select'||m.screen==='settings'||m.capture||e.pointerType!=='mouse')return
    const i=items.indexOf(e.target.closest('[data-nav]'))
    if(i!==-1)focus(i,false)
  })
  root.addEventListener('focusin',e=>{
    const row=e.target.closest('.option')?.querySelector('[data-nav]')
    const i=items.indexOf(row||e.target)
    if(i!==-1&&m.screen!=='select')focus(i)
  })
  root.addEventListener('input',e=>{
    if(e.target.id==='transport'){
      m.film.time=Number(e.target.value)
      action('scrub')
    }
  })
  function changeLine(){
    root.style.setProperty('--line',LINES[m.line].color)
  }
  function draw(keep=false){
    if(m.film)m.film.seeking=false
    const scroll=keep?root.querySelector('[data-scroll]')?.scrollTop:0
    const index=keep?active:0
    const buttons=()=>[...root.querySelectorAll('button')]
    const keyboardFocus=keep&&root.contains(document.activeElement)?buttons().indexOf(document.activeElement):-1
    const screen=m.screen
    panel=null
    document.documentElement.lang=localeTags[m.settings.locale]
    document.title={ko:'더스트웨이크 · 프리라이드 다운힐',en:'Dustwake · Freeride Descent',zh:'Dustwake · 自由下坡'}[m.settings.locale]
    changeLine()
    root.dataset.screen=screen
    root.innerHTML=(!m.hud&&['ride','tutorial','crash','replay','results','runout'].includes(screen))?'':pages[screen](m)
    if(screen==='select')placeLabels(root)
    if(m.hud&&screen==='ride'&&m.drill?.challenge){
      root.querySelector('.in-ride').insertAdjacentHTML('beforeend',challengeNote(m))
    }
    if(m.capture)for(const el of root.querySelectorAll('.mapping>:not(.pending)'))el.inert=true
    if(scroll&&root.querySelector('[data-scroll]'))root.querySelector('[data-scroll]').scrollTop=scroll
    items=[...root.querySelectorAll('[data-nav]')]
    if(screen==='results')items.push(...root.querySelectorAll('[data-prize],[data-switch],[data-tip]'))
    if(screen==='comparison')items.push(...root.querySelectorAll('.claim'))
    if(screen==='title'||screen==='ready')items.push(...root.querySelectorAll('.tools button'))
    if(screen==='ready')items.push(...root.querySelectorAll('.pace-toggle'))
    if(screen==='pause')items.push(...root.querySelectorAll('.skip-row button'))
    focus(screen==='select'?m.line:index,false)
    if(screen==='challenges')panel=challengePanel(m,root)
    if(keyboardFocus>=0)buttons()[keyboardFocus]?.focus({preventScroll:true})
    if(m.hud){
      if(['ride','tutorial'].includes(screen))panel=instrumentPanel(root,m)
      if(screen==='replay')panel=filmHud(m,root)
    }
  }
  return {
    draw,focus,changeLine,
    tick(b){panel?.(m.screen==='replay'?b:m.screen==='tutorial'?lessonText(m):'')},
    focused(){return root.contains(document.activeElement)?document.activeElement.dataset?.action:null},
    scrollBy(dir){
      const pane=root.querySelector('[data-scroll]')
      if(!pane||pane.scrollHeight<=pane.clientHeight+6)return false
      if(dir<0?pane.scrollTop<1:pane.scrollTop+pane.clientHeight>=pane.scrollHeight-1)return false
      pane.scrollBy(0,dir*pane.clientHeight*.46)
      return true
    },
    move(delta){
      if(root.contains(document.activeElement))document.activeElement.blur()
      focus(active+delta)
    },
    selected(){
      return items[active]?.dataset.action
    },
    setting(){return items[active]?.dataset.action},
    get active(){return active}
  }
}

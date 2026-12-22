import {locales} from './locale.js'
import {Ride} from './run.js'
import {KITS,unlocked} from './kits.js'
import {LINES} from './course.js'
import {readSave,recordResult,writeSave} from './storage.js'
import {adjust,cameras} from './ui/options.js'
import {createReplay,jumpTo,practiceTarget,atSign} from './replay.js'
import {editBinding} from './bindings.js'
import {lessonStart} from './lesson.js'
import {clamp} from './math.js'
import {trickSession} from './trickSession.js'
import {createPacer} from './pace.js'
import {readGhost,writeGhost} from './ghost.js'

const menuScreens=['title','kits','select','settings','controls','bindings','pause','results','crash','trained','ready','comparison','challenges']
const cycle=(a,i)=>a[(i+1)%a.length]
export const riding=screen=>screen==='ride'||screen==='tutorial'
export function model(params){
  const coarse=matchMedia('(pointer: coarse)').matches
  const data=readSave(undefined,coarse?'balanced':'high')
  const {settings}=data
  if(['low','balanced','high'].includes(params.get('quality')))settings.quality=params.get('quality')
  if(params.has('distortion')&&Number.isFinite(+params.get('distortion')))settings.distortion=clamp(+params.get('distortion'))
  if(params.has('touch'))settings.touch=params.get('touch')==='1'
  if(locales.includes(params.get('lang')))settings.locale=params.get('lang')
  if(params.has('guide'))settings.guide=params.get('guide')!=='0'
  if(['off','guide','best'].includes(params.get('ghost')))settings.ghost=params.get('ghost')
  if(params.get('view')!=='kits'&&params.has('kit')&&KITS[+params.get('kit')])settings.kit=+params.get('kit')
  const cam=cameras.concat('drone','track').includes(params.get('cam'))?params.get('cam'):settings.camera
  const line=clamp(Math.trunc(+params.get('line')||0),0,2)
  return {...data,screen:'',device:coarse?'touch':'keyboard',coarse,
    get touch(){return settings.touch||this.device==='touch'||this.coarse&&this.device!=='gamepad'},
    stack:[],line,pacer:createPacer({read:readGhost,write:writeGhost}),pace:null,feature:0,mode:'practice',attempt:1,runs:[],reels:[],recap:0,newBest:null,stage:0,lesson:0,
    ride:new Ride(line),playScreen:'ride',cam,film:null,
    auto:params.get('autopilot')==='1',frozen:params.get('freeze')==='1',
    pilot:{tricks:params.get('tricks')==='1'},hud:params.get('hud')!=='0',
    testing:params.has('ghost')||params.has('kit')||params.has('autopilot')||params.has('freeze')||params.has('t')||params.has('view')}
}
export function session(m,{ui,sound,reframe,reset,redraw}){
  const s=m.settings
  const persist=()=>{if(!m.testing)writeSave(m)}
  function open(name,keep=false){
    m.screen=name
    if(riding(name))m.playScreen=name
    if(name==='select')reframe()
    if(['ready','ride','pause'].includes(name))m.pace=m.pacer?.attach(m)??null
    else if(!['settings','bindings','controls'].includes(name))m.pace=null
    ui.draw(keep)
    redraw()
  }
  function load(line=m.line,feature=0){
    m.line=line
    m.ride=new Ride(line,feature)
    m.ride.kit=s.kit
    m.cam=s.camera
    m.film=null
    m.stage=0
    m.playScreen='ride'
    reset()
  }
  function clearEvent(){
    m.stack=[]
    m.drill=null
    m.board=null
    m.runs=[]
    m.reels=[]
    m.attempt=1
    m.recap=0
    m.newBest=null
  }
  function newGame(){
    clearEvent()
    m.auto=false
    load(m.line,m.mode==='practice'?Math.max(0,m.feature-1):0)
    open('ready')
  }
  function cover(){
    const chosen=m.board?.previous??(m.playScreen==='tutorial'?0:m.line)
    clearEvent()
    m.feature=0
    m.auto=false
    load(0)
    m.line=chosen
    m.cam='helmet'
    m.titleTime=0
    m.ride.simulate(8.56)
    open('title')
  }
  function learn(index=0){
    clearEvent()
    m.mode='practice'
    m.auto=false
    m.lesson=index
    const {line,gate}=lessonStart(index)
    m.feature=gate?gate+1:0
    load(line,gate)
    if(index)m.cam='coach'
    open('tutorial')
  }
  function finish(rolling=false){
    if(m.drill?.challenge)return tricks.finish()
    if(m.drill)return open('comparison')
    const r=m.ride.result()
    m.runs[m.attempt-1]=r
    m.newBest={}
    if(!m.auto&&!m.testing){
      const previous=m.records[r.line].time
      m.newBest=recordResult(m,r)
      if(m.newBest.medal)sound.play('medal')
      persist()
      if(!r.partial&&r.finished&&previous)m.newBest.delta=r.time-previous
      if(m.newBest.time)m.pacer?.save(m.ride)
    }
    m.recap=m.attempt-1
    m.reels[m.recap]={ride:m.ride,best:m.newBest}
    open(rolling?'runout':'results')
  }
  // Keep the original ride, including its film and any personal bests.
  // A line change between attempts is still part of the same event.
  const choosingAgain=()=>m.mode==='competition'&&m.attempt===2&&m.runs.length===1
  function showRun(index){
    const reel=m.reels[index]
    if(!reel)return
    m.recap=index
    m.ride=reel.ride
    m.line=m.ride.line
    m.newBest=reel.best
    m.cam=s.camera
    reset()
    open('results')
  }
  function runTwo(){
    m.attempt=2
    m.auto=false
    m.feature=0
    load()
    open('ready')
  }
  // Step out of a recording without touching either rider's scorecard.
  // The new attempt lasts just one takeoff, including the roll-in.
  function practiceJump(ready=true){
    if(!m.drill){
      const target=practiceTarget(m.film)
      if(!target)return
      const gate=LINES[m.line].features.findIndex(f=>f.s===target.feature.s)
      if(gate<0)return
      m.drill={target,gate,film:m.film,mode:m.mode,ride:m.ride,auto:m.auto,tries:0}
      m.auto=false
      m.mode='practice'
    }
    const cam=m.cam
    load(m.drill.ride.line,m.drill.gate)
    if(!ready)m.cam=cam
    m.drill.tries++
    open(ready?'ready':'ride')
  }
  function returnToFilm(){
    const {film,mode,ride,auto}=m.drill
    m.drill=null
    m.line=ride.line
    m.mode=mode
    m.ride=ride
    m.auto=auto
    m.film=film
    film.paused=true
    film.hidden=false
    reset()
    open('replay')
  }
  function configure(key,dir=1){
    // A challenge starts in the pole view. Camera changes here persist
    // across attempts but leave the normal riding preference alone.
    if(key==='camera'&&m.drill?.challenge){
      const local={camera:m.board.view}
      adjust(local,key,dir)
      m.board.view=m.cam=local.camera
      if(m.screen==='settings')open(m.screen,true)
      else redraw()
      return
    }
    adjust(s,key,dir)
    if(key==='ghost'&&m.screen==='ready'&&s.ghost==='best'&&!m.pacer?.best(m,m.line))adjust(s,key,dir)
    if(key==='sound'&&s.sound&&!s.volume)s.volume=.8
    if(key==='camera'&&m.stack[0]!=='title')m.cam=s.camera
    if(key==='quality')reframe()
    persist()
    open(m.screen,true)
  }
  function retry(top=false){
    if(m.drill?.challenge)return tricks.begin()
    if(m.drill){sound.play('retry');return practiceJump(false)}
    if(m.playScreen==='tutorial')return learn(m.lesson)
    if(m.mode==='competition'){
      clearEvent()
      top=true
    }
    if(top){m.ride.reset();m.feature=0}
    else m.ride.retry()
    reset()
    sound.play('retry')
    open('ride')
  }
  function changeFeature(delta){
    if(m.mode!=='practice'||m.playScreen==='tutorial'||m.drill)return
    const n=LINES[m.line].features.length
    if(m.screen==='select'){
      m.feature=(m.feature+delta+n+1)%(n+1)
      open('select')
    }else if(['ride','pause','ready','crash'].includes(m.screen)){
      const gate=clamp(m.ride.gate.index+delta,0,n-1)
      m.feature=gate+1
      m.ride.reset(gate)
      reset()
      open('ready')
    }
  }
  const tricks=trickSession(m,{open,load,reset,clearEvent,cover,persist,sound})
  function action(name){
    const screen=m.screen
    const ride=riding(screen)
    const [key,value]=name.split('.')
    const competition=m.mode==='competition'
    if(screen==='bindings'&&editBinding(m,key,value,{open,persist,ui,sound}))return
    if(screen==='runout'){
      if(['confirm','back','results','pause'].includes(key))open('results')
      return
    }
    if(key==='scrub'){redraw();return}
    if(key==='mute'){
      s.sound=!s.sound||s.volume===0
      if(s.sound&&!s.volume)s.volume=.8
      persist()
      if(menuScreens.includes(screen))ui.draw(true)
      return
    }
    if(key==='guide'&&screen==='replay'){
      m.film.hidden=!m.film.hidden
      ui.draw()
      redraw()
      return
    }
    if(key==='guide'){
      s.guide=!s.guide
      persist()
      if(screen==='settings')ui.draw(true)
      return
    }
    if(key==='camera'){
      if(screen==='replay'){
        const opts=['',...cameras,'drone','track']
        m.film.override=cycle(opts,opts.indexOf(m.film.override))
        ui.draw()
        redraw()
      }else if(ride||['ready','pause','settings'].includes(screen)){
        configure('camera')
      }
      return
    }
    if(key==='language')return configure('locale')
    if(key==='kits'){
      m.stack.push(screen)
      m.preview={id:KITS[value]?Number(value):s.kit}
      reset()
      open('kits')
      return
    }
    if(screen==='kits'){
      const p=m.preview
      if(key==='confirm'&&ui.focused())return action(ui.focused())
      if(key==='back'||key==='pause'){
        reset()
        open(m.stack.pop()||'title')
      }else if(key==='equip'||key==='confirm'){
        if(!unlocked(m.records,p.id))return
        if(p.id===s.kit)return action('back')
        s.kit=p.id
        persist()
        sound.play('select')
        open('kits')
      }else if(key==='left'||key==='right'){
        p.angle=(p.angle??p.az??1.21)+(key==='left'?-1:1)*Math.PI/7
        redraw()
      }else if(['preview','up','down'].includes(key)){
        p.id=key==='preview'?Number(value):(p.id+(key==='up'?-1:1)+KITS.length)%KITS.length
        sound.play('click')
        open('kits')
      }
      return
    }
    if(key==='confirm'&&ui.focused())return action(ui.focused())
    if(tricks.action(key,value))return
    if(m.drill?.challenge&&screen==='comparison'&&(key==='back'||key==='pause'))return tricks.show(m.board.i)
    if(m.drill&&(key==='toFilm'||(key==='back'||key==='pause')&&['ready','comparison'].includes(screen)))return returnToFilm()
    if(screen==='replay'){
      redraw()
      if(key==='retry'||key==='practiceJump')return practiceJump()
      if(key==='previous'||key==='next'||key==='mark')jumpTo(m.film,key,+value)
      if(key==='rate'||key==='down'){
        const speeds=[0,.25,.5,1,2]
        m.film.rate=cycle(speeds,speeds.indexOf(m.film.rate))
        ui.draw()
      }
      if((key==='highlight'||key==='up')&&m.film.highlight!==null){
        m.film.time=Math.max(0,m.film.highlight-1.68)
        m.film.paused=false
        m.film.rate=0
        ui.draw()
      }
      if(key==='back'){
        const end=m.film.review?'crash':'results'
        m.cam=m.film.returnCam??s.camera
        m.film=null
        reset()
        open(end)
        return
      }
      if(key==='pause'||key==='confirm'){
        if(m.film.time>=m.film.duration)m.film.time=m.film.reviewStart??0
        m.film.paused=!m.film.paused
        ui.draw()
      }
      if(key==='left'||key==='right')m.film.time=clamp(m.film.time+(key==='left'?-3:3),0,m.film.duration)
      return
    }
    if(key==='confirm'){
      if(screen==='ready')return action(ui.selected()||'drop')
      if(screen==='select')return action('start')
      const selected=ui.selected()
      if(selected)return action(selected)
      return
    }
    if(['up','down','left','right'].includes(key)){
      const dir=key==='up'||key==='left'?-1:1
      const lateral=key==='left'||key==='right'
      sound.play('click')
      if(['controls','results','comparison'].includes(screen)&&!lateral&&ui.scrollBy(dir))return
      if(screen==='select'){
        if(lateral&&!competition)changeFeature(dir)
        else action('line.'+(m.line+dir+3)%3)
      }else if(screen==='settings'&&lateral){
        const field=ui.setting()?.split('.')[1]
        if(field)configure(field,dir)
      }else ui.move(dir)
      return
    }
    if(['retry','restart'].includes(key)){
      if(ride||['pause','crash','ready','comparison'].includes(screen))retry(key==='restart')
      return
    }
    if(key==='previous'||key==='next')return changeFeature(key==='next'?1:-1)
    if(key==='back'||key==='pause'){
      sound.play('click')
      if(ride)open('pause')
      else if(screen==='pause')open(m.playScreen)
      else if(['settings','controls','bindings'].includes(screen))open(m.stack.pop()||'title')
      else if(screen==='ready')open('select')
      else if(screen==='select'&&choosingAgain()){
        m.attempt=1
        showRun(0)
      }
      else if(screen==='crash'&&competition)finish()
      else if(screen!=='title')cover()
      return
    }
    sound.play('select')
    if(key==='title')return cover()
    if(key==='practice'||key==='competition'){
      m.mode=key
      m.feature=0
      m.cam=s.camera
      open('select')
    }else if(key==='learn')learn()
    else if(key==='drill')learn(+value)
    else if(key==='select'){
      if(m.playScreen==='tutorial')m.line=0
      m.feature=0
      m.playScreen='ride'
      m.cam=s.camera
      if(competition&&m.attempt===1&&m.runs.length===1)m.attempt=2
      else clearEvent()
      open('select')
    }
    else if(key==='recap')showRun(1-m.recap)
    else if(key==='line'){m.line=Number(value);m.feature=0;open('select')}
    else if(key==='feature'){m.feature=Number(value);open('select')}
    else if(key==='second'||key==='start'&&choosingAgain())runTwo()
    else if(key==='start'||key==='again')newGame()
    else if(key==='drop'&&screen==='ready'){
      sound.play('start')
      open('ride')
    }else if(key==='resume')open(m.playScreen)
    else if(key==='bindings'){
      m.stack.push(screen)
      m.mapDevice=m.device==='gamepad'?'pad':'keys'
      m.changed=null
      open('bindings')
    }
    else if(key==='settings'||key==='controls'){m.stack.push(screen);open(key)}
    else if(key==='set'||key==='less')configure(value,key==='set'?1:-1)
    else if(key==='skip'){
      if(screen==='tutorial')newGame()
      else{
        m.ride.retries=1
        m.cam=s.camera
        open('ride')
      }
    }
    else if(key==='results')finish()
    else if(key==='reviewJump'&&screen==='results'){
      const film=m.film=createReplay(m.ride)
      const jump=film.jumps.find(j=>j.feature?.s===Number(value))
      if(!jump)return
      film.time=jump.start
      film.rate=.5
      reset()
      open('replay')
    }
    else if(key==='review'&&screen==='crash'){
      // Keep both the checkpoint and the unsubmitted scorecard intact.
      const film=m.film=createReplay(m.ride)
      film.review=true
      film.returnCam=m.cam
      const sign=atSign(m.ride)
      const before=film.stop-Math.max(2.6,(m.ride.b.crashHit?.air||0)+1)
      film.time=film.reviewStart=Math.max(0,sign?Math.min(before,sign.time-.45):before)
      film.override='pole'
      film.rate=.5
      reset()
      open('replay')
    }
    else if(key==='replay'){m.film=createReplay(m.ride);reset();open('replay')}
  }
  return {open,load,action,cover,finish,learn,newGame}
}

import assert from 'node:assert/strict'
import {FINISH, LINES,center,width,height} from '../src/course.js'
import {wrap} from '../src/math.js'
import {chassisYaw,landing,pilot,spawn,step,DT} from '../src/physics.js'
import {Ride,checkpoints,replayState} from '../src/run.js'
import {marks,judgeJump,scoreCard,standings,medalFor,liveField,reviewPick} from '../src/judging.js'
import {readSave,writeSave,recordResult,sanitize} from '../src/storage.js'
import {KITS,unlocked,collection} from '../src/kits.js'
import {run,ranges} from '../tools/ride.mjs'

import {createReplay,replayView,rollOut,jumpTo,atSign} from '../src/replay.js'
import {lessonRate,lessonInput,teach,lessonStart,demonstrate} from '../src/lesson.js'
import {session} from '../src/session.js'
import {profile} from '../src/ui/profile.js'
import {runInputTests,testRemap} from './input.mjs'
import {runGhostTests} from './ghost.mjs'
import {createPacer,paceFrame,clockAt} from '../src/pace.js'
import {assign,DEFAULT_MAP} from '../src/bindings.js'
import {advice,releaseCue} from '../src/coach.js'
import {MOVES} from '../src/tricks.js'
import {challengeInput,challenges,completed,earnStar,example,exampleInput,passed,totalStars} from '../src/challenges.js'

import {locales,localeTags,placeName,tr} from '../src/locale.js'
import {adjust} from '../src/ui/options.js'

let checks=0
function test(name,fn){
  fn()
  console.log('PASS',name)
  checks++
}

test('Korean is the default; locale changes and existing saves round-trip',()=>{
  const {settings}=sanitize(null)
  assert.equal(settings.locale,'ko')
  for(const locale of locales){
    assert.equal(sanitize({settings:{locale}}).settings.locale,locale)
    assert.ok(localeTags[locale])
  }
  const m={settings}
  assert.equal(tr(m,'Competition','競賽模式'),'대회')
  assert.equal(tr(m,'Run 2/2','第 2 趟，共 2 趟'),'2차 주행 / 총 2회')
  assert.equal(placeName(m,LINES[0].name),'허니컴')
  adjust(settings,'locale',1)
  assert.equal(tr(m,'Competition','競賽模式'),'Competition')
  adjust(settings,'locale',1)
  assert.equal(tr(m,'Competition','競賽模式'),'競賽模式')
  adjust(settings,'locale',1)
  assert.equal(settings.locale,'ko')
})

test('pause profile follows the live route and shows approach speeds before every gap',()=>{
  for(const {id,features} of LINES){
    const ride=new Ride(id)
    const model={line:id,ride,settings:{locale:'en'}}
    for(const f of features){
      while(ride.b.s<f.s-5&&!ride.b.crash)ride.advance(pilot(ride.b))
      const markup=profile(model)
      assert.ok(!markup.includes('NaN'))
      assert.match(markup,new RegExp(f.name))
      if(f.span)assert.ok(markup.includes(f.approach.join('–')))
    }
    ride.simulate(2)
    model.settings.locale='zh'
    assert.ok(profile(model).includes('終點'))
  }
})

test('keyboard, gamepad, mouse, touch and input cancellation',runInputTests)
test('compact ghost recordings round-trip through separate bounded saves',runGhostTests)
test('ghost timing follows branch, section start and retry without giving away a lead',()=>{
  const pacer=createPacer()
  const m={...readSave({getItem:()=>null}),mode:'practice',playScreen:'ride',pacer}
  assert.equal(m.settings.ghost,'off')
  assert.equal(pacer.attach(m),null)
  for(const line of [0,1,2]){
    const r=m.ride=new Ride(line),b=r.b
    m.settings.ghost='best'
    assert.equal(pacer.attach(m),null)
    m.settings.ghost='guide'
    const coach=pacer.attach(m)
    assert.ok(coach.track.frames.at(-1).s<33)
    let prev=-1
    for(let i=0;i<90*120&&!b.finished;i++){
      r.advance(pilot(b,{tricks:true}))
      if(i%12)continue
      const sample=paceFrame(coach,b)
      if(b.s<FINISH-30){
        assert.ok(sample)
        assert.ok(sample.pose.s>b.s+5.8)
        assert.ok(prev===-1||sample.pose.s<prev+4.5)
        assert.equal(sample.pose.line,line)
        prev=sample.pose.s
      }
    }
    assert.ok(b.finished)
    assert.equal(coach.track.duration,b.time)
    assert.equal(paceFrame(coach,b),null)
    pacer.save(r)
    recordResult(m,r.result())
    m.settings.ghost='best'
    assert.equal(pacer.best(m,line).duration,b.time)
    const test=m.ride=new Ride(line,5)
    const pace=pacer.attach(m)
    const start=test.b
    assert.equal(paceFrame(pace,start),null)
    assert.equal(pace.delta,0)
    assert.ok(paceFrame(pace,{...start,time:.85}).opacity>.97)
    assert.ok(Math.abs(pace.delta-.85)<1e-5)
    test.simulate(12)
    const prior=clockAt(pace.track.frames,test.b.s)
    assert.ok(test.gate.index>5)
    const reopened=pacer.attach(m)
    paceFrame(reopened,test.b)
    assert.equal(reopened.delta,test.b.time+pace.offset-prior)
    test.retry()
    const retry=pacer.attach(m)
    assert.equal(paceFrame(retry,test.b),null)
    assert.ok(Math.abs(retry.delta)<1e-8)
  }
  m.mode='competition'
  assert.equal(pacer.attach(m),null)
  m.mode='practice'
  m.playScreen='tutorial'
  assert.equal(pacer.attach(m),null)
  m.playScreen='ride'
  m.drill={}
  assert.equal(pacer.attach(m),null)
})
test('custom layouts drive the bike and edit capture consumes button presses',testRemap)
test('binding swaps round-trip and damaged layouts keep every action reachable',()=>{
  const data=readSave({getItem:()=>null})
  const map=data.settings.bindings
  assign(map.keys,'front','KeyJ')
  assign(map.keys,'guide','KeyS')
  assign(map.keys,'pump','Digit5')
  assign(map.pad,'mute',0)
  assign(map.mouse,'front',4)
  let text=''
  const store={getItem:()=>text,setItem:(_,s)=>text=s}
  assert.ok(writeSave(data,store))
  assert.deepEqual(readSave(store),data)
  text=JSON.stringify({settings:{bindings:{
    keys:{pedal:'Escape',front:'KeyS',left:'KeyS',right:'<input>'},
    pad:{retry:9,front:7},mouse:{pump:'2',pedal:4}
  }}})
  const restored=readSave(store).settings.bindings
  for(const [device,layout] of Object.entries(restored)){
    assert.deepEqual(Object.values(layout).sort(),Object.values(DEFAULT_MAP[device]).sort())
  }
})

test('timing lane, arch and run-out contain hard turns on either side',()=>{
  for(const assist of [0,.9])for(const steer of [-1,1]){
    const u={pedal:1,steer,assist}
    const deck=spawn()
    for(let i=0;i<4/DT&&deck.s<7.5;i++){
      step(deck,u)
      assert.ok(Math.abs(deck.x)<(deck.s<5.9?1.1:2.36))
    }
    assert.ok(deck.s>7.45)
    for(const s of [1165,1182,1185,1194]){
      const tape=spawn(0,s,20)
      for(let i=0;i<5/DT&&!tape.finished;i++){
        step(tape,u)
        assert.ok(Math.abs(tape.x)<4.16)
      }
      assert.ok(tape.finished)
      for(let t=0;t<1.81;t+=.025)assert.ok(Math.abs(rollOut(tape,t).x)<4.2)
    }
  }
})

test('an airborne finish preserves the vertical arc in the film',()=>{
  const ride=new Ride(0,13)
  while(!ride.b.finished&&!ride.b.crash&&ride.b.time<20)ride.advance({pedal:1,pump:ride.b.s<1197})
  assert.ok(!ride.b.grounded&&ride.b.finished)
  const film=createReplay(ride)
  film.time=film.stop
  const last=replayView(film).b
  assert.ok(last.y>.08&&Math.abs(last.y-ride.b.y)<1e-8)
  film.time+=.6
  assert.ok(replayView(film).b.grounded)
})

test('terrain is finite across the venue and continuous at the edges',()=>{
  for(let s=-5;s<FINISH+50;s+=.5){
    for(const x of [-180,-80,-14,-6,0,6,17,65,125,210]){
      const y=height(x,s)
      assert.ok(Number.isFinite(y)&&y>-100&&y<400)
      assert.ok(Math.abs(y-height(x,s+.0001))<.02,'station '+s+' offset '+x)
    }
    for(let i=0;i<3;i++)for(const sign of [-1,1]){
      const x=center(i,s)+sign*width(i,s)
      assert.ok(Math.abs(height(x-.0001,s)-height(x+.0001,s))<.005,'edge '+i+' at '+s)
    }
  }
})

for(const l of LINES){
  test(l.name+' completes on player inputs at 120 Hz',()=>{
    const r=run(l.id)
    assert.equal(r.finished,true,l.name+' stopped at '+r.s+' '+r.crash)
    assert.ok(r.time>=60&&r.time<180)
    assert.ok(r.maxDev<1,'pilot left the packed line')
    assert.equal(r.events.filter(e=>e.type==='finish').length,1)
    for(const f of l.features.filter(f=>f.knots)){
      assert.ok(r.events.some(e=>e.type==='land'&&Math.abs(e.lip-f.s)<.32),f.name+' not jumped')
    }
  })
  test(l.name+' has a contiguous speed window at every feature',()=>{
    for(const f of l.features){
      const windows=ranges(l.id,f)
      assert.ok(windows.some(([a,b])=>b-a>=4),f.name+' windows '+JSON.stringify(windows))
    }
  })
}
test('landing grades respond to impact and attitude',()=>{
  assert.equal(landing(6,0,0,0),'clean')
  assert.equal(landing(9,0,0,0),'heavy')
  assert.equal(landing(12,0,0,0),'sketchy')
  assert.equal(landing(16,0,0,0),'crash')
  assert.equal(landing(3,Math.PI,0,0),'crash')
  assert.equal(landing(3,2*Math.PI,0,0),'clean')
  assert.equal(landing(3,0,1.6,0),'crash')
  assert.equal(landing(8,0,0,0,1),'crash')
  assert.equal(landing(1,0,0,0,1),'crash')
})

test('steering through a lip, preparing the next turn and deliberate aerial inputs',()=>{
  function hop(steer,assist=.9){
    const b=spawn(0,47.92,14)
    while(!b.landing&&b.time<2)step(b,{steer:steer(b.time),assist})
    return b
  }
  for(const raw of [.04,.065,.113,.14,.31,1]){
    const b=hop(()=>raw)
    assert.equal(b.spin,0)
    assert.equal(b.landing,'clean')
  }
  assert.equal(hop(t=>Number(t>.81)).landing,'clean')
  const crossed=hop(t=>Number(t>.81),0)
  assert.equal(crossed.crash,'Sideways')
  assert.ok(crossed.yaw-crossed.heading>.95)
  const spin=hop(t=>t<.04?.13:t<.09?.04:Number(t<.81))
  assert.equal(spin.landing,'clean')
  assert.equal(spin.spins,1)
})

test('approach cues work on delayed pedals and never ask for an airborne fork turn',()=>{
  for(const {id} of LINES)for(const delay of [.16,.24,.32]){
    const ride=new Ride(id),b=ride.b,q=[]
    let last='',u={},turn=false
    while(!b.crash&&!b.finished&&b.time<120){
      const f=ride.nextFeature,a=advice(b,f)?.action||''
      if(a==='fork'){
        assert.ok(b.grounded&&b.s>=84)
        turn=true
      }
      if(a!==last){
        last=a
        q.push({t:b.time+delay,brake:a==='brake',pump:!!f?.preload})
      }
      while(q.length&&q[0].t<=b.time)u=q.shift()
      ride.advance({steer:pilot(b).steer,front:+!!u.brake,pedal:+!u.brake,pump:u.pump})
    }
    assert.ok(turn&&b.finished,id+' at '+delay+' stopped at '+b.s)
  }
})

test('a rider can pedal from a stop in the roller after Stepwell',()=>{
  for(let s=474;s<491;s+=2){
    const b=spawn(0,s)
    while(!b.crash&&b.time<7&&b.s<500)step(b,{pedal:1,steer:pilot(b).steer})
    assert.ok(b.s>=500)
  }
})

test('full-speed spin and grab cues leave a quarter second to respond',()=>{
  for(const {id} of LINES){
    const {b}=new Ride(id)
    while(!b.crash&&!b.finished&&b.time<120){
      step(b,pilot(b))
      if(!b.events.some(e=>e.type==='jump'))continue
      for(const move of ['spin','nohand','extend']){
        const flight=structuredClone(b)
        let end=Infinity
        while(!flight.grounded&&flight.airTime<4){
          if(releaseCue(flight))end=Math.min(end,flight.airTime+.25)
          const held=flight.airTime>.06&&flight.airTime<end
          step(flight,{assist:.9,steer:Number(held&&move==='spin'),
            grab:held&&move!=='spin'?move:''})
        }
        assert.ok(!flight.crash&&end<Infinity)
        assert.equal(flight.airTricks[0]?.name,move)
      }
    }
  }
})

test('default assist absorbs a late turn and a spin still works with diagonal stick drift',()=>{
  for(const {id} of LINES){
    const r=new Ride(id),b=r.b
    let launch
    while(!b.finished&&b.time<120&&!b.crash){
      for(const e of r.advance(pilot(b))){
        if(e.type==='jump')launch=structuredClone(b)
        if(e.type!=='land')continue
        for(const spin of [true,false]){
          const c=structuredClone(launch)
          while(!c.grounded&&c.airTime<4){
            const steer=spin?Number(c.airTime>.075&&c.airTime<.79):Number(c.airTime>e.air-.48)
            step(c,{assist:.9,steer,shift:spin?.2:0})
          }
          assert.equal(c.crash,'',c.launch+' '+spin)
          assert.equal(c.spins,+spin)
        }
      }
    }
  }
})

test('two different tricks can be chained across the recovery of a barspin',()=>{
  const b=spawn(2,470.9,18)
  while(!b.landing&&b.time<3)step(b,{grab:b.airTime<.1?'':b.airTime<.48?'barspin':'tailwhip'})
  assert.equal(b.landing,'clean')
  assert.deepEqual(b.airTricks.map(t=>t.name),['barspin','tailwhip'])
})

test('a backflip and a reverse frontflip are two completed turns',()=>{
  const b=spawn(2,470.9,17)
  while(!b.landing&&b.time<3){
    const t=b.airTime
    step(b,{shift:t<.8?-1:t<.91?0:t<1.71?1:0})
  }
  assert.equal(b.landing,'clean')
  assert.equal(b.flips,2)
  assert.equal(b.flipIndex,0)
  assert.deepEqual(b.airTricks.map(t=>t.name),['backflip','frontflip'])
})

test('a glancing contact inside a gap or against a drop face is a crash',()=>{
  for(const {id,features} of LINES)for(const f of features.filter(f=>f.span||f.fall)){
    const b=spawn(id,f.s-.01,1.1)
    for(let i=0;i<300&&!b.landing;i++)step(b,{pedal:1})
    assert.equal(b.landing,'crash',f.name)
    assert.equal(b.crash,f.span?'Cased the gap':'Short drop')
    assert.equal(b.contact,f)
  }
})

test('signed approach speeds work at both ends of each gap board',()=>{
  for(const {id,features} of LINES)for(const f of features.filter(f=>f.span)){
    for(const speed of f.approach)for(const dist of [26,35])for(const pedal of [0,1]){
      const b=spawn(id,f.s-dist,speed/3.6)
      for(let i=0;i<750&&!b.landing&&!b.crash;i++){
        step(b,{steer:pilot(b).steer,pedal,pump:f.preload&&f.s-b.s<24})
      }
      assert.ok(b.landing&&!b.crash&&b.s>=f.s+f.span,f.name+' at '+speed)
    }
  }
})

test('steering is needed, skids separate wheel speeds and recorded wheel angles persist',()=>{
  const r=new Ride()
  for(let n=0;n<2300&&!r.b.crash;n++)r.advance({pedal:1,assist:.9})
  assert.ok(r.b.crash)
  assert.ok(r.b.s>50&&r.b.s<220)
  for(const brake of ['front','rear']){
    const b=spawn(1,162,17)
    b.x=center(1,162)+width(1,162)*1.16
    for(let n=0;n<26;n++)step(b,{[brake]:1})
    assert.ok((b.frontWheel-b.rearWheel)*(brake==='rear'?1:-1)>.2)
  }
  const v=new Ride()
  for(let n=0;n<160;n++)v.advance({pedal:1,rear:Number(n>111)})
  const result=replayState(v.frames,v.b.time)
  assert.equal(result.rearWheel,v.b.rearWheel)
  assert.ok(result.frontWheel>result.rearWheel)
})

for(const {id,name,features} of LINES){
  test(name+' exhibition, playback and approach gates',()=>{
    const ride=new Ride(id)
    ride.simulate(110,{tricks:true})
    const r=ride.result()
    assert.equal(r.finished,true)
    assert.ok(r.moves>=6)
    assert.ok(ride.card.landings.at(-1).gain>=1)
    assert.equal(ride.card.cleared,features.length)
    assert.ok(r.marks.total>=70&&r.marks.total<=100)
    assert.ok(r.moment.air>.8)
    const gates=checkpoints(id)
    assert.equal(gates.length,features.length)
    for(const g of gates){
      const practice=new Ride(id,g.index)
      practice.simulate(8)
      assert.equal(practice.b.crash,'',features[g.index].name)
      assert.ok(practice.b.s>=features[g.index].s)
    }
    const replay=replayState(ride.frames,r.moment.time-r.moment.air*.5)
    assert.equal(replay.grounded,false)
    assert.ok(replay.airHeight>0)
    assert.ok(Number.isFinite(replay.yaw+replay.pitch+replay.lean+replay.gaze+replay.frontSlide))
    const gate=ride.gate
    ride.retry()
    assert.equal(ride.b.s,gate.s)
    assert.equal(ride.result().partial,true)
    assert.ok(ride.frames.at(-1).time<r.time)
  })
}
test('a late grab and crossed-up wheels are risky, deliberate releases bank moves',()=>{
  const b=spawn(0,47.91,15)
  for(let i=0;i<300&&!b.crash&&!b.landing;i++){
    step(b,{grab:'extend',spin:.32},DT)
  }
  assert.equal(b.landing,'crash')
  const c=spawn(0,47.91,15)
  let moves
  for(let i=0;i<300&&!c.landing;i++){
    step(c,{grab:c.airTime<.48?'nohand':''},DT)
    moves=c.events.find(e=>e.type==='land')?.moves
  }
  assert.equal(moves[0].name,'nohand')
  assert.equal(c.landing,'clean')
})

test('a saved sideways landing realigns over several frames in the helmet and the recording',()=>{
  for(const [lip,start,end] of [[410,.475,1.425],[310,.35,1.30],[728,.425,1.875]]){
    const c=challenges.find(c=>c.feature.s===lip)
    const r=new Ride(c.line,c.gate),b=r.b
    let time
    for(let i=0;i<7/DT;i++){
      const old=chassisYaw(b)
      const steer=Number(b.airTime>=start&&b.airTime<end)
      r.advance(challengeInput(c,b,{steer}))
      if(!b.landing)continue
      time??=b.time
      assert.equal(b.landing,'sketchy')
      if(b.time===time)assert.ok(Math.abs(chassisYaw(b)-b.heading)>.7)
      assert.ok(Math.abs(wrap(chassisYaw(b)-old))<.15)
      if(r.frames.at(-1).time===b.time)assert.equal(r.frames.at(-1).yaw,chassisYaw(b))
      if(b.time-time>.22)break
    }
    assert.ok(time)
    assert.equal(chassisYaw(b),b.heading)
  }
})

test('all nine approach and fork combinations transfer the line, gates and score',()=>{
  for(let start=0;start<3;start++)for(let dest=0;dest<3;dest++){
    const ride=new Ride(start,2)
    const b=ride.b
    let entered=0
    const tap=dest===0?-1:dest===2?1.14:start===2?0:.45
    for(let i=0;i<540&&b.s<136&&!b.crash;i++){
      if(!entered&&b.s>=100)entered=b.time
      ride.advance({pedal:1,assist:.9,steer:entered&&b.time-entered<Math.abs(tap)?Math.sign(tap):0})
    }
    assert.equal(b.line,dest,start+' to '+dest)
    assert.equal(b.crash,'')
    assert.equal(ride.line,dest)
    assert.equal(ride.card.route,dest)
    assert.equal(ride.nextFeature,LINES[dest].features[3])
    ride.retry()
    assert.equal(ride.gate,checkpoints(dest)[2])
    assert.equal(ride.card.route,dest)
    assert.equal(ride.b.line,dest)
  }
})
test('a right turn as the trails split stays on the selected right line',()=>{
  for(const at of [100,102,104]){
    const ride=new Ride(2,2)
    let start
    while(!ride.b.crash&&ride.b.time<8&&ride.b.s<146){
      if(ride.b.s>=at)start??=ride.b.time
      ride.advance({pedal:1,steer:Number(ride.b.time-start<1),assist:.9})
    }
    assert.equal(ride.b.crash,'')
    assert.equal(ride.b.line,2)
  }
})
test('amplitude, style, control and fluidity have the expected order',()=>{
  const hit={grade:'clean',air:1.2,length:21,rise:3,drop:2,lip:186,moves:[{name:'nohand',hold:.2}]}
  const fresh=e=>judgeJump(scoreCard(0),e)
  const basic=fresh(hit)
  assert.ok(fresh({...hit,air:1.8,rise:7}).amplitude>basic.amplitude)
  assert.ok(fresh({...hit,moves:hit.moves.concat({name:'spin'})}).style>basic.style)
  assert.ok(fresh({...hit,grade:'heavy'}).style<basic.style)
  assert.equal(fresh({...hit,grade:'crash'}).style,0)
  const c=scoreCard(2)
  Object.assign(c,{cleared:14,distance:FINISH,style:100,amplitude:100,elapsed:70,finished:true})
  assert.equal(marks(c).total,100)
  c.penalty+=3
  const lower=marks(c).total
  assert.ok(lower<100)
  c.slow=3
  assert.ok(marks(c).total<lower)
  assert.deepEqual([0,54,70,84,93].map(medalFor),[0,1,2,3,4])
})
test('the style judge rewards variety throughout the run and limits flat hops',()=>{
  const trick=(...names)=>({air:1.2,length:22,rise:4,drop:3,grade:'clean',lip:194,
    moves:names.map(name=>({name,hold:0}))})
  const book=scoreCard(2)
  const big=trick('backflip','tailwhip','spin','table')
  const first=judgeJump(book,big).style
  const repeat=judgeJump(book,big).style
  assert.ok(first>repeat&&first<5.2)
  assert.ok(judgeJump(book,trick('barspin')).style>judgeJump(book,trick('table')).style)
  const fresh=scoreCard(2)
  for(let n=0;n<100;n++){
    const hop=judgeJump(fresh,{...big,lip:254})
    fresh.hopStyle+=hop.style
    fresh.hopAir+=hop.amplitude
  }
  assert.equal(fresh.hopAir,1)
  assert.equal(fresh.hopStyle,1.5)
  assert.equal(judgeJump(fresh,big).style,first)
})
test('adding a move never reduces later style, even in a crowded combo',()=>{
  const names=Object.keys(MOVES)
  const style=(a,b)=>{
    const card=scoreCard(0)
    const hit=(lip,keys)=>judgeJump(card,{grade:'clean',air:1.1,length:19,rise:3,drop:2,lip,
      moves:keys.map(name=>({name}))}).style
    return hit(48,a)+hit(186,b)
  }
  for(const a of names)for(const b of names)for(const c of names){
    const first=[a,b,c],later=['frontflip',b]
    const original=style(first,later)
    assert.ok(Math.abs(original-style(later,first))<1e-8)
    for(const extra of names)assert.ok(style([...first,extra],later)>=original-1e-8)
  }
})
test('committed bar and frame tricks require a new press on the next lip',()=>{
  for(const grab of ['barspin','tailwhip'])for(const continuous of [true,false]){
    const r=new Ride(0),b=r.b
    while(b.s<212&&!b.crash&&b.time<21){
      const u=pilot(b)
      if(continuous||!b.grounded)u.grab=grab
      r.advance(u)
    }
    assert.equal(b.crash,'')
    assert.equal(r.card.landings.length,2)
    assert.equal(r.result().moves,continuous?1:2)
  }
})
test('best of two, independent records and resilient storage',()=>{
  const data=readSave({getItem:()=>'{broken'})
  const run={line:1,finished:true,time:81,marks:{total:90,medal:3}}
  const faster={...run,time:74,marks:{total:70,medal:2}}
  const dnf={...run,finished:false,crashed:true}
  assert.equal(standings([run,faster])[0].player,true)
  assert.equal(standings([dnf,run])[0].player,true)
  assert.equal(standings([dnf,dnf]).at(-1).best,-1)
  recordResult(data,run)
  recordResult(data,faster)
  recordResult(data,{...run,time:32,partial:true})
  recordResult(data,dnf)
  assert.deepEqual(data.records[1],{score:90,time:74,medal:3,finishes:2,stars:[]})
  let memory
  const storage={setItem:(_,v)=>memory=v,getItem:()=>memory}
  data.settings.locale='zh'
  assert.equal(writeSave(data,storage),true)
  assert.deepEqual(readSave(storage),data)
  assert.equal(writeSave(data,{setItem(){throw Error('unavailable')}}),false)
})
test('riding kits follow eligible marks, including two rewards on one run',()=>{
  const read=raw=>readSave({getItem:()=>JSON.stringify(raw)})
  const data=read(null)
  const finish=(line,score,partial=false)=>recordResult(data,{
    line,time:81,marks:{total:score,medal:medalFor(score)},finished:true,partial})
  data.settings.kit=3
  assert.deepEqual(collection(data.records),[0])
  assert.equal(read(data).settings.kit,0)
  finish(0,100,true)
  assert.equal(unlocked(data.records,1),false)
  assert.deepEqual(finish(0,54).kits,[1])
  assert.deepEqual(finish(1,69.9).kits,[])
  assert.deepEqual(finish(1,70).kits,[2])
  assert.deepEqual(finish(2,93).kits,[3,4])
  assert.deepEqual(finish(2,94).kits,[])
  assert.deepEqual(collection(data.records),[0,1,2,3,4])
  assert.ok(!unlocked(data.records,5))
  assert.equal(read(data).settings.kit,3)
  for(const kit of [-5,.5,NaN,5,'1',null]){
    data.settings.kit=kit
    assert.equal(read(data).settings.kit,0)
  }
})
test('one clean solution for every takeoff, with no credit for missing a move',()=>{
  const data=readSave({getItem:()=>null})
  const lips=new Set(LINES.flatMap(l=>l.features.filter(f=>f.knots).map(f=>f.s)))
  assert.equal(totalStars(data.records),0)
  for(const c of challenges){
    assert.ok(lips.delete(c.feature.s))
    const {hit,frames}=example(c)
    assert.ok(passed(c,hit),c.feature.name)
    assert.ok(frames.at(-1).grounded&&!frames.at(-1).crash)
    assert.ok(!passed(c,{...hit,moves:hit.moves.slice(1)}))
    assert.ok(!passed(c,{...hit,grade:'heavy'}))
    assert.ok(!passed(c,{...hit,lip:hit.lip+4}))
    assert.ok(!unlocked(data.records,5))
    assert.ok(earnStar(data.records,c,hit))
    assert.ok(completed(data.records,c))
    assert.ok(!earnStar(data.records,c,hit))
  }
  assert.equal(lips.size,0)
  assert.equal(totalStars(data.records),19)
  assert.ok(unlocked(data.records,5))
  data.settings.kit=5
  const read=()=>readSave({getItem:()=>JSON.stringify(data)})
  const clean=read()
  assert.deepEqual(clean,data)
  data.records[0].stars.push(48,737,null,'abc',99)
  assert.deepEqual(read(),clean)
  data.records[1].stars={}
  assert.equal(read().settings.kit,0)
})
test('the double rotation cue waits until the last turn',()=>{
  for(const c of challenges.filter(c=>c.moves.length===2&&c.moves[0]===c.moves[1])){
    const r=new Ride(c.line,c.gate)
    let release=Infinity
    const b=r.b
    for(let i=0;i<8/DT&&!r.practiceDone(c.feature);i++){
      if(releaseCue(b,c.moves))release=Math.min(release,b.airTime+.24)
      const u=b.airTime>.095&&b.airTime<release
        ?c.moves[0]==='spin'?{steer:1}:{shift:-1}:{}
      r.advance(challengeInput(c,b,u))
    }
    assert.ok(release>1.5&&release<1.9,c.feature.name+' released at '+release)
    assert.ok(passed(c,r.card.landings[0]))
  }
})
test('challenge sessions keep stars separate from runs and award the kit exactly once',()=>{
  const noop=()=>{}
  const m={...readSave({getItem:()=>null}),testing:true,mode:'practice',line:1,stack:[],device:'keyboard'}
  const original=structuredClone(m.records)
  const game=session(m,{ui:{draw:noop,focused:noop},sound:{play:noop},reset:noop,redraw:noop,reframe:noop})
  function runAttempt(c,match){
    const r=m.ride
    assert.equal(m.screen,'ride')
    for(let k=0;k<10/DT&&!r.practiceDone(c.feature);k++){
      const input=match?exampleInput(c,r.b):{}
      r.advance(challengeInput(c,r.b,input,m.drill.timing))
    }
    assert.ok(r.practiceDone(c.feature))
    game.finish()
    assert.equal(m.drill.won,match)
    assert.equal(m.screen,'comparison')
  }
  game.action('challenges')
  for(const [index,c] of challenges.entries()){
    assert.equal(m.screen,'challenges')
    assert.equal(m.board.c,c)
    game.action('confirm')
    runAttempt(c,false)
    assert.equal(totalStars(m.records),index)
    game.action('retry')
    assert.equal(m.drill.tries,2)
    runAttempt(c,true)
    assert.ok(m.drill.earned)
    assert.equal(m.drill.prize,index===18)
    assert.equal(totalStars(m.records),index+1)
    game.action('retry')
    runAttempt(c,true)
    assert.ok(!m.drill.earned&&!m.drill.prize)
    game.action('nextTarget')
  }
  assert.ok(unlocked(m.records,5))
  assert.deepEqual(m.records.map(record=>({...record,stars:[]})),original)
  game.action('confirm')
  game.action('pause')
  game.action('settings')
  assert.equal(m.cam,'pole')
  game.action('set.camera')
  assert.deepEqual([m.cam,m.board.view,m.settings.camera],['chase','chase','helmet'])
  game.action('back')
  game.action('camera')
  assert.deepEqual([m.cam,m.board.view],['helmet','helmet'])
  game.action('toFilm')
  assert.equal(m.screen,'challenges')
  game.action('back')
  assert.deepEqual([m.screen,m.line,m.board,m.drill,m.runs.length],['title',1,null,null,0])
})
test('live position agrees with the results through ties, a DNF and a switch of line',()=>{
  const run=total=>({crashed:total===null,marks:{total}})
  for(const previous of [[],[run(83)],[run(99.1)],[run(null)]]){
    const field=liveField(previous,previous.length+1)
    const results=standings([...previous,run(null)])
    assert.deepEqual(field.leader,results[0])
    for(let n=0;n<=1000;n++){
      const score=n/10
      const {rank,next}=field.place(score)
      const board=standings([...previous,run(score)])
      assert.ok(board[rank-1].player)
      assert.equal(next,board[rank-2]?.best)
    }
  }
})
test('two attempts keep their scores and films when changing line or going back',()=>{
  const noop=()=>{}
  const m={...readSave({getItem:()=>null}),testing:true,mode:'competition',line:0}
  const game=session(m,{ui:{draw:noop},sound:{play:noop},reset:noop,redraw:noop,reframe:noop})
  game.newGame()
  game.action('drop')
  m.ride.simulate(120,{tricks:true})
  game.finish()
  const score=m.runs[0].marks.total,frames=m.ride.frames
  game.action('second')
  game.action('back')
  assert.deepEqual([m.screen,m.attempt,m.runs.length],['select',2,1])
  game.action('line.2')
  game.action('back')
  assert.deepEqual([m.screen,m.attempt,m.line],['results',1,0])
  game.action('select')
  game.action('line.1')
  game.action('start')
  assert.deepEqual([m.screen,m.line,m.attempt,m.runs.length],['ready',1,2,1])
  game.action('drop')
  m.ride.simulate(120)
  game.finish()
  assert.equal(standings(m.runs).find(r=>r.player).best,score)
  const two=m.ride.frames
  assert.notEqual(two,frames)
  game.action('recap')
  game.action('replay')
  assert.equal(m.film.frames,frames)
  game.action('back')
  game.action('recap')
  assert.equal(m.ride.frames,two)
  game.action('again')
  assert.deepEqual([m.attempt,m.reels.length,m.runs.length],[1,0,0])
})
test('judge notes select a real takeoff and go straight to the matching practice film',()=>{
  const noop=()=>{}
  for(const line of [0,1,2]){
    const m={...readSave({getItem:()=>null}),testing:true,mode:'practice',line,feature:0}
    const game=session(m,{ui:{draw:noop,focused:noop},sound:{play:noop},reset:noop,redraw:noop,reframe:noop})
    game.newGame()
    assert.equal(reviewPick(m.ride.card),null)
    m.ride.simulate(120)
    game.finish()
    const before=structuredClone(m.runs)
    const note=reviewPick(m.ride.card)
    assert.equal(note.key,'hands')
    game.action('reviewJump.'+note.feature.s)
    assert.equal(m.screen,'replay')
    assert.equal(m.film.rate,.5)
    game.action('practiceJump')
    assert.equal(m.drill.target.feature,note.feature)
    assert.equal(m.drill.target.hit,note.hit)
    game.action('back')
    game.action('back')
    assert.equal(m.screen,'results')
    assert.deepEqual(m.runs,before)
    const copy=structuredClone(m.ride.card)
    copy.landings[0].grade='sketchy'
    assert.equal(reviewPick(copy).hit,copy.landings[0])
    copy.crashed=true
    assert.equal(reviewPick(copy),null)
  }
})
test('crash review keeps the checkpoint and returns to the unsubmitted run',()=>{
  const noop=()=>{}
  for(const mode of ['practice','competition']){
    const m={...readSave({getItem:()=>null}),testing:true,mode,line:2,feature:0}
    const game=session(m,{ui:{draw:noop,focused:noop},sound:{play:noop},reset:noop,redraw:noop,reframe:noop})
    game.newGame()
    game.action('drop')
    const ride=m.ride,b=ride.b
    let measured
    for(let step=0;step<80/DT&&!b.crash;step++){
      ride.advance({...pilot(b),pump:false})
      if(!measured&&b.s>=860)measured=b.speed*3.6
    }
    assert.equal(b.crash,'Cased the gap')
    const gate=ride.gate
    game.open('crash')
    game.action('review')
    assert.equal(m.screen,'replay')
    const film=m.film
    assert.equal(film.rate,.5)
    const board=atSign(ride)
    assert.ok(Math.abs(board.speed-measured)<.06)
    assert.ok(film.time<board.time&&board.time<film.stop-b.crashHit.air)
    assert.ok(film.time>0&&film.time<film.stop-b.crashHit.air)
    assert.equal(replayView(film,0).view,'pole')
    film.time=film.duration
    film.paused=true
    game.action('confirm')
    assert.equal(film.time,film.reviewStart)
    film.time=film.stop+.1
    game.action('practiceJump')
    assert.equal(m.ride.nextFeature.name,'The Mouth')
    game.action('back')
    assert.equal(m.film,film)
    game.action('back')
    assert.equal(m.screen,'crash')
    assert.equal(m.ride,ride)
    assert.equal(ride.gate,gate)
    assert.equal(m.runs.length,0)
    if(mode==='competition'){
      game.action('results')
      assert.equal(m.runs.length,1)
      assert.equal(m.runs[0].crashed,true)
    }else{
      game.action('retry')
      assert.equal(ride.b.s,gate.s)
      assert.equal(m.screen,'ride')
    }
  }
})
test('jump practice reaches all 23 recorded takeoffs and preserves the event',()=>{
  const noop=()=>{}
  for(const line of [0,1,2]){
    const m={...readSave({getItem:()=>null}),testing:true,mode:'competition',line}
    const game=session(m,{ui:{draw:noop},sound:{play:noop},reset:noop,redraw:noop,reframe:noop})
    game.newGame()
    m.ride.simulate(120)
    game.finish()
    game.action('second')
    m.ride.simulate(120,{tricks:true})
    game.finish()
    const scores=structuredClone(m.runs)
    const saved=m.ride
    game.action('replay')
    game.action('pause')
    const film=m.film
    for(const [i,j] of film.jumps.entries()){
      game.action('mark.'+i)
      game.action('practiceJump')
      assert.equal(m.screen,'ready')
      assert.equal(m.mode,'practice')
      assert.equal(m.ride.nextFeature.name,j.feature.name)
      game.action('pause')
      assert.equal(m.screen,'replay')
      assert.equal(m.ride,saved)
      game.action('practiceJump')
      game.action('drop')
      game.action('retry')
      assert.equal(m.drill.tries,2)
      const r=m.ride,b=r.b
      for(let k=0;k<12/DT&&!r.practiceDone(j.feature);k++)r.advance(pilot(b))
      assert.ok(r.practiceDone(j.feature)&&!b.crash)
      assert.equal(r.card.landings.length,1)
      game.finish()
      assert.equal(m.screen,'comparison')
      game.action(i%2?'pause':'back')
      assert.equal(m.screen,'replay')
      assert.equal(m.ride,saved)
      assert.equal(m.film.time,j.pivot)
      assert.equal(m.film.paused,true)
      assert.equal(m.mode,'competition')
      assert.equal(m.attempt,2)
      assert.deepEqual(m.runs,scores)
    }
  }
})
test('leaving the advanced lesson offers the first line, continuing keeps that section',()=>{
  const noop=()=>{}
  const m={...readSave({getItem:()=>null}),testing:true,mode:'practice',line:0}
  const game=session(m,{ui:{draw:noop},sound:{play:noop},reset:noop,redraw:noop,reframe:noop})
  for(const action of ['skip','select','title']){
    game.learn(2)
    demonstrate(m)
    game.open('trained')
    game.action(action)
    if(action==='skip'){
      assert.deepEqual([m.screen,m.line,m.ride.result().partial],['ride',2,true])
      assert.ok(m.ride.b.s>907)
    }else assert.deepEqual([m.screen,m.line,m.feature],[action,0,0])
  }
})
test('lesson holds for input, banks the no-hander and lands on the shared ridge',()=>{
  for(const quick of [false,true]){
    const r=new Ride(),b=r.b
    let stage=0,waiting=0
    for(let i=0;i<1400&&!b.landing;i++){
      const u={pedal:1,steer:stage===1?-1:0,front:Number(stage===2),pump:stage===3,grab:stage===5?'nohand':''}
      if(!quick){
        const hold={pedal:0,steer:0,front:0,pump:stage===4,grab:stage===6?'nohand':''}
        if(lessonRate(stage,b,hold)>0)Object.assign(u,hold)
        else waiting++
      }
      const input=lessonInput(stage,b,u,pilot(b,{target:15.5}))
      r.advance(input)
      stage=teach(stage,b,input)
    }
    assert.equal(stage,7)
    assert.equal(b.landing,'clean')
    assert.equal(r.card.landings[0].moves[0].name,'nohand')
    if(!quick)assert.ok(waiting>=7)
  }
})
test('the two optional lessons pause for input and bank the promised tricks',()=>{
  for(const lesson of [1,2]){
    const {line,gate}=lessonStart(lesson)
    const m={ride:new Ride(line,gate),stage:0,lesson}
    const idle={shift:0,steer:0}
    assert.equal(lessonRate(0,m.ride.b,idle,lesson),0)
    const release=lesson===1?3:4
    demonstrate(m,release)
    assert.equal(m.stage,release)
    assert.ok(!m.ride.b.grounded)
    assert.equal(lessonRate(m.stage,m.ride.b,{shift:-1,steer:1},lesson),0)
    assert.equal(demonstrate(m),'clean')
    const hit=m.ride.card.landings[0]
    assert.deepEqual(hit.moves.map(t=>t.name),lesson===1?['backflip']:['barspin','spin'])
    assert.ok(hit.length>21)
  }
})

test('camera cuts see the subject, follow the biggest move and preserve the finish clock',()=>{
  for(const {id} of LINES){
    const ride=new Ride(id)
    ride.simulate(120,{tricks:true})
    const film=createReplay(ride)
    assert.deepEqual(new Set(film.cuts.map(c=>c.view)),new Set(['track','drone','pole','helmet']))
    for(let t=0;t<film.duration;t+=.12){
      film.time=t
      const {b}=replayView(film)
      if(!b.director)continue
      const {x,y,s}=b.director
      for(let i=1;i<=40;i++){
        const u=i/40
        const ground=height(b.x+(x-b.x)*u,b.s+(s-b.s)*u)
        assert.ok(b.y+.82+(y-b.y-.82)*u>ground,'camera blocked '+id+' '+t)
      }
    }
    film.time=film.highlight
    assert.equal(replayView(film).view,'track')
    assert.ok(film.speed<1)
    for(const j of film.jumps){
      const turns=j.hit.moves.filter(t=>['spin','frontflip','backflip'].includes(t.name))
      if(turns.length>1){
        film.time=j.pivot
        assert.notEqual(replayView(film).view,'helmet')
      }
    }
    film.time=film.duration
    assert.ok(replayView(film).b.s>FINISH+1)
    assert.equal(ride.b.time,film.stop)
    for(const hit of ride.card.landings)assert.ok(hit.gain<=hit.amplitude+hit.style+.21)
  }
})
test('replay marks seek to approaches in motion and to air while paused',()=>{
  const ride=new Ride(2)
  ride.simulate(100,{tricks:true})
  const film=createReplay(ride)
  const features=LINES[2].features.filter(f=>f.knots)
  assert.deepEqual(film.jumps.map(j=>j.feature),features)
  assert.equal(film.jumps.find(j=>j.hero).pivot,film.highlight)
  for(const j of film.jumps){
    jumpTo(film,'next')
    assert.equal(film.time,j.start)
    assert.equal(replayView(film).b.grounded,true)
  }
  jumpTo(film,'next')
  assert.equal(film.time,film.jumps[0].start)
  film.paused=true
  for(let i=features.length-1;i>=0;i--){
    jumpTo(film,'previous')
    assert.equal(film.time,film.jumps[i].pivot)
    assert.equal(replayView(film,.04).b.grounded,false)
  }
  jumpTo(film,'mark',3)
  const t=film.time
  film.paused=false
  film.seeking=true
  replayView(film,.05)
  assert.equal(film.time,t)
  film.seeking=false
  film.rate=.25
  replayView(film,.05)
  assert.equal(film.time,t+.0125)
})
test('crash footage continues after the last scored frame',()=>{
  const r=new Ride()
  for(let k=0;k<1200&&!r.b.crash;k++)r.advance({pedal:1,steer:1})
  assert.ok(r.b.crash)
  const film=createReplay(r)
  jumpTo(film,'previous')
  assert.equal(film.jumps.at(-1).reason,r.b.crash)
  assert.equal(film.time,film.jumps.at(-1).start)
  film.time=film.duration
  const {b}=replayView(film)
  assert.ok(b.crashTime>=1.35)
  assert.equal(r.result().time,film.stop)
})
console.log(checks+' checks passed')


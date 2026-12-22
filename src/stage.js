import {tr} from './locale.js'
import * as T from 'three'
import {createSun,bakeSun} from './sun.js'
import {createLens,pose} from './camera.js'
import {createBike} from './bike.js'
import {createGhost} from './bike/ghost.js'
import {paceFrame} from './pace.js'
import {displayKit,displayChallenge,displayTitle} from './showcase.js'
import {createMountain} from './mountain.js'
import {createEvent} from './event.js'
import {createDust} from './dust.js'
import {createGuide} from './guide.js'
import {survey} from './ui/survey.js'

export function stage(m,params) {
  const canvas=document.createElement('canvas')
  canvas.addEventListener('webglcontextcreationerror',()=>{
    const entry=document.querySelector('#entry small')
    if(entry)entry.textContent=tr(m,'WebGL 2 unavailable. Check hardware acceleration.','此裝置無法啟動 WebGL 2，請啟用硬體加速。')
  })
  const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
  renderer.info.autoReset=false
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  canvas.id='world'
  document.body.append(canvas)
  const lens=createLens(renderer)
  const camera=new T.PerspectiveCamera(90,1,.105,14000)
  const scene=new T.Scene()
  const sun=createSun(scene)
  const mountain=createMountain(scene)
  const venue=createEvent(scene)
  const bike=createBike(mountain.patches)
  const shadows=params.get('shade')==='0'?null:bakeSun(renderer,scene,m.settings.quality,bike.root)
  scene.add(bike.root)
  const dust=createDust(scene,bike,shadows?.dust)
  const guide=createGuide(scene)
  let map=false,frame,ghost
  function resize(){
    const {quality}=m.settings
    sun.detail(quality)
    shadows?.detail(quality)
    const low=quality==='low',medium=quality==='balanced'
    const w=innerWidth,h=innerHeight
    const pixels=low?890000:medium?1700000:2300000
    // Phones have few CSS pixels but dense screens: let Balanced and High use
    // more of the native density there. The pixel budget above still applies.
    const cap=low?(m.coarse?1:.75):medium?(m.coarse?Math.min(devicePixelRatio,1.5):.9):Math.min(devicePixelRatio,m.coarse?2:1.5)
    const scale=Math.min(Math.sqrt(pixels/(w*h)),cap)
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false)
    // Spend extra pixels on the wide-angle centre crop only while there
    // is room in the frame budget. Keep edge coverage at all High sizes.
    const budget=Math.min(1.28,Math.sqrt(pixels/(canvas.width*canvas.height)))
    const supersample=quality==='high'?T.MathUtils.clamp(+params.get('ss')||budget,.9,1.5):1
    lens.resize(canvas.width*supersample,canvas.height*supersample,low?0:medium?2:4)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    if(m.screen==='select')m.survey=survey(camera,w,h)
  }
  function draw(b,dt,ui) {
    const showMap=m.screen==='select'||m.stack.includes('select')
    const kit=m.screen==='kits'
    if(!kit&&camera.view?.enabled)camera.clearViewOffset()
    const worn=m.screen==='replay'?m.film.kit:m.settings.kit
    bike.kit(kit?m.preview.id:worn)
    let warp=0
    bike.root.visible=!showMap
    if(showMap){
      if(!map)m.survey=survey(camera,innerWidth,innerHeight)
      dust.reset()
    }else if(m.screen==='title'){
      const demo=displayTitle(camera,bike,m)
      b=demo.b
      warp=demo.warp
      sun.follow(bike.root)
      dust.update(b,dt,m.settings.quality)
    }else if(m.screen==='challenges'){
      b=displayChallenge(camera,bike,m.board,dt)
      sun.follow(bike.root)
      dust.update(b,dt,m.settings.quality)
    }else if(kit){
      b=displayKit(camera,bike,m,dt)
      sun.follow(bike.root)
      dust.reset()
    }else{
      warp=pose(camera,bike,b,m.cam,m.settings.distortion,m.settings.shake)
      dust.update(b,dt,m.settings.quality)
      sun.follow(bike.root)
    }
    if(m.pace&&!ghost){
      ghost=createGhost(mountain.patches)
      scene.add(ghost.root)
    }
    if(ghost){
      const pace=paceFrame(m.pace,b)
      if(pace)ghost.show(pace.pose,pace.opacity)
      else ghost.hide()
    }
    map=showMap
    guide(b,m.hud&&m.settings.guide&&(m.screen==='ride'||m.screen==='tutorial')&&m.cam!=='track'&&m.cam!=='drone')
    mountain.update(camera,m.settings.quality)
    venue.update(b,dt)
    renderer.info.reset()
    lens.render(scene,camera,b,warp)
    ui.tick(b)
    frame=b
  }
  function tally(ui){
    const counts={},resetters=[]
    const bikePieces=new Set(),ghostPieces=new Set()
    ghost?.root.traverse(piece=>ghostPieces.add(piece))
    bike.root.traverse(piece=>bikePieces.add(piece))
    scene.traverse(mesh=>{
      if(!mesh.isMesh)return
      const {onBeforeRender,onBeforeShadow}=mesh
      const key=bikePieces.has(mesh)?'Rider':ghostPieces.has(mesh)?'Ghost':mesh.name.startsWith('Face')?'Face':mesh.name||'Other'
      const n=(mesh.geometry.index?.count||mesh.geometry.attributes.position.count)/3
      const group=counts[key]??={view:0,shade:0,calls:0}
      mesh.onBeforeRender=function(...args){group.view+=n;group.calls++;onBeforeRender.apply(mesh,args)}
      mesh.onBeforeShadow=function(...args){
        onBeforeShadow.apply(mesh,args)
        group.shade+=mesh.geometry.index?mesh.geometry.index.count/3:n
        group.calls++
      }
      resetters.push(()=>Object.assign(mesh,{onBeforeRender,onBeforeShadow}))
    })
    try{draw(frame,0,ui)}finally{for(const restore of resetters)restore()}
    return Object.fromEntries(Object.entries(counts).filter(([,o])=>o.calls))
  }
  function memory(){
    return {...renderer.info.memory,programs:renderer.info.programs.length,
      resolution:[canvas.width,canvas.height],baked:shadows?.resolution||0,moving:sun.light.shadow.mapSize.x}
  }
  canvas.addEventListener('webglcontextlost',()=>{
    // Forget targets on the old context so a later quality change cannot
    // attempt to delete them through a newly restored one.
    shadows?.release()
    lens.release()
    sun.light.shadow.map?.dispose()
    sun.light.shadow.map=null
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    resize()
    dust.reset()
  })
  return {renderer,canvas,camera,resize,draw,reset:dust.reset,tally,memory,get frame(){return frame}}
}

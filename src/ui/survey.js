import {placeName} from '../locale.js'
import * as T from 'three'
import {LINES,FINISH,center,altitude} from '../course.js'
import {tr} from './base.js'

// Project the actual terrain, including the routes not selected. A small
// horizontal exaggeration separates the nearby trails in this survey view.
const unit=new T.Vector3()
const box=new T.Box2(),projected=new T.Vector2()
const frame=new T.Matrix4()
function screenPoint(camera,line,s){
  // Draw a crossing over the gap instead of tracing the canyon floor.
  const gap=LINES[line].features.find(f=>f.span&&s>f.s&&s<f.s+f.span)
  const h=gap?altitude(line,gap.s)-5*(s-gap.s)/gap.span:altitude(line,s)
  return unit.set(center(line,s),h+.2,-s).project(camera)
}
export function survey(camera,w,h){
  camera.position.set(-40,1330,850)
  camera.lookAt(0,166,-573)
  camera.fov=40
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld(true)
  box.makeEmpty()
  for(const l of LINES)for(let s=0;s<=FINISH;s+=5){
    const p=screenPoint(camera,l.id,s)
    box.expandByPoint(projected.set(p.x,p.y))
  }
  const small=w/h<1.06
  const left=small?.14:.505,right=small?.84:.882
  const top=small?Math.max(.132,92/h):.18,bottom=small?(h<630?.395:.413):h<540?.766:.818
  const x=(right-left)*2/(box.max.x-box.min.x)
  const y=(bottom-top)*2/(box.max.y-box.min.y)
  frame.makeScale(x,y,1)
  frame.setPosition(2*left-1-x*box.min.x,1-2*top-y*box.max.y,0)
  camera.projectionMatrix.premultiply(frame)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  const project=(l,s)=>{
    const p=screenPoint(camera,l,s)
    return [Math.round((1+p.x)*.5*w),Math.round((1-p.y)*.5*h)]
  }
  const paths=LINES.map(l=>{
    const points=[]
    for(let s=0;s<=FINISH;s+=4)points.push(project(l.id,s))
    return points.map(p=>p.join(',')).join(' ')
  })
  return {paths,project}
}

export function surveyMarkup(m){
  if(!m.survey)return ''
  const {paths,project}=m.survey
  const line=LINES[m.line]
  let map='',pins=''
  for(const l of LINES.filter(l=>l!==line).concat(line)){
    const active=l===line
    const pts=paths[l.id]
    map+=`<g class="trace ${active?'chosen':''}" style="--trace:${l.color}" data-action="line.${l.id}">
      <polyline points="${pts}" class="halo"/>
      <polyline points="${pts}" class="road"/>
      <polyline points="${pts}" class="hitbox"/>
      </g>`
  }
  const point=(coords,label,cls,action='')=>{
    const [x,y]=coords
    return `<span class="survey-pin ${cls}" style="left:${x}px;top:${y}px" ${action?'data-action="'+action+'"':''}>${label}</span>`
  }
  const practice=m.mode==='practice'
  const labels=[4,7,line.features.length-3]
  for(const [i,f] of line.features.entries()){
    const [x,y]=project(m.line,f.s)
    const selected=practice&&m.feature===i+1
    const hot=selected||labels.includes(i)&&(!practice||!m.feature||Math.abs(line.features[m.feature-1].s-f.s)>105)
    const action=practice?'data-action="feature.'+(i+1)+'"':''
    map+=`<circle cx="${x}" cy="${y}" r="${selected?8:hot?5:3.5}" fill="${selected?'#fff':line.color}" stroke="#211b17" stroke-width="1.8" class="mark" ${action}/>`
    if(hot){
      const side=x/innerWidth>.855?'west':m.line===2||x/innerWidth<.568?'east':'west'
      if(f.s>74&&f.s<FINISH-65)pins+=point([x,y],placeName(m,f.name),'callout '+side+(selected?' selected':''),practice?'feature.'+(i+1):'')
    }
  }
  pins+=point(project(m.line,0),tr(m,'Summit','山頂'),'summit',practice?'feature.0':'')
  pins+=point(project(m.line,FINISH),tr(m,'Finish','終點'),'finish')
  return `<div class="survey"><svg width="100%" height="100%" fill="none" stroke-linejoin="round" stroke-linecap="round">${map}</svg>${pins}</div>`
}

// Label widths depend on the system font. Measure once per map redraw
// and give the selected feature first choice of either side of its pin.
export function placeLabels(root){
  const all=s=>[...root.querySelectorAll(s)]
  const blocks=all('.choose,.event-id,.tools,.select-page footer')
    .map(n=>n.getBoundingClientRect())
  const dots=all('.mark').map(n=>n.getBoundingClientRect())
  const labels=all('.survey-pin').map(node=>{
    const box=node.getBoundingClientRect()
    const rank=node.classList.contains('selected')?1:node.classList.contains('callout')?2:0
    const x=Number.parseInt(node.style.left)
    return {node,rank,box,x}
  }).filter(l=>l.box.width).sort((a,b)=>a.rank-b.rank)
  for(const {node,box,x,rank} of labels){
    const fits=({left,right,top,bottom})=>{
      const collision=r=>r.left<right+4&&r.right>left-4&&r.top<bottom+4&&r.bottom>top-4
      return left>=6&&right<=innerWidth-6&&top>=4&&bottom<=innerHeight-4
        &&!blocks.some(collision)&&(!rank||!dots.some(collision))
    }
    if(fits(box)){blocks.push(box);continue}
    const reverse={left:2*x-box.right,right:2*x-box.left,top:box.top,bottom:box.bottom}
    if(rank&&fits(reverse)){
      node.classList.toggle('east')
      node.classList.toggle('west')
      blocks.push(reverse)
    }else node.hidden=true
  }
}

// Give closely spaced marks a shared hit area without one masking another.
export function nearestFeature(svg,x,y){
  let closest=null,best=16
  for(const pin of svg.querySelectorAll('.mark[data-action]')){
    const distance=Math.hypot(pin.cx.baseVal.value-x,pin.cy.baseVal.value-y)
    if(distance<best){best=distance;closest=pin.dataset.action}
  }
  return closest
}

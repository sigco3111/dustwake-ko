import {placeName} from '../locale.js'
import {tr,button,iconButton,brand} from './base.js'
import {advice} from './finish.js'
import {grades,combo} from './hud.js'
import {challengeTitle,timingChart} from './challenges.js'

function feedback(m,hit){
  const {b}=m.ride
  if(b.crash){
    const reason=advice[b.crash]||advice.Impact
    return tr(m,reason[2],reason[3])
  }
  if(!hit)return tr(m,'Stay on the packed dirt all the way to the lip.','沿著夯實的土道騎到跳台邊緣。')
  if(hit.grade!=='clean'){
    if(Math.abs(hit.yawError)>.16)return tr(m,'Release your spin earlier and face the landing.','提早結束旋轉，對準落地的方向。')
    if(Math.abs(hit.pitchError)>.27)return tr(m,'Ease off the flip earlier to match the slope.','提早放開空翻，讓車輪貼合坡面。')
    if(hit.impact>8.6)return tr(m,'Try less preload to land higher on the downslope.','減少預壓，試著在落地斜坡的上端著陸。')
    return tr(m,'Release the trick sooner. Straighten the bike before contact.','提早收招，在著地前將車身擺正。')
  }
  return hit.moves.length>1?
    tr(m,'Clean combo. Vary your moves across the run for more style points.','組合動作漂亮落地。全程搭配不同特技能提高風格分數。'):
    tr(m,'Clean landing. Try adding a barspin or a rotation.','完美落地。試試加入轉把或水平旋轉。')
}
export function comparison(m){
  const {target,tries,challenge,won}=m.drill
  const back=challenge?tr(m,'Challenges','特技挑戰'):tr(m,'Back to replay','返回重播')
  const {b,card}=m.ride
  const hit=b.crashHit||card.landings.find(e=>Math.abs(e.lip-target.feature.s)<1.25)
  const status=(reason,h)=>reason?tr(m,...(advice[reason]||advice.Impact)):h?tr(m,...grades[h.grade]):tr(m,'Missed lip','錯過跳台')
  const column=(featured,h,reason,v)=>{
    const grade=status(reason,h)
    const caption=featured?tr(m,'Try '+tries,'第 '+tries+' 次'):tr(m,'Recorded run','原始紀錄')
    const moves=h&&!reason?combo(m,h.moves.map(t=>t.name)):''
    return `<div class="jump-column ${featured?'latest':''}">
      <b>${caption}</b>
      <strong>${grade}</strong>
      <span>${moves||'—'}</span>
      <div>${v?Math.round(v*3.6)+' km/h':'—'}</div>
      <div>${h?h.air.toFixed(2)+' s':'—'}</div>
      <div>${h?h.range.toFixed(1)+' m':'—'}</div>
      <div>${h?h.impact.toFixed(1)+' m/s':'—'}</div>
    </div>`
  }
  return `<section class="page comparison">
    <header>${brand()}${iconButton('toFilm',back,'close')}</header>
    <main data-scroll>
      ${challenge?challengeTitle(m):`<div class="jump-title"><div class="eyebrow">${tr(m,'Jump practice','單跳練習')}</div>
      <h2>${placeName(m,target.feature.name)}</h2><p>${feedback(m,hit)}</p></div>`}
      ${challenge?timingChart(m,hit,status(b.crash,hit)):`<div class="compare-jumps">
        <div class="jump-column measures">
          <div>${tr(m,'Takeoff','起跳速度')}</div>
          <div>${tr(m,'Airtime','騰空時間')}</div>
          <div>${tr(m,'Distance','距離')}</div>
          <div>${tr(m,'Impact','撞擊速度')}</div>
        </div>
        ${column(false,target.hit||target.miss,target.reason,target.hit?.takeoffSpeed||target.takeoffSpeed)}
        ${column(true,hit,b.crash,hit?.takeoffSpeed||b.takeoffSpeed)}
      </div>`}
    </main>
    <footer>
      ${won?button('nextTarget',tr(m,'Next jump','下一跳'),'next','action','data-nav'):''}
      ${button('retry',tr(m,'Try again','再試一次'),'replay',won?'action alt':'action','data-nav')}
      ${button('toFilm',back,'back','action alt','data-nav')}
    </footer>
    </section>`
}

export const comparisonStyles=`
.comparison{background:linear-gradient(115deg,#100f13ee 15%,#101319b5),linear-gradient(0deg,#1812177a,transparent);gap:3vh}
.comparison main{display:grid;grid-template-columns:1fr 1.48fr;align-items:center;margin:auto 0;gap:4.5vw;overflow-y:auto}
.comparison main,.comparison main *{touch-action:pan-y}
.comparison h2{margin:.13em 0 .33em;font-size:clamp(35px,4.25vw,86px)}
.jump-title p{line-height:1.55;font-size:1.1em;max-width:30em;font-weight:600}
.compare-jumps{display:grid;grid-template-columns:1.05fr 2fr 2fr;font-variant-numeric:tabular-nums}
.jump-column{display:flex;flex-direction:column;text-align:center}
.jump-column b{font-size:1.01em;padding:.9em 0}
.jump-column strong{display:block;padding:.25em;font:italic 900 clamp(14px,1.48vw,32px) var(--heavy);letter-spacing:-.035em}
.jump-column span{margin:.44em .63em 1.25em;flex:1;font-weight:700}
.jump-column div{border-top:1px solid #ffffff40;font-weight:700;padding:.8em 0}
.jump-column.latest{background:#16161b99;color:var(--pollen);box-shadow:inset 0 3px var(--pollen)}
.jump-column.measures{justify-content:end;text-align:left;color:#fffc}
.comparison footer{justify-content:start}
@media(max-width:900px){
  .comparison{--edge:3.6vw;--cap:3vh}
  .comparison main{font-size:.92em;grid-template-columns:1fr 1.72fr;gap:2.5vw}
  .comparison .action{font-size:1em}
}
@media(max-height:520px){
  .comparison{gap:1vh}
  .jump-column div{padding:.45em 0}
  .jump-column span{margin-bottom:.58em}
}
@media(max-aspect-ratio:11/10){
  .comparison main{grid-template-columns:1fr;gap:3.5vh}
  .comparison h2{margin-bottom:.08em}
  .comparison footer{gap:.5em}
  .comparison .action{font-size:clamp(12px,3.6vw,18px);padding:0 .95em;gap:.3em;flex:auto}
  .jump-title p{max-width:none}
}
@media(max-width:390px){.comparison main{font-size:.84em}}
`

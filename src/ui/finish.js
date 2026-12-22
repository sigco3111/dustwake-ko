import {placeName} from '../locale.js'
import {tr,button,icon,menuItem,brand,clockTime,iconButton,medalName,kitName} from './base.js'
import {label} from '../bindings.js'
import {shortName,modeName,retryName} from './lines.js'
import {PANEL,MEDALS,standings,reviewPick} from '../judging.js'
import {LINES} from '../course.js'
import {jersey} from './art.js'
import {atSign} from '../replay.js'


export const advice={
  'Cased the gap':['Cased the gap','距離不足','Pedal on the approach. Hold preload through the lip.','助跑時加速，持續預壓直到起跳。'],
  'Short drop':['Came up short','落點太近','Carry more speed past the edge to clear the rock face.','加快進入速度，越過岩壁再著陸。'],
  'Banked':['Too much lean','傾斜過度','Release the roll early and bring both wheels under you.','提早放開側傾鍵，讓輪子回到身體正下方。'],
  'Overshot':['Overshot','飛得太遠','Brake before the ramp. Aim for the downslope, before it flattens out.','在跳台前煞車，瞄準斜坡，避免飛到平地。'],
  'Unfinished trick':['Unfinished trick','動作未完成','Give your hands and feet time to come back.','提早收招，讓手腳回到原位。'],
  'Sideways':['Landed sideways','車身偏轉','Release your spin as the landing comes into view.','看到落地點時放開旋轉。'],
  'Over-rotated':['Missed the rotation','空翻角度錯誤','Release just before completing a full turn.','在完成一圈前放開。'],
  'Off the ridge':['Off the ridge','滑出山脊','Brake before turning and use smaller steering inputs.','入彎前先減速，小幅度調整轉向。'],
  'Fence':['Clipped the barrier','碰到護欄','Keep both wheels straight through the gates.','通過拱門時請保持車輪直行。'],
  'Stalled':['Stalled out','失去動力','Build more speed on the approach.','進入地形前先加速。'],
  'Impact':['Hard impact','猛烈撞擊','Match your wheels to the slope. Ease off before the lip.','車輪對準著陸斜面，在跳台前減速。']
}
export function crash(m){
  const b=m.ride.b
  const free=m.mode==='practice'
  const [en,zh,hint,tip]=advice[b.crash]||advice.Impact
  const point=b.contact
  const board=atSign(m.ride)
  const launch=board?` · ${placeName(m,point.name)} · ${Math.round(board.speed)} km/h ${tr(m,'at sign','經過標示牌')}`:point?` · ${placeName(m,point.name)} · ${Math.round(b.takeoffSpeed*3.6)} km/h ${tr(m,'at takeoff','起跳')}`:''
  const approach=point?.approach?.join('–')+' km/h'
  const gap=point?.span&&(b.crash==='Cased the gap'||b.crash==='Overshot')
  const adviceText=gap?tr(m,
    'Aim for '+approach+' at the sign. '+(point.preload?'Keep pedalling and hold preload through takeoff.':'Ride straight off the lip without preload.'),
    '經過標示牌時將速度控制在 '+approach+'。'+(point.preload?'繼續踩踏，持續預壓直到起跳。':'保持直行，不用預壓。')
  ):tr(m,hint,tip)
  const rematch=m.playScreen==='tutorial'?tr(m,'Retry lesson','重試教學'):retryName(m)
  const cmd=m.device==='gamepad'?'View':label(m,'keys','retry')
  return `<section class="page aside-menu wreck">
    <header>${brand()}<span>${placeName(m,LINES[b.line].name)} &nbsp;/&nbsp; ${shortName(m)}</span></header>
    <main><div><div class="eyebrow">${tr(m,'Crash','摔車')} &nbsp; / &nbsp; ${Math.round(b.s)} m${launch}</div>
    <h2>${tr(m,en,zh)}</h2>
    <p>${adviceText}</p></div>
    <nav class="menu">
      ${free?menuItem('retry',rematch,'replay','active'):menuItem('results',tr(m,'View standings','查看排名'),'flag','active')}
      ${m.playScreen==='tutorial'||!m.ride.card.crashed?'':menuItem('review',tr(m,'Watch crash','摔車重播'),'replay')}
      ${m.playScreen==='tutorial'?'':menuItem('restart',free?tr(m,'Restart run','從山頂重來'):tr(m,'Restart event','重啟賽事'),'mountains')}
      ${menuItem('title',tr(m,'Exit to title','返回主畫面'),'close')}
    </nav></main>
    <footer>${m.touch?'':`<div class="navigation"><kbd>${cmd}</kbd>${free?rematch:tr(m,'Restart event','重啟賽事')}</div>`}</footer>
    </section>`
}

function field(m){
  const field=standings(m.runs)
  const rank=field.findIndex(r=>r.player)
  const place=field[rank].best<0?tr(m,'Unranked','未排名'):
    tr(m,'You  '+(rank+1)+' / '+field.length,'你  '+(rank+1)+' / '+field.length)
  const rows=field.map(({player,name,runs,best},i)=>{
    const score=n=>n===undefined?'–':n===null?tr(m,'DNF','退賽'):n.toFixed(1)
    return `<li class="${player?'you':''}">
      <i>${best<0?'–':i+1}</i><b>${player?tr(m,'You','你'):name}</b>
      <span>${score(runs[0])}</span><span>${score(runs[1])}</span>
      <strong>${best<0?'–':score(best)}</strong>
      </li>`
  }).join('')
  return `<section class="leaderboard">
    <h3>${tr(m,m.attempt===1?'Standings':'Final standings',m.attempt===1?'目前排名':'最終排名')}<span>${place}</span></h3>
    <ul><li class="ranking-title"><span>#</span><b>${tr(m,'Rider','車手')}</b><span>${tr(m,'Run 1','第一趟')}</span>
      <span>${tr(m,'Run 2','第二趟')}</span><span>${tr(m,'Best','最佳')}</span></li>
      ${rows}</ul></section>`
}
function records(m){
  return `<section class="personal"><h3>${tr(m,'Personal bests','個人紀錄')}</h3>
    ${LINES.map(({id,name,color})=>{
      const rec=m.records[id]
      return `<div class="line-record" style="--route:${color}">
        <b>${placeName(m,name)}</b>
        <span>${rec.time?clockTime(rec.time):'–'}</span>
        <span>${rec.score?rec.score.toFixed(1):'–'}</span>
        <i class="medal tier${rec.medal}">${rec.medal?icon('medal')+medalName(m,rec.medal):'–'}</i>
        </div>`
    }).join('')}
    <p>${tr(m,'Ride from the summit to the finish in one go to set a record.','從山頂一口氣騎到終點即可登錄個人紀錄。')}</p>
    <div class="tiers">${MEDALS.map((v,i)=>`<div class="medal tier${i+1}">${icon('medal')}${medalName(m,i+1)} <b>${v}</b></div>`).join('')}</div>
    </section>`
}
export function runout(m){
  const res=m.runs.at(-1)
  return `<section class="finish-tape ${m.cam==='pole'?'tall':''}">
    <div>${icon('flag')}${tr(m,'Finish','完賽')}</div>
    <strong>${res.marks.total.toFixed(1)}</strong>
    <span>${clockTime(res.time)}</span></section>`
}
function judgeNote(m){
  const pick=reviewPick(m.ride.card)
  if(!pick)return ''
  const {hit,key,judge,feature}=pick
  const air=hit.air.toFixed(2)
  const tips={
    spin:['Release the spin earlier to straighten the wheels.','提前放開旋轉鍵，讓車輪回正。'],
    pitch:['Finish the flip sooner to match the slope.','提早完成空翻，讓車身對準斜面。'],
    heavy:['Heavy landing. Aim for the steep part of the downslope.','落地太重。試著落在著陸坡較陡的地方。'],
    sketchy:['Close save. Line up both wheels with the slope.','險些摔車。著陸時讓前後輪對齊斜面。'],
    hands:[air+' s in the air. Try a no-hander here.','滯空 '+air+' 秒。下一趟試著放雙手。'],
    flip:[air+' s in the air. Try a backflip here.','滯空 '+air+' 秒。下一趟試著後空翻。'],
    turn:[air+' s in the air. Try adding a 360.','滯空 '+air+' 秒。試著加上 360° 旋轉。'],
    combine:['Add a second move during these '+air+' seconds.','滯空 '+air+' 秒。試著組合兩個動作。'],
    best:[air+' s in the air and a clean landing. Watch it again.','滯空 '+air+' 秒，完美落地。重溫這一跳。']
  }
  return `<button class="judge-note" data-action="reviewJump.${feature.s}" data-tip>
    ${icon('replay')}<span><b>${judge}</b> &nbsp; / &nbsp; ${placeName(m,feature.name)}
      <small>${tr(m,...tips[key])}</small></span>
  </button>`
}
export function results(m){
  const free=m.mode==='practice',res=m.runs[m.recap],score=res.marks
  const both=!free&&m.runs.length===2
  const runName=both?tr(m,'Run '+(m.recap+1)+'/2','第 '+(m.recap+1)+' 趟，共 2 趟'):shortName(m)
  const switchRun=both?button('recap',m.recap?tr(m,'View run 1','查看第一趟'):tr(m,'View run 2','查看第二趟'),'next','switch-run','data-switch'):''
  const medal=res.partial?0:score.medal
  const rewards=m.newBest?.kits||[]
  const prize=rewards.length?`<button data-action="kits.${rewards.at(-1)}" data-prize class="prize">
    ${rewards.map(id=>jersey(id)).join('')}
    <span>${tr(m,rewards.length>1?'Kits unlocked':'Kit unlocked','裝備解鎖')}
    <b>${rewards.map(id=>kitName(m,id)).join(' + ')}</b></span>${icon('next')}</button>`:''
  const delta=m.newBest?.delta
  const split=delta!=null&&Math.abs(delta)>=.005?`<small class="${delta<0?'quicker':''}">${delta>0?'+':''}${delta.toFixed(2)} s</small>`:''
  const mark=medal?`<b class="medal tier${medal}">${icon('medal')}${medalName(m,medal)}</b>`:''
  const labels=[['Line difficulty','路線難度'],['Amplitude','騰空幅度'],['Tricks & style','特技與風格'],['Control','操控'],['Fluidity','流暢度']]
  const bars=PANEL.map(({key,max,name},i)=>`<div class="mark-row" title="${name}">
    <span>${tr(m,...labels[i])}</span><div><i style="width:${100*score[key]/max}%"></i></div>
    <strong>${score[key].toFixed(1)}</strong><small>/ ${max}</small>
    </div>`).join('')
  const next=!free&&m.attempt===1
  const primary=next?tr(m,'Run two','第二趟'):tr(m,'Ride again','再騎一次')
  const badge=res.crashed?tr(m,'Did not finish','未完賽'):res.partial?tr(m,'Practice section','分段練習'):
    m.newBest?.score?tr(m,'Personal best','個人最高分'):tr(m,'Run score','本趟得分')
  return `<section class="page results">
    <header><div class="event-id">${brand()}<span class="place">${modeName(m)}</span></div>
    ${prize}${iconButton('title',tr(m,'Exit to title','返回主畫面'),'close')}</header>
    <main data-scroll>
      <div class="mark-card">
        <div class="run-id"><div class="eyebrow">${placeName(m,LINES[res.line].name)} &nbsp; / &nbsp; ${runName}</div>${switchRun}</div>
        <div class="final-score"><b>${res.crashed?'DNF':score.total.toFixed(1)}</b>
        <div><strong>${badge}</strong>${res.crashed?'':mark}</div></div>
        <div class="stats"><span class="${m.newBest?.time?'quicker':''}">${icon('clock')}${clockTime(res.time)}${split}</span><span>${icon('jump')}${res.air.toFixed(1)} s</span>
        <span>${icon('check')}${res.moves} ${tr(m,'tricks','個特技')}</span></div>
        <div class="breakdown">${bars}</div>
        ${judgeNote(m)}
      </div>
      ${free?records(m):field(m)}
    </main>
    <footer>
      ${button(next?'second':'again',primary,'next','action active','data-nav')}
      ${m.ride.frames.length>3?button('replay',tr(m,'Replay','重播')+(both?' '+(m.recap+1):''),'replay','action alt','data-nav'):''}
      ${button('select',tr(m,'Change line','更換路線'),'map','action alt','data-nav')}
    </footer>
    </section>`
}

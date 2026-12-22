import {placeName} from '../locale.js'
import {LINES} from '../course.js'
import {tr,commonHeader,button,icon,clockTime} from './base.js'
import {surveyMarkup} from './survey.js'

export function difficulty(m,i){
  return tr(m,['Flow','Technical','Extreme'][i],['流暢','技術','極限'][i])
}
export function modeName(m) {
  return m.mode==='practice'?tr(m,'Free ride','自由練習'):tr(m,'Competition','競賽模式')
}
export function retryName(m){
  const i=m.ride.gate.index
  const mark=m.drill?.target.feature.name??(i?LINES[m.ride.line].features[i].name:tr(m,'Summit','山頂'))
  return tr(m,'Retry ','重試 ')+placeName(m,mark)
}
export function shortName(m) {
  if(m.drill?.challenge)return tr(m,'Trick challenge','特技挑戰')
  if(m.drill)return tr(m,'Jump practice','單跳練習')
  return m.mode==='practice'?modeName(m):tr(m,'Run '+m.attempt+'/2','第 '+m.attempt+' 趟，共 2 趟')
}
export function lineChoice(m) {
  const pad=m.device==='gamepad'
  const practice=m.mode==='practice',line=LINES[m.line],record=m.records[m.line]
  const f=line.features[m.feature-1]
  const captions=[
    tr(m,'Wide turns, shaped jumps and a six-metre drop. A good first descent.','寬闊彎道、精心堆砌的跳台與六公尺落差。適合初次下山。'),
    tr(m,'Link narrow spines and steep chutes. Brake before the blind turns.','沿著狹窄山脊與陡峭溝槽下行。入盲彎前先減速。'),
    tr(m,'Commit to three cliff drops and two canyon gaps. Preload for the last gap.','三處斷崖與兩個峽谷缺口。最後一跳前記得預壓。')
  ]
  const options=LINES.map(l=>`<button class="route ${line===l?'active':''}" data-nav data-action="line.${l.id}" style="--route:${l.color}" aria-pressed="${l===line}">
    <i class="rank">${'<i></i>'.repeat(l.id+1)}</i>
    <strong>${placeName(m,l.name)}</strong><span>${difficulty(m,l.id)}</span>
    ${icon('next')}
    </button>`).join('')
  const best=record.score?`<div class="best">${icon('medal')}${record.score.toFixed(1)} ${icon('clock')}${clockTime(record.time)}</div>`:''
  const second=!practice&&m.attempt===2&&m.runs.length===1
  const first=second?(m.runs[0].crashed?tr(m,'DNF','退賽'):m.runs[0].marks.total.toFixed(1)):''
  const selector=practice?`<div class="stepper">
    ${button('previous','', 'prev','',`aria-label="${tr(m,'Previous feature','上一個地形')}"`)}
    <div><small>${tr(m,'Drop in at','從這裡出發')}</small><b>${placeName(m,f?.name)||tr(m,'Summit','山頂')}</b></div>
    ${button('next','','next','',`aria-label="${tr(m,'Next feature','下一個地形')}"`)}
    </div>`:`<div class="format${second?' second':''}">${icon('flag')} ${second?tr(m,'Run two · First score '+first,'第二趟 · 首趟成績 '+first):tr(m,'Two runs. Best score counts.','共兩趟，取最高分。')}</div>`
  return `<section class="page select-page">
    ${surveyMarkup(m)}
    ${commonHeader(m,modeName(m))}
    <section class="choose">
      <h2>${tr(m,'Choose a line','選擇路線')}</h2>
      <nav class="routes">${options}</nav>
      <div class="route-info">
        <div><b>${line.features.length} ${tr(m,'features','個地形')}</b><i></i><b>340 m ${tr(m,'descent','落差')}</b>${best}</div>
        <p>${captions[m.line]}</p>
      </div>
      ${selector}
    </section>
    <footer>${button('start',second?tr(m,'To run two','前往第二趟'):tr(m,'To the start','前往起點'),'next','action')}${!m.touch?`<div class="navigation"><kbd>↑ ↓</kbd>${tr(m,'Line','路線')}${practice?'<kbd>← →</kbd>'+tr(m,'Feature','地形'):''} <kbd>${pad?'A':'Enter'}</kbd>${tr(m,'Select','確認')}</div>`:''}</footer>
  </section>`
}

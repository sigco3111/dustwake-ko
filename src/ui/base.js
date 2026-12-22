import {tr,placeName,localeNames} from '../locale.js'
import {brand,icon,titleArt,jersey} from './art.js'
import {KITS,collection} from '../kits.js'
import {challenges,totalStars} from '../challenges.js'

export {icon,brand}
export {tr,placeName}
export function button(action,label,symbol='',className='',more=''){
  return `<button type="button" class="${className}" data-action="${action}" ${more}>${symbol?icon(symbol):''}<span>${label}</span></button>`
}
export function iconButton(action,title,symbol,extra=''){
  return `<button type="button" class="tool ${extra}" data-action="${action}" aria-label="${title}" title="${title}">${icon(symbol)}</button>`
}
export function toolbar(m){
  const muted=!m.settings.sound||m.settings.volume===0
  return `<nav class="tools">
    ${button('language',({ko:'KO',en:'EN',zh:'繁中'}[m.settings.locale]),'','language',`aria-label="${tr(m,'Language','語言')} · ${localeNames[m.settings.locale]}"`)}
    ${iconButton('mute',muted?tr(m,'Unmute','開啟音效'):tr(m,'Mute','靜音'),muted?'muted':'volume')}
    ${iconButton('settings',tr(m,'Settings','設定'),'sliders')}
    </nav>`
}
export function menuItem(action,label,symbol,extra=''){
  return `<button type="button" class="menu-item ${extra}" data-action="${action}" data-nav>${icon(symbol)}<span>${label}</span>${icon('next')}</button>`
}
export function place(m){
  return `<span class="place">${icon('pin')}${placeName(m,'Vesper Mesa')}</span>`
}
export function navigation(m){
  if(m.touch)return ''
  const pad=m.device==='gamepad'
  return `<div class="navigation"><kbd>${pad?'◆':'↑ ↓'}</kbd>${tr(m,'Navigate','選擇')}<kbd>${pad?'A':'Enter'}</kbd>${tr(m,'Select','確認')}</div>`
}
const medalLabels=[['',''],['Bronze','銅牌'],['Silver','銀牌'],['Gold','金牌'],['Opal','蛋白石獎牌']]
export function medalName(m,n){return tr(m,...medalLabels[n])}
export function kitName(m,id){
  return tr(m,KITS[id].name,KITS[id].zh||KITS[id].name)
}
export function title(m) {
  return `<section class="page title-page">
    <header><div class="event-id">${brand()}${place(m)}</div>${toolbar(m)}</header>
    <div class="title-block">
      <h1 aria-label="${placeName(m,'Dustwake')}">${titleArt}</h1>
      <nav class="menu">
        ${menuItem('competition',tr(m,'Competition','競賽模式'),'flag','active')}
        ${menuItem('practice',tr(m,'Free ride','自由練習'),'ride')}
        ${menuItem('learn',tr(m,'Learn to ride','騎乘教學'),'head')}
      </nav>
    </div>
    <footer>${navigation(m)}</footer>
    <div class="title-extras">
      <button class="kit-entry" data-nav data-action="kits">${jersey(m.settings.kit)}${tr(m,'Rider kit','車手裝備')}
        <b>${collection(m.records).length} / ${KITS.length}</b></button>
      <button class="kit-entry" data-nav data-action="challenges">${icon('star')}${tr(m,'Trick challenges','特技挑戰')}
        <b>${totalStars(m.records)} / ${challenges.length}</b></button>
    </div>
  </section>`
}
export function commonHeader(m,label=''){
  return `<header><div class="event-id">${iconButton('back',tr(m,'Back','返回'),'back')}${brand()}${label?`<span class="place">${label}</span>`:''}</div>${toolbar(m)}</header>`
}
export function clockTime(t,precision=2){
  if(!t)return '–'
  const n=Math.round(t*100)
  const secs=(Math.floor(n/100)%60+'').padStart(2,'0')
  return Math.floor(n/6000)+':'+secs+(precision?'.'+(n%100+'').padStart(2,'0').slice(0,precision):'')
}

import {locales,localeNames,placeName} from '../locale.js'
import {tr,button,icon,menuItem,brand,iconButton,navigation,clockTime} from './base.js'
import {shortName,retryName} from './lines.js'
import {label} from '../bindings.js'
import {LINES} from '../course.js'
import {profile} from './profile.js'

export const cameras=['helmet','pole','chase']
export function cameraName(m,key){
  const names={helmet:['Helmet','頭盔'],pole:['Pole','自拍桿'],chase:['Chase','追蹤'],track:['Trackside','定點'],drone:['Drone','空拍'],auto:['Director','自動切鏡']}
  return tr(m,...names[key])
}
export const choices={
  ghost:['off','guide','best'],camera:cameras,quality:['high','balanced','low'],locale:locales,
  volume:[0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1],
  distortion:[0,.25,.5,.75,1],assist:[0,.3,.6,.75,.9,1]
}
export function adjust(settings,key,direction){
  if(!Object.hasOwn(settings,key))return
  const list=choices[key]
  if(list){
    const v=settings[key]
    if(typeof list[0]==='number'){
      const next=direction<0?list.findLast(n=>n<v):list.find(n=>n>v)
      if(next===undefined)return
      settings[key]=next
      if(key==='volume')settings.sound=next>0
    }else settings[key]=list[(list.indexOf(v)+direction+list.length)%list.length]
  }else if(typeof settings[key]==='boolean')settings[key]=!settings[key]
}
const entries=[
  ['controls','Controls','操作說明'],['camera','Camera','視角'],['quality','Graphics','畫質'],
  ['distortion','Lens distortion','鏡頭變形'],['shake','Camera shake','鏡頭震動'],
  ['guide','Line guide','路線引導'],['assist','Steering assist','轉向輔助'],
  ['invert','Invert air pitch','反轉空中俯仰'],['touch','Touch controls','觸控按鈕'],
  ['volume','Volume','音量'],['sound','Sound','音效'],['music','Music','音樂'],
  ['ghost','Free ride ghost','練習幽靈車手'],['locale','Language','語言']
]
function sheet(m,title,contents,extra=''){
  return `<section class="page sheet ${extra}"><header>
    <div class="event-id">${iconButton('back',tr(m,'Back','返回'),'back')}<h3>${title}</h3></div>
    ${brand()}</header>${contents}</section>`
}
export function ghostName(m){
  return tr(m,...{off:['Off','關'],guide:['Guide','領騎'],best:['Best time','最佳時間']}[m.settings.ghost])
}
export function options(m) {
  const s=m.settings
  const on=tr(m,'On','開'),off=tr(m,'Off','關')
  const value=k=>{
    if(k==='quality')return tr(m,...{high:['High','高'],balanced:['Balanced','平衡'],low:['Low','低']}[s[k]])
    if(k==='locale')return localeNames[s[k]]
    if(k==='camera')return cameraName(m,m.drill?.challenge?m.board.view:s[k])
    if(k==='ghost')return ghostName(m)
    if(k==='touch')return s[k]?tr(m,'Always','常開'):tr(m,'Auto','自動')
    if(typeof s[k]==='number')return Math.round(s[k]*100)+'%'
    return s[k]?on:off
  }
  const row=([key,en,zh])=>{
    const link=key==='controls',label=tr(m,en,zh)
    const relation=link?'':'aria-describedby="current-'+key+'"'
    return `<div class="option">
      <button data-nav ${relation} data-action="${link?'controls':'set.'+key}">${label}</button>
      ${link?icon('next'):`<button ${relation} data-action="less.${key}" aria-label="${label} −">${icon('prev')}</button>
      <span id="current-${key}">${value(key)}</span><button ${relation} data-action="set.${key}" aria-label="${label} +">${icon('next')}</button>`}
      </div>`
  }
  return sheet(m,tr(m,'Settings','設定'),`<div class="option-list" data-scroll>${entries.map(row).join('')}</div>
    <footer>${button('back',tr(m,'Done','完成'),'check','action')}${navigation(m)}</footer>`)
}

function bindings(m){
  const k=name=>label(m,'keys',name),p=name=>label(m,'pad',name)
  const pitchPair=(back,front)=>m.settings.invert?front+' '+back:back+' '+front
  const touchPitch=pitchPair('↶','↷')
  return [
    ['Pedal','踩踏',k('pedal')+' / ↑',p('pedal'),'Pedal','踩踏'],
    ['Steer / spin','轉向／水平旋轉',k('left')+' '+k('right')+' / ← →','LS ↔','Slide','滑動'],
    ['Front brake','前煞車',k('front')+' / ↓',p('front'),'Brake','前煞'],
    ['Rear brake','後煞車',k('rear'),p('rear'),'Skid','後煞'],
    ['Pump / preload','壓車／預壓',k('pump'),p('pump'),'Pump','預壓'],
    ['Back / front flip','後空翻／前空翻',pitchPair(k('backflip'),k('frontflip')),'LS/RS '+pitchPair('↓','↑'),touchPitch,touchPitch],
    ['Tabletop','側傾壓車',k('rollLeft')+' '+k('rollRight'),'RS ↔','⇤ ⇥','⇤ ⇥'],
    ['No-hander','放雙手',k('nohand'),p('nohand'),'Hands','放手'],
    ['One-footer','單腳',k('onefoot'),p('onefoot'),'Foot','單腳'],
    ['Barspin','轉把',k('barspin'),p('barspin'),'Bars','轉把'],
    ['Tailwhip','甩尾繞車',k('tailwhip'),p('tailwhip'),'Whip','甩尾'],
    ['Full extension','飛身伸展',k('extend'),p('extend'),'Fly','伸展'],
    ['Camera','視角',k('camera'),p('camera'),'◉','◉'],
    ['Guide / mute','引導／靜音',k('guide')+' '+k('mute'),p('guide')+' '+p('mute'),'Settings','設定'],
    ['Pause','暫停','Esc / '+k('pause'),'Menu','Ⅱ','Ⅱ'],
    ['Retry / summit','重試／山頂',k('retry')+' / '+k('restart'),p('retry')+' / Menu','Pause','暫停'],
    ['Free ride feature','練習地形',k('previous')+' '+k('next'),p('previous')+' '+p('next'),'Pause','暫停']
  ]
}
export function controls(m){
  const headings=[tr(m,'Action','動作'),tr(m,'Keys','鍵盤'),tr(m,'Pad','手把'),tr(m,'Touch','觸控')]
  const cells=bindings(m).map(([en,zh,k,p,t,tc])=>[tr(m,en,zh),k,p,tr(m,t,tc)].map(v=>'<span>'+v+'</span>').join('')).join('')
  const btn=name=>label(m,'mouse',name)
  const tips=[
    [`Hold a mouse button and drag to steer and shift your weight. ${btn('pedal')} to pedal, ${btn('front').toLowerCase()} to brake, ${btn('pump').toLowerCase()} to preload.`,`按住滑鼠拖曳來轉向與移動重心。${btn('pedal')}踩踏，${btn('front')}煞車，${btn('pump')}預壓。`],
    ['Hold preload through a lip. For extra height release just before takeoff. Tap to hop on flat ground.','在跳台上持續預壓，起跳前放開可跳得更高。在平地短按可跳起。'],
    ['Release steering in the air before a spin. Hold a flip for about 0.8 s. Catch the grips and pedals before landing.','在空中先放開轉向再開始旋轉。空翻按住約 0.8 秒。落地前讓手腳回到原位。'],
    ['To spin and flip together, hold LS diagonally or slide sideways from a flip button.','想同時旋轉和空翻，可將左搖桿推向斜角，或從空翻鍵向側邊滑動。'],
    ['Allow 0.53 s for a barspin or 0.74 s for a tailwhip. Vary your combos to score higher.','轉把需 0.53 秒，甩尾繞車需 0.74 秒。組合不同動作並減少重複可提高得分。'],
    ['In Free ride, watch for the Release cue. Keep holding for a second turn if you have time.','自由練習的路線引導會在落地或轉完一圈前提示放開。若還有時間，可繼續按住轉第二圈。'],
    ['In Free ride choose a ghost at the start. Guide rides ahead. Best time races your fastest full descent. A minus sign means you are ahead.','自由練習出發前可選擇幽靈車手。領騎會在前方示範路線，最佳時間會重現你的最快全程。負號表示領先。'],
    ['In competition, Retry or Restart clears both runs. Personal bests stay saved.','競賽中重試或重啟賽事會清除兩趟成績，個人紀錄仍會保留。'],
    ['Pause a replay near a jump. Choose Practice to compare attempts without changing your score.','在跳台附近暫停重播，選擇「練習」即可比較每次嘗試。原始成績會保留。']
  ]
  return sheet(m,tr(m,'Controls','操作說明'),`<div class="bindings" data-scroll><div class="keys">
    ${headings.map(v=>'<b>'+v+'</b>').join('')}${cells}</div><aside>${tips.map(pair=>'<p>'+tr(m,...pair)+'</p>').join('')}</aside></div>
    <footer>${button('back',tr(m,'Done','完成'),'check','action','data-nav')}
    ${button('bindings',tr(m,'Customize','自訂操作'),'sliders','action alt','data-nav')}</footer>`,'wide')
}
export function pause(m) {
  const free=m.mode==='practice',training=m.playScreen==='tutorial'
  const retry=free&&!training?menuItem('retry',retryName(m),'replay'):''
  const more=free&&!training&&!m.drill?`<div class="skip-row">${button('previous',tr(m,'Previous','上一個'),'prev')}${button('next',tr(m,'Next feature','下一個地形'),'next')}</div>`:''
  return `<section class="page aside-menu">
    <header>${brand()}<span>${training||m.drill?placeName(m,LINES[m.line].name):clockTime(m.ride.b.time||.001)} &nbsp;/&nbsp; ${training?tr(m,'Lesson','教學'):shortName(m)}</span></header>
    <main><h2>${tr(m,'Paused','已暫停')}</h2>
    <nav class="menu">
      ${menuItem('resume',tr(m,'Resume','繼續'),'go','active')}
      ${retry}
      ${m.drill?.challenge?menuItem('toFilm',tr(m,'Challenges','特技挑戰'),'star'):m.drill?menuItem('toFilm',tr(m,'Back to replay','返回重播'),'replay'):
        menuItem('restart',training?tr(m,'Restart lesson','重新教學'):free?tr(m,'Restart run','重新出發'):tr(m,'Restart event','重啟賽事'),'mountains')}
      ${menuItem('controls',tr(m,'Controls','操作說明'),'ride')}
      ${menuItem('settings',tr(m,'Settings','設定'),'sliders')}
      ${menuItem('title',tr(m,'Exit to title','返回主畫面'),'close')}
    </nav>${more}</main>
    ${training||m.drill?'':profile(m)}
    <footer>${navigation(m)}</footer>
    </section>`
}

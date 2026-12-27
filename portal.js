import icons from './icons.js'
const $=q=>document.querySelector(q),app=$('#app')
const icon=n=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+icons[n].map(([tag,attr])=>'<'+tag+' '+Object.entries(attr).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
const btn=(a,t,i='',cl='outline')=>'<button type="button" class="'+cl+'" data-act="'+a+'">'+(i?icon(i):'')+t+'</button>'
const invite=location.hash.slice(1)
const valid=/^[\w-]{32}$/.test(invite)
window.addEventListener('hashchange',()=>location.reload())
const record='learning-preview-v1'
let data,key,videoURL,trainerURL,loading,screen,storeOK=true
let progress={video:false,practice:false,history:[]}
try{
  const saved=JSON.parse(localStorage.getItem(record))
  if(saved&&Array.isArray(saved.history))progress=saved
}catch{storeOK=false}
function save(){
  try{localStorage.setItem(record,JSON.stringify(progress))}catch{storeOK=false}
}
async function load(name){
  const res=await fetch('./'+name,{credentials:'omit',referrerPolicy:'no-referrer'})
  if(!res.ok)throw Error('Не удалось загрузить материал. Проверьте подключение и повторите попытку.')
  return new Uint8Array(await res.arrayBuffer())
}
function openPart(bytes,name){
  return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28),additionalData:new TextEncoder().encode(name)},key,bytes.slice(28))
}
if(!valid)$('#notice').textContent='Для входа откройте полную ссылку из приглашения или отсканируйте личный QR-код.'
$('#signin').onsubmit=async e=>{
  e.preventDefault()
  if(!valid)return
  const form=e.target,b=form.querySelector('button')
  b.disabled=true;b.textContent='Открываем курс…'
  try{
    const pack=await load('lesson.bin')
    const fields=new FormData(form)
    const raw=new TextEncoder().encode(JSON.stringify([invite,fields.get('login').trim(),fields.get('password')]))
    const base=await crypto.subtle.importKey('raw',raw,'PBKDF2',false,['deriveKey'])
    key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:pack.slice(0,16),iterations:600000},base,{name:'AES-GCM',length:256},false,['decrypt'])
    data=JSON.parse(new TextDecoder().decode(await openPart(pack,'lesson.bin')))
    form.reset()
    trainerURL=URL.createObjectURL(new Blob([data.trainer],{type:'text/html;charset=utf-8'}))
    render('home')
  }catch(err){
    $('#notice').textContent=err.name==='OperationError'?'Проверьте логин, пароль и ссылку для входа.':'Не удалось открыть курс. Проверьте интернет и обновите страницу.'
    b.disabled=false;b.textContent='Войти'
  }
}
$('#signin button').textContent='Войти'
$('#signin button').disabled=!valid
function marks(){
  const score=Math.max(0,...progress.history)
  const done=Number(progress.video)+Number(progress.practice)+Number(score>=80)
  return {score,done,percent:Math.round(100*done/3),next:!progress.video?'video':!progress.practice?'practice':'quiz'}
}
const lessons=[['video','Видео','Video'],['practice','Тренажёр','ChefHat'],['quiz','Тест','ClipboardCheck']]
function render(page){
  screen=page
  const docs=page==='docs',m=marks()
  const logo='data:image/webp;base64,'+data.logo
  app.innerHTML=`<header class="top"><div class="wrap bar"><span class="brand"><img alt="Ниндзя-Пицца" src="${logo}"></span>
    <nav aria-label="Учебный центр">${btn('home','Моё обучение','GraduationCap',docs?'':'on')}${btn('docs','Документы','LibraryBig',docs?'on':'')}</nav>
    <div class="who"><span class="avatar">СВ</span><div>Саша Волков<small>Сотрудник · Демо</small></div><button class="ib" data-act="exit" aria-label="Выйти">${icon('LogOut')}</button></div></div></header>
    <main class="wrap content"><div id="view"></div><small class="banner-note">${storeOK?'Демоверсия · Прогресс хранится в этом браузере.':'Браузер не сохраняет прогресс. Не закрывайте вкладку во время обучения.'}</small></main>`
  $('.brand').style.setProperty('--logo','url('+logo+')')
  $('nav .on').setAttribute('aria-current','page')
  const view=$('#view')
  if(page==='home'){
    view.innerHTML=`<h1>Моё обучение</h1><section class="feature"><div><div class="line"><span class="badge ${m.done===3?'green':'orange'}">${m.done===3?'Завершено':m.done?'В процессе':'Назначено'}</span>Пройдено ${m.done} из 3</div>
      <h2>${data.title}</h2><p>Видео · Тренажёр · Тест</p>
      <div class="meter"><progress max="100" value="${m.percent}" aria-label="Прогресс"></progress>${m.percent}%</div>
      ${btn(m.done===3?'video':m.next,m.done===3?'Повторить курс':m.done?'Продолжить':'Начать курс','CirclePlay','primary')}</div>
      <div class="art"><img src="data:image/webp;base64,${data.cover}" alt=""></div></section>
      <h2 class="below">Содержание курса</h2>`+
      lessons.map(([id,title,ic],j)=>`<button class="courseRow" data-act="${id}"><span class="thumb">${icon(ic)}</span><span class="grow">${title}<small>${['Сборка пиццы · 58 секунд','Соберите пиццу за 7 действий','5 вопросов · Для зачёта нужно 80%'][j]}</small></span>${[progress.video,progress.practice,m.score>=80][j]?'<span class="badge green">Пройдено</span>':''}${icon('ChevronRight')}</button>`).join('')
    if(progress.history.length)view.insertAdjacentHTML('beforeend','<h3 class="below">Результаты теста</h3><p>Попыток — '+progress.history.length+' · Лучший результат — '+m.score+'%</p>')
  }else if(docs){
    view.innerHTML=`<h1>Документы</h1><article class="paper file"><h2>${data.title} · Памятка</h2>
      <p>${data.steps[0]}</p><p>${data.steps[1]}</p><p>После выпечки смажьте бортик маслом Конфи.</p>
      <small>Учебная памятка по материалам тренажёра. Для работы используйте утверждённую технологическую карту.</small>
      <div class="actions">${btn('video','Смотреть видео','CirclePlay','primary')}${btn('practice','Открыть тренажёр','ChefHat')}</div></article>`
  }else{
    view.innerHTML=`<div class="heading">${btn('home','Моё обучение','ArrowLeft','link')}<h2>${data.title}</h2></div>
      <div class="tabs">${lessons.map(([id,t])=>btn(id,t,'',id===page?'selected':'')).join('')}</div><section class="paper"></section>`
    const panel=$('.paper')
    if(page==='video'){
      panel.innerHTML='<div class="line"><h2>Сборка пиццы</h2><span>0:58</span></div><p>'+data.steps[0]+'</p><div id="film" role="status">Загружаем видео…</div><div class="actions">'+btn('watch','Видео изучено','Check','primary')+'</div>'
      showFilm()
    }else if(page==='practice'){
      panel.innerHTML='<iframe title="Тренажёр сборки пиццы" sandbox="allow-scripts" src="'+trainerURL+'"></iframe><div class="actions"><span id="practice-status" role="status"></span>'+btn('quiz','Перейти к тесту','ArrowRight','primary')+'</div>'
      practiceStatus()
    }else{
      panel.innerHTML=`<h2>Итоговый тест</h2><p>Для зачёта ответьте правильно хотя бы на четыре вопроса из пяти. Тест можно повторять.</p>
        <form id="quiz">${data.questions.map((q,j)=>'<fieldset><legend>'+(j+1)+'. '+q.text+'</legend>'+q.options.map((o,k)=>'<label class="choice"><input required type="radio" name="q'+j+'" value="'+k+'">'+o+'</label>').join('')+'</fieldset>').join('')}
        <button class="primary">Проверить ответы</button></form><div class="summary" role="status"></div>`
      $('#quiz').onsubmit=grade
    }
  }
  window.scrollTo(0,0)
}
async function showFilm(){
  const slot=$('#film')
  try{
    if(!videoURL){
      loading??=Promise.all(data.parts.map(async name=>openPart(await load(name),name))).then(parts=>URL.createObjectURL(new Blob(parts,{type:'video/mp4'}))).finally(()=>{loading=null})
      videoURL=await loading
    }
    if(!slot.isConnected)return
    slot.innerHTML='<video controls playsinline preload="metadata" src="'+videoURL+'"></video>'
    slot.querySelector('video').onended=()=>{progress.video=true;save()}
  }catch{
    slot.innerHTML='<p>Не удалось загрузить видео. Проверьте интернет.</p>'+btn('video','Повторить','RefreshCw')
  }
}
function practiceStatus(){
  $('#practice-status').textContent=progress.practice?'Тренажёр пройден':'Для зачёта завершите все действия в тренажёре.'
}
window.addEventListener('message',e=>{
  if(screen==='practice'&&e.source===$('iframe')?.contentWindow&&e.data==='practice-complete'){
    progress.practice=true;save();practiceStatus()
  }
})
function grade(e){
  e.preventDefault()
  const values=new FormData(e.target)
  let correct=0
  data.questions.forEach((q,j)=>{
    const el=e.target.querySelectorAll('fieldset')[j],ok=Number(values.get('q'+j))===q.correct
    el.classList.toggle('fail',!ok)
    el.querySelector('.tip')?.remove()
    if(ok)correct++
    else el.insertAdjacentHTML('beforeend','<p class="tip">Верный ответ — '+q.options[q.correct]+'</p>')
  })
  const score=correct*20
  progress.history.push(score);save()
  for(const field of e.target.querySelectorAll('input,button'))field.disabled=true
  e.target.querySelector('button').hidden=true
  const summary=$('.summary')
  summary.innerHTML='<h2>'+score+'% · '+(score>=80?'Тест пройден':'Попробуйте ещё раз')+'</h2><p>Верных ответов — '+correct+' из 5. '+(marks().done===3?'Курс завершён.':score>=80?'Завершите оставшиеся шаги курса.':'Проверьте выделенные ответы.')+'</p><div class="actions">'+btn('quiz','Повторить тест','RefreshCw')+btn('home','К курсу','ArrowRight','primary')+'</div>'
  summary.scrollIntoView({block:'center'})
}
app.addEventListener('click',e=>{
  const action=e.target.closest('[data-act]')?.dataset.act
  if(!action)return
  if(action==='exit'){location.reload();return}
  if(action==='watch'){progress.video=true;save();return render('practice')}
  render(action)
})

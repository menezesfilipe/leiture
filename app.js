const key = 'leiture-data-v1';
const timerKey = 'leiture-timer-v1';
const demo = { books: [], sessions: [] };
let data = JSON.parse(localStorage.getItem(key) || JSON.stringify(demo));
let view = 'home', timer = null, timerBook = null, timerState = null;
const app = document.querySelector('#app'); const modalRoot = document.querySelector('#modal-root');
const save = () => localStorage.setItem(key, JSON.stringify(data));
const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
// v2: datas no fuso local (antes eram UTC; o id guarda o instante do registro) e sem sessões de livros já excluídos.
function migrate(){
  if (data.version >= 2) return;
  data.sessions = data.sessions.filter(s => data.books.some(b => b.id === s.bookId)).map(s => ({...s, date: localDate(new Date(s.id))}));
  data.version = 2;
  save();
}
migrate();
// Livro atual: o escolhido; se ele acabou ou foi excluído, o lido mais recentemente.
function activeBook(){
  const open = data.books.filter(b => !b.completed);
  const lastRead = b => Math.max(0, ...data.sessions.filter(s => s.bookId === b.id).map(s => s.id));
  return open.find(b => b.id === data.currentId) || open.sort((a, b) => lastRead(b) - lastRead(a))[0] || null;
}
function setCurrent(id){ data.currentId = id; save(); go('home'); }
const pagePct = b => Math.min(100, Math.round((b.page / b.pages) * 100));
const fmtTime = mins => { const h = Math.floor(mins / 60), m = Math.round(mins % 60); return h ? `${h}h ${m}min` : `${m} min`; };
const validSessions = () => data.sessions.filter(s => s.pages > 0 || s.minutes > 0);
const daySet = () => new Set(validSessions().map(s => s.date));
const readDays = () => daySet().size;
const readToday = () => daySet().has(localDate());
function streak(){
  const days = daySet(), d = new Date();
  let n = 0;
  if (!days.has(localDate(d))) d.setDate(d.getDate() - 1); // o dia de hoje ainda não acabou
  while (days.has(localDate(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function today(goal){
  const sessions = validSessions().filter(s => s.date === localDate());
  const minutes = sessions.reduce((n, s) => n + s.minutes, 0), pages = sessions.reduce((n, s) => n + s.pages, 0);
  // Registro só com páginas não tem tempo para comparar com a meta: conta como leitura feita.
  return { read: sessions.length > 0, done: minutes >= goal || sessions.some(s => !s.minutes), minutes, pages };
}
function homeIntro(t, goal){
  if (!t.read) return { title: 'Vamos continuar?', text: 'Uma pequena sessão é tudo que você precisa.' };
  if (!t.done) return { title: 'Você já leu hoje.', text: `${t.minutes} de ${goal} minutos. Se quiser, continue mais um pouco.` };
  const amount = t.minutes >= goal ? fmtTime(t.minutes) : `${t.pages} ${t.pages === 1 ? 'página' : 'páginas'}`;
  return { title: 'Leitura de hoje feita.', text: `${amount} hoje. Até amanhã.` };
}
function cover(title, author){ return `<div class="book-cover"><span class="cover-title">${esc(title)}</span><span class="cover-author">${esc(author || 'leitura')}</span></div>`; }
function esc(t=''){return String(t).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));}
function nav(){return `<header class="topbar"><button class="logo" onclick="go('home')">leit<i>u</i>re</button><nav class="nav"><button class="${view==='home'?'active':''}" onclick="go('home')">Hoje</button><button class="${view==='library'?'active':''}" onclick="go('library')">Biblioteca</button><button class="${view==='stats'?'active':''}" onclick="go('stats')">Progresso</button></nav></header>`}
function home(){ const b=activeBook(); if(!b) return `${nav()}<section class="empty"><div class="eyebrow">Seu próximo capítulo começa aqui</div><h2>Qual livro vamos ler?</h2><p>Crie um pequeno ritual diário. Sem pressão, só progresso.</p><br><button class="button accent" onclick="bookModal()">Adicionar meu primeiro livro</button></section>`; const t=today(b.goal), intro=homeIntro(t,b.goal); return `${nav()}<section><div class="eyebrow">Seu momento de hoje</div><h1 class="greeting">${intro.title}</h1><p class="subhead">${intro.text}</p><article class="continue">${cover(b.title,b.author)}<div class="reading-info"><span class="eyebrow">Em leitura · ${esc(b.category || 'Sem categoria')}</span><h2>${esc(b.title)}</h2><p class="meta">${esc(b.author || 'Autor não informado')}</p><div class="progress-head"><span>PÁGINA ${b.page} DE ${b.pages}</span><strong>${pagePct(b)}%</strong></div><div class="progress-track"><div class="progress-fill" style="width:${pagePct(b)}%"></div></div><p class="goal">Seu ritual: <strong>${b.goal} minutos de leitura</strong></p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="button ${t.done?'outline':'accent'}" onclick="startTimer(${b.id})">${t.done?'Ler mais um pouco':'Começar leitura'} <span aria-hidden="true">→</span></button><button class="button outline" onclick="manualLog()">Li fora do aplicativo</button></div></div></article></section>${quickStats()}`; }
function quickStats(){const pages=data.sessions.reduce((n,s)=>n+s.pages,0), mins=data.sessions.reduce((n,s)=>n+s.minutes,0);return `<section><div class="section-head"><h2>O que você construiu</h2><button class="text-button" onclick="go('stats')">Ver progresso →</button></div><div class="stats"><div class="stat"><strong>${data.books.filter(b=>b.completed).length}</strong><span>livros concluídos</span></div><div class="stat"><strong>${pages}</strong><span>páginas lidas</span></div><div class="stat"><strong>${fmtTime(mins)}</strong><span>tempo de leitura</span></div><div class="stat"><strong>${streak()}</strong><span>dias seguidos</span></div></div></section>`}
function library(){const current=activeBook();return `${nav()}<section><div class="section-head"><div><div class="eyebrow">Sua estante</div><h1 class="greeting" style="font-size:48px">Biblioteca</h1></div><button class="button accent" onclick="bookModal()">+ Adicionar livro</button></div><div class="library-grid">${data.books.length?data.books.map(b=>`<article class="book-card">${cover(b.title,b.author)}<div><h3>${esc(b.title)}</h3><p>${esc(b.author||'Autor não informado')} · ${esc(b.category||'Sem categoria')}</p></div><footer><span>${b.completed?'CONCLUÍDO':b===current?`ATUAL · ${b.page} / ${b.pages}`:`${b.page} / ${b.pages} PÁGINAS`}</span><span class="card-actions">${b.completed?'':b===current?`<button class="text-button" onclick="startTimer(${b.id})">Continuar →</button>`:`<button class="text-button" onclick="setCurrent(${b.id})">Ler este</button>`}<button class="text-button" onclick="bookModal(${b.id})">Editar</button></span></footer></article>`).join(''):`<div class="empty"><h2>Sua estante está vazia.</h2><p>Adicione o livro que está esperando por você.</p></div>`}</div></section>`}
function stats(){const pages=data.sessions.reduce((n,s)=>n+s.pages,0),mins=data.sessions.reduce((n,s)=>n+s.minutes,0);return `${nav()}<section><div class="eyebrow">Seu caminho até aqui</div><h1 class="greeting">Progresso, não pressão.</h1><p class="subhead">Cada página é parte do seu hábito.</p><div class="stats"><div class="stat"><strong>${data.books.filter(b=>b.completed).length}</strong><span>livros concluídos</span></div><div class="stat"><strong>${pages}</strong><span>páginas lidas</span></div><div class="stat"><strong>${fmtTime(mins)}</strong><span>tempo total</span></div><div class="stat"><strong>${readDays()}</strong><span>dias de leitura</span></div></div><div class="section-head"><h2>Sequência atual</h2></div><div class="empty"><h2>🔥 ${streak()} ${streak()===1?'dia':'dias'} de leitura</h2><p>${readToday() ? 'Até amanhã. O ritual está ficando mais forte.' : streak() ? 'Uma pequena leitura hoje continua o caminho.' : 'Sua próxima leitura pode iniciar uma sequência.'}</p></div></section>`}
function render(){clearInterval(timer);timer=null;modalRoot.innerHTML=''; app.className='app'; app.innerHTML=view==='home'?home():view==='library'?library():stats();} function go(v){view=v;render()}
function bookModal(id){const b=id?data.books.find(x=>x.id===id):null;modalRoot.innerHTML=`<div class="modal-overlay"><form class="modal" onsubmit="saveBook(event,${id||'null'})"><button type="button" class="close" onclick="closeModal()">×</button><h2>${b?'Editar livro':'Um livro por vez.'}</h2><p class="intro">${b?'Atualize o que precisar para seguir lendo.':'Seu único compromisso agora é começar.'}</p><div class="form-grid"><div class="wide"><label>Título</label><input required name="title" value="${esc(b?.title)}" placeholder="Ex.: O Velho e o Mar"></div><div><label>Autor</label><input name="author" value="${esc(b?.author)}" placeholder="Ernest Hemingway"></div><div><label>Categoria</label><input name="category" value="${esc(b?.category)}" placeholder="Literatura"></div><div><label>Total de páginas</label><input required min="1" type="number" name="pages" value="${b?.pages||''}" placeholder="128"></div><div><label>Página atual</label><input required min="0" type="number" name="page" value="${b?.page||'0'}"></div><div class="wide"><label>Seu tempo diário</label><select name="goal">${[10,15,20,30,45,60].map(x=>`<option ${b?.goal===x?'selected':''} value="${x}">${x} minutos</option>`).join('')}</select></div></div><div class="modal-actions">${b?`<button type="button" class="button small danger" onclick="deleteBook(${b.id})">Excluir</button>`:''}<button type="button" class="button outline" onclick="closeModal()">Cancelar</button><button class="button accent">${b?'Salvar alterações':activeBook()?'Guardar na estante':'Começar a ler'}</button></div></form></div>`}
function closeModal(){modalRoot.innerHTML=''} function saveBook(e,id){e.preventDefault();const f=Object.fromEntries(new FormData(e.target));if(+f.page>+f.pages)return alert('A página atual não pode ser maior que o total.');const obj={id:id||Date.now(),title:f.title,author:f.author,category:f.category,pages:+f.pages,page:+f.page,goal:+f.goal,completed:+f.page===+f.pages};const current=activeBook();if(id)data.books=data.books.map(b=>b.id===id?{...b,...obj}:b);else{data.books.unshift(obj);data.currentId=current?current.id:obj.id}save();closeModal();go(!id&&current?'library':'home')} function deleteBook(id){if(confirm('Excluir este livro e suas sessões?')){data.books=data.books.filter(b=>b.id!==id);data.sessions=data.sessions.filter(s=>s.bookId!==id);save();closeModal();render()}}
function persistTimer(){localStorage.setItem(timerKey, JSON.stringify(timerState))}
function syncTimer(){if(!timerState||timerState.paused)return;const now=Date.now(),passed=Math.min(timerState.remaining,Math.floor((now-timerState.runningSince)/1000));if(passed>0){timerState.remaining-=passed;timerState.elapsed+=passed;timerState.runningSince=now;persistTimer()}}
function startTimer(id,resume=false){clearInterval(timer);timer=null;timerBook=data.books.find(b=>b.id===id);if(!timerBook)return;const saved=JSON.parse(localStorage.getItem(timerKey)||'null');timerState=resume&&saved&&saved.bookId===id?saved:{bookId:id,remaining:timerBook.goal*60,elapsed:0,runningSince:Date.now(),paused:false};if(!resume&&!timerState.paused)timerState.runningSince=Date.now();persistTimer();view='timer';app.className='app';app.innerHTML=`<section class="timer-screen"><div class="eyebrow">Seu momento de leitura</div><p class="timer-book">${esc(timerBook.title)}</p><div id="timer-display" class="timer-display"></div><div class="timer-bar"><div id="timer-progress"></div></div><p class="muted">Só você, seu livro e alguns minutos.</p><div class="timer-actions"><button class="button outline" onclick="finishTimer()">Encerrar sessão</button><button class="button accent" id="pause-btn" onclick="toggleTimer()">${timerState.paused?'Continuar':'Pausar'}</button></div></section>`;tick();if(timerState&&!timerState.paused)timer=setInterval(tick,1000)}
function tick(){if(!timerState||timerState.ended)return;syncTimer();const m=Math.floor(timerState.remaining/60),s=timerState.remaining%60,display=document.querySelector('#timer-display'),bar=document.querySelector('#timer-progress');if(display)display.textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;if(bar)bar.style.width=`${(1-timerState.remaining/(timerBook.goal*60))*100}%`;if(timerState.remaining<=0)finishTimer()}
function toggleTimer(){if(!timerState||timerState.ended)return;if(timerState.paused){timerState.paused=false;timerState.runningSince=Date.now();timer=setInterval(tick,1000);document.querySelector('#pause-btn').textContent='Pausar'}else{syncTimer();timerState.paused=true;clearInterval(timer);timer=null;document.querySelector('#pause-btn').textContent='Continuar'}persistTimer()}
// A sessão encerrada continua salva até ser registrada ou descartada, mesmo se o app fechar.
function finishTimer(){
  if (!timerState || timerState.ended) return;
  syncTimer(); clearInterval(timer); timer = null;
  timerState.paused = true; timerState.ended = true; persistTimer();
  pageModal(timerBook, timerState);
}
function clearTimer(){ clearInterval(timer); timer = null; timerState = null; localStorage.removeItem(timerKey); }
function backToReading(){
  timerState.ended = false; timerState.paused = false; timerState.runningSince = Date.now(); persistTimer();
  closeModal(); startTimer(timerState.bookId, true);
}
function discardSession(){ if (confirm('Descartar esta sessão? O tempo lido não será registrado.')) { clearTimer(); go('home'); } }
function manualLog(){const b=activeBook();if(!b)return bookModal();pageModal(b)}
function pageModal(b, session){
  const goalReached = session && session.remaining <= 0;
  const actions = session
    ? `<button type="button" class="button outline" onclick="discardSession()">Descartar</button>${goalReached ? '' : '<button type="button" class="button outline" onclick="backToReading()">Voltar à leitura</button>'}`
    : `<button type="button" class="button outline" onclick="closeModal();go('home')">Cancelar</button>`;
  modalRoot.innerHTML = `<div class="modal-overlay"><form class="modal" onsubmit="registerSession(event,${b.id},${!!session})">
    <h2>Onde você parou?</h2><p class="intro">Registrar uma sessão ajuda você a voltar amanhã.</p>
    <label for="session-page">Página atual</label><input id="session-page" required autofocus type="number" min="${b.page}" max="${b.pages}" name="page" value="${b.page}">
    <label for="session-minutes" style="margin-top:15px">Quantos minutos você leu? ${session ? '' : '<span class="muted">(opcional)</span>'}</label><input id="session-minutes" type="number" min="0" max="1440" name="minutes" placeholder="Minutos" value="${session ? Math.round(session.elapsed / 60) : ''}">
    ${goalReached ? '<p class="helper">Leu além do tempo planejado? Ajuste os minutos.</p>' : ''}
    <div class="modal-actions">${actions}<button class="button accent">Registrar leitura</button></div></form></div>`;
}
function registerSession(e, id, fromTimer){
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target)), b = data.books.find(x => x.id === id);
  const newPage = +f.page, pages = Math.max(0, newPage - b.page), minutes = +f.minutes || 0;
  if (!pages && !minutes) return alert('Informe a página em que parou ou quantos minutos você leu.');
  const now = new Date();
  b.page = newPage; b.completed = newPage === b.pages;
  data.sessions.push({ id: now.getTime(), bookId: id, pages, minutes, date: localDate(now) });
  save(); if (fromTimer) clearTimer(); closeModal();
  if (b.completed) { view = 'complete'; showCompletion(b); } else go('home');
}
function showCompletion(b){app.className='app';app.innerHTML=`${nav()}<section class="completion"><div class="leaf">✦</div><div class="eyebrow">Uma história terminou</div><h1>Livro concluído.</h1><p>Você chegou ao fim de <strong>${esc(b.title)}</strong>. Guarde este momento — ele é seu.</p><div class="stats"><div class="stat"><strong>${b.pages}</strong><span>páginas</span></div><div class="stat"><strong>${data.sessions.filter(s=>s.bookId===b.id).length}</strong><span>sessões</span></div><div class="stat"><strong>${fmtTime(data.sessions.filter(s=>s.bookId===b.id).reduce((n,s)=>n+s.minutes,0))}</strong><span>tempo lido</span></div><div class="stat"><strong>✓</strong><span>concluído</span></div></div><br><button class="button accent" onclick="${activeBook()?"go('library')":"bookModal()"}">Escolher próximo livro</button></section>`}
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(view==='timer')tick();else if(view==='home'&&!modalRoot.innerHTML)render()});
const savedTimer=JSON.parse(localStorage.getItem(timerKey)||'null');
if(savedTimer&&data.books.some(book=>book.id===savedTimer.bookId)){
  if(savedTimer.ended){render();timerState=savedTimer;timerBook=data.books.find(b=>b.id===savedTimer.bookId);pageModal(timerBook,timerState)}
  else startTimer(savedTimer.bookId,true);
}else render();

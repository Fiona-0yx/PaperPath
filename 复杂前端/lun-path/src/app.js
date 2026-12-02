import { grove, groveState } from './grove.js';
import { groveCategories } from '../shared/grove-categories.js';
import { intake, persistIntake, recordCheck, submitPortrait, addReadingNote, removeReadingNote, updateReadingNote } from './journal-state.js';
import { papers } from '../shared/papers.js';
import { escape } from './components.js';
import { mountPaperSearch, mountRecommendations, restoreSubmittedPortrait } from './recommendations.js';
import { latestReading, mountHistory } from './learning-history.js';
import { paperRoute, usesBlogReader } from './paper-route.js';
import { readLocal } from './reader-api.js';
import { renderInitialPortrait } from './portrait-page.js';
import { renderJournalForm } from './journal-form.js';
import { mountGlassDock } from './glass-dock.js';

const blogPapers = usesBlogReader() ? new Map((await import('../shared/blog-papers.js')).default) : null;

const root=document.querySelector('#app');
const host=document.createElement('div');
host.id='grove-host';root.after(host);
let language='zh';
try { language=localStorage.getItem('lunjing-interface-language')==='en'?'en':'zh'; } catch {}
const L=(zh,en)=>language==='en'?en:zh;
const route=()=>({name:(location.hash.replace(/^#\/?/,'')||'home').split('/')[0]});
const segments=()=>location.hash.replace(/^#\/?/,'').split('/').filter(Boolean);
function homeAction() {
  const href = latestReading(blogPapers);
  if (href) return { path: 'resume-reading', label: L('继续阅读', 'Continue reading'), href };

  const journal = readLocal('lunjing-intake-v1', {});
  if (journal.submitted) return { path: 'recommendations', label: L('查看推荐', 'See recommendations') };
  return { path: 'journal', label: journal.started ? L('继续手账', 'Continue journal') : L('开始手账', 'Start journal') };
}
const context=()=>({s:{language,homeAction:homeAction()},L,route:route()});
function sendGroveState(frame) {
  frame?.contentWindow?.postMessage({ type: 'grove-state', state: groveState(context()) }, location.origin);
}
let reveal=null;
function setLanguage(value){
  language=value==='en'?'en':'zh';
  try{localStorage.setItem('lunjing-interface-language',language)}catch{}
  render();
}
// The embedded book and grove use the shell's language and journal state.
window.journalShell={intake,save:persistIntake,recordCheck,submitPortrait,addReadingNote,removeReadingNote,updateReadingNote,setLanguage,get language(){return language}};
const navItems = [
  ['home', '路径', 'Path', '<path d="M8 14V9m0 0c0-2.4 1.7-4.3 4-4.3.2 2.6-1.6 4.6-4 4.3Zm0 1.5C7.9 8.4 6.4 6.8 4.4 6.8 4.3 8.9 5.9 10.6 8 10.5Z"/>'],
  ['profile', '画像', 'Profile', '<path d="M4 2.4h5.3L12 5.1v8.5H4zm5.2 0V5h2.7M6 8.4h4m-4 2.4h2.8"/>'],
  ['recommendations/search', '检索', 'Search', '<circle cx="7" cy="7" r="4.4"/><path d="m10.2 10.2 3.4 3.4"/>'],
];
const navigation=()=>{
  const [page,section]=segments();
  const active=page==='recommendations'&&section==='search'?'recommendations/search':page;
  const links=navItems.map(([path,zh,en,icon])=>`
    <a href="#/${path}" data-spec ${active===path?'aria-current="page"':''}>
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">${icon}</svg>
      <span>${L(zh,en)}</span>
    </a>`).join('');
  return `<header class="site-header"><nav class="site-dock" data-spec aria-label="${L('主导航','Primary navigation')}">${links}</nav>
    <button class="profile-language" data-lang="${L('en','zh')}" lang="${L('en','zh-CN')}">${L('English','中文')}</button></header>`;
};
function shelfContent(categoryId){
  const category=groveCategories.find(c=>c.id===categoryId);
  const list=papers.filter(p=>p.categoryId===categoryId);
  const title=category?category.title[language]:L('论文书架','Paper shelf');
  const available=groveCategories.filter(c=>papers.some(p=>p.categoryId===c.id));
  const listHtml=list.length
    ? list.map((p,i)=>{
      const link=paperRoute(p.id,{categoryId:p.categoryId,source:'shelf'});
      const target=link.startsWith('http')?' target="_top"':'';
      const label=p.materialKind==='open-text'?L('开放获取 · 站内正文','Open-access text'):
        L('站内正文 · arXiv','Full text · arXiv');
      return '<li class="paper-card"><a class="paper-link" href="'+escape(link)+'"'+target+'><span class="paper-no">'+String(i+1).padStart(2,'0')+'</span><div class="paper-meta"><h2>'+escape(p.title)+'</h2><p class="paper-zh">'+escape(p.zhTitle)+'</p><p class="paper-zh">'+label+'</p></div><span class="paper-diff" aria-label="'+L('难度','Difficulty')+' '+p.difficulty+'">'+'★'.repeat(p.difficulty)+'</span></a></li>';
    }).join('')
    : '<li class="shelf-empty"><p>'+L('这个方向暂时没有站内材料。你可以试读下面的方向，或查看推荐。','This field has no material on this site yet. Try one of these fields or browse recommendations.')+'</p><ul class="shelf-alternatives">'+available.map(c=>'<li><a href="#/shelf/'+c.id+'">'+escape(c.title[language])+'</a></li>').join('')+'<li><a href="#/recommendations">'+L('查看推荐','See recommendations')+'</a></li></ul></li>';
  return '<section class="shelf" aria-labelledby="shelf-title"><header class="shelf-head"><small>'+L('论文书架','Paper shelf')+'</small><h1 id="shelf-title">'+escape(title)+'</h1>'+(list.length?'<p>'+L('选择一篇论文开始阅读。','Choose a paper to read.')+'</p>':'')+'</header><ol class="paper-list">'+listHtml+'</ol></section>';
}
function render(){
  if (route().name==='overview') history.replaceState(history.state, '', '#/home');
  const r=route(),isGrove=['home','garden'].includes(r.name);
  const seg=segments(),isShelf=r.name==='shelf';
  document.documentElement.lang=language==='en'?'en':'zh-CN';
  document.body.classList.toggle('is-grove',isGrove);
  const isJournal=r.name==='journal';
  if(!isJournal)reveal=null;
  const isProfile=r.name==='profile';
  const isInitialPortrait=isProfile&&seg[1]==='initial';
  const isRecommendations=r.name==='recommendations';
  const isSearch=isRecommendations&&seg[1]==='search';
  document.body.classList.toggle('is-profile',isProfile);
  document.body.classList.toggle('is-recommendations',isRecommendations);
  document.body.classList.toggle('is-category-blank',!isGrove&&!isJournal&&!isProfile&&!isShelf&&!isRecommendations);
  document.body.classList.toggle('is-journal',isJournal);
  document.body.classList.toggle('is-shelf',isShelf);
  document.title=L('论径','Lun Jing')+' · '+(isInitialPortrait?L('我的初始画像','My starting portrait'):isProfile?L('画像','Profile'):isSearch?L('检索论文','Search papers'):isRecommendations?L('论文推荐','Paper recommendations'):r.name==='shelf'?L('论文书架','Shelf'):L('循径而读，渐入佳境。','Follow the path. Read your way in.'));
  if(window.parent!==window&&window.name==='blog-home-grove'&&isRecommendations&&!isSearch){
    history.replaceState(history.state, '', '#/home');
    render();
    window.parent.postMessage({type:'show-recommendations'},location.origin);
    return;
  }
  if(window.parent!==window&&window.name==='blog-home-grove')
    window.parent.postMessage({type:'scene-route',name:isSearch?'paper-search':r.name},location.origin);
  root.hidden=isGrove;host.hidden=!isGrove&&!(isJournal&&reveal);
  const newGrove=isGrove&&!host.querySelector('iframe');
  if(newGrove)host.innerHTML=`<main id="grove-main" tabindex="-1">${grove(context())}</main>`;
  const frame=host.querySelector('iframe');
  frame?.contentWindow?.postMessage({type:'grove-visibility',visible:isGrove},location.origin);
  if(isGrove){
    if(!newGrove)sendGroveState(frame);
    host.querySelector('.grove-shell').dataset.view=r.name;
    host.querySelector('.grove-brand > span').textContent=L('论径','Lun Jing');
    host.querySelectorAll('[data-lang]').forEach(button=>{
      button.classList.toggle('active',button.dataset.lang===language);
      button.setAttribute('aria-pressed',String(button.dataset.lang===language));
    });
    frame.title=L('论径学习花园：藤蔓场景与方向分支','Lun Jing learning grove and reading branches');
  }else if(isJournal){
    root.innerHTML='<main id="main" class="portrait-view journal-view" tabindex="-1"><div id="journal-mount" class="journal-mount"></div></main>';
    renderJournalForm(L).then(({html,bind})=>{
      const mount=root.querySelector('#journal-mount');
      if(!mount)return;
      mount.innerHTML=html;
      bind(mount);
    });
  }else if(isInitialPortrait){
    if(!intake.portraitReady){
      root.innerHTML=navigation()+'<main id="main" class="portrait-view portrait-detail" tabindex="-1"><div class="portrait-detail-nav"><a href="#/profile">'+L('← 返回画像','← Back to profile')+'</a></div>'+
        '<article class="portrait-paper"><h1>'+L('我的初始画像','My starting portrait')+'</h1><p>'+
        L('完成手账后，可在这里查看初始画像。','Complete the journal to see your starting portrait here.')+
        '</p><a href="#/journal">'+L('打开手账','Open journal')+'</a></article></main>';
    }else{
      root.innerHTML=navigation()+'<main id="main" class="portrait-view portrait-detail" tabindex="-1"><div class="portrait-detail-nav"><a href="#/profile">'+L('← 返回画像','← Back to profile')+'</a></div><div id="portrait-mount" class="portrait-mount"></div></main>';
      renderInitialPortrait(intake,L).then(html=>{
        const mount=root.querySelector('#portrait-mount');
        if(mount)mount.innerHTML=html;
      });
    }
  }else if(isProfile){
    root.innerHTML=navigation()+'<main id="main" class="portrait-view portrait-dashboard" tabindex="-1"><header class="portrait-paper portrait-heading"><h1>'+
      L('我的学习画像','My learning portrait')+'</h1></header><section class="portrait-paper portrait-history" tabindex="0" aria-label="'+
      L('学习记录','Learning history')+'"></section></main>';
    mountHistory(root.querySelector('.portrait-history'), L);
  }else if(isRecommendations){
    root.innerHTML=navigation()+'<main id="main" class="portrait-view" tabindex="-1"><section id="recommendations" class="portrait-paper recommendation-paper" aria-label="'+(isSearch?L('检索论文','Search papers'):L('论文推荐','Paper recommendations'))+'"></section></main>';
    const mount = isSearch ? mountPaperSearch : mountRecommendations;
    mount(root.querySelector('#recommendations'),language);
  }else if(isShelf){
    root.innerHTML=navigation()+'<main id="main" class="shelf-view" tabindex="-1">'+shelfContent(seg[1])+'</main>';
  }else{
    root.innerHTML='<main id="main" class="category-blank" tabindex="-1"></main>';
  }
  if(isProfile&&!intake.submitted)restoreSubmittedPortrait();
  const dock=root.querySelector('.site-dock');
  if(dock)mountGlassDock(dock);
  if(!isJournal)root.style.clipPath='';
  document.querySelector('.skip-link').href=isGrove?'#grove-main':'#main';
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-lang]');
  if(button)setLanguage(button.dataset.lang);
  if(event.target.closest('.skip-link')){event.preventDefault();document.querySelector(event.target.closest('a').getAttribute('href'))?.focus();}
});
window.addEventListener('hashchange',render);
window.addEventListener('portrait-submitted',render);
function refreshGrove() {
  if (!host.hidden) sendGroveState(host.querySelector('iframe'));
}
window.addEventListener('pageshow',refreshGrove);
window.addEventListener('storage',event=>{
  const readerOpened = event.key?.startsWith('lunjing.activity.') &&
    readLocal(event.key, null)?.kind === 'reader-open';
  if (event.key === null || ['lunjing-intake-v1', 'lunjing-journal-v1'].includes(event.key) ||
    readerOpened) refreshGrove();
});
window.addEventListener('message',event=>{
  if(event.origin!==location.origin)return;
  const journal=root.querySelector('.journal-frame');
  if(journal && event.source===journal.contentWindow && ['journal-ready','journal-error'].includes(event.data?.type)){
    const origin=reveal;
    reveal=null;root.style.clipPath='';
    if(origin&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const at=' at '+origin.x+'px '+origin.y+'px)';
      const animation=root.animate([{clipPath:'circle(0px'+at},{clipPath:'circle('+Math.ceil(Math.hypot(innerWidth,innerHeight))+'px'+at}],{duration:760,easing:'cubic-bezier(.3,.05,.2,1)'});
      animation.onfinish=()=>{if(route().name==='journal')host.hidden=true};
    }else host.hidden=true;
    journal.focus();
    return;
  }
  const frame=host.querySelector('iframe');
  if(event.origin!==location.origin||event.source!==frame?.contentWindow)return;
  if(event.data?.type==='grove-mounted')sendGroveState(frame);
  if(event.data?.type==='grove-go'){
    if (event.data.path === 'resume-reading') {
      const action = homeAction();
      if (action.href && !action.href.startsWith('#')) window.top.location.assign(action.href);
      else location.hash = action.href || '#/' + action.path;
      return;
    }
    if (event.data.path?.startsWith('recommend/')) {
      const category = event.data.path.slice('recommend/'.length);
      if (window.parent !== window && window.name === 'blog-home-grove') {
        window.parent.postMessage({ type: 'category-papers', category }, location.origin);
      } else {
        location.hash = '#/shelf/' + category;
      }
      return;
    }
    const allowed=['home','garden','profile','journal','recommendations','recommendations/search',...groveCategories.map(c=>'shelf/'+c.id)];
    if(allowed.includes(event.data.path)){
      if(event.data.path==='journal'){
        const rect=frame.contentDocument.querySelector('.liquid-button--explore').getBoundingClientRect();
        const outer=frame.getBoundingClientRect();
        reveal={x:outer.x+rect.x+rect.width/2,y:outer.y+rect.y+rect.height/2};
      }
      location.hash='#/'+event.data.path;
    }
  }
});
render();

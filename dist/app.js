'use strict';
const {name: siteName, stories, sections, poll, quiz, placeholder} = window.post;
const ids = Object.keys(stories).sort();
const params = new URLSearchParams(location.search);
const articlePage = document.body.dataset.page === 'article';
const articleId = params.get('id');
const story = articlePage && ids.includes(articleId) ? stories[articleId] : null;
const chosen = params.get('section');
const section = Object.keys(sections).includes(chosen) ? chosen : '';
const active = articlePage ? (story?.section === 'top' ? '' : story?.section) : section;
const main = document.getElementById('main');

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);
}
function label(st) { return st.section === 'top' ? 'Top story' : sections[st.section] || 'News'; }
function draftLabel(id) {
  const st=stories[id];
  if(st.title===placeholder.leadTitle)return 'Top story';
  return st.title===placeholder.title ? 'Story '+id : '';
}
function storyNumber(id) {
  const name=draftLabel(id);
  return name && id!=='00' ? '<span class="story-number">'+esc(name)+'</span>' : '';
}
function home(sectionId) { return './index.html' + (sectionId ? '?section=' + encodeURIComponent(sectionId) : ''); }
function urlFor(id) { return './article.html?id=' + encodeURIComponent(id); }
function storyList(filter) { return ids.filter(id => id !== '00' && (!filter || stories[id].section === filter)); }

function masthead() {
  const logo = '<a href="./index.html" class="logo"><img src="./images/mark.svg" width="56" height="56" alt="">' + esc(siteName) + '<span></span></a>';
  const links = [['','Home'],...Object.entries(sections)].map(([k,v]) =>
    '<a href="'+home(k)+'"'+(active===k?' aria-current="'+(articlePage?'location':'page')+'"':'')+'>'+esc(v)+'</a>').join('');
  const header=document.querySelector('header');
  header.innerHTML = logo +
    '<button type="button" class="menu" aria-label="Menu" aria-controls="sections" aria-expanded="false"><span>Menu</span><i></i></button>' +
    '<nav aria-label="Sections" id="sections">'+links+'</nav>';
  const toggle = header.querySelector('button');
  function menu(show) {
    toggle.setAttribute('aria-expanded',String(show));
    header.classList.toggle('expanded',show);
  }
  toggle.addEventListener('click',()=>menu(toggle.getAttribute('aria-expanded')!=='true'));
  header.addEventListener('keydown',e=>{
    if(e.key==='Escape' && toggle.getAttribute('aria-expanded')==='true'){
      menu(false);
      toggle.focus();
    }
  });
  window.matchMedia('(max-width: 62rem)').addEventListener('change',()=>menu(false));
  const notice = draftLabel('00') ? ' · The top story and its video are placeholders.' : '';
  document.querySelector('footer').innerHTML = logo +
    '<span>Student edition'+notice+'</span><a href="#top">Back to top</a>';
}
function photo(src,alt,lazy=false) {
  return '<img '+(lazy?'loading="lazy" ':'')+'src="'+esc(src||'./images/00.svg')+'" alt="'+esc(alt)+'">';
}
function card(id,index) {
  const st=stories[id];
  const heading=section?'h2':'h3';
  const draft=draftLabel(id);
  const description=draft?' aria-label="'+esc(label(st)+' · '+draft)+'"':'';
  const date=draft ? storyNumber(id) : '<span class="story-number">'+esc(st.date)+'</span>';
  return `<article class="card${draft?' draft':''}"><a href="${urlFor(id)}"${description}>
    <div class="picture" title="${esc(st.credit)}">${photo(st.cover,'',index>=4)}</div>
    <div class="card-copy"><div class="card-meta"><span class="kicker">${esc(label(st))}</span>${date}</div>
      <${heading}>${esc(st.title)}</${heading}>
      ${st.license?'<div class="publisher">'+esc(st.source)+'</div>':'<p>'+esc(st.summary)+'</p>'}
    </div></a></article>`;
}
const approvedEmbed = /^https:\/\/(www\.youtube-nocookie\.com\/embed\/[a-zA-Z0-9_-]+|player\.vimeo\.com\/video\/\d+)$/;
function isVideo(item) {
  return Boolean(item.src) && (item.type==='video' || (item.type==='embed' && approvedEmbed.test(item.src)));
}
function lead() {
  const st=stories['00'];
  const draft=draftLabel('00');
  const report=st.blocks.find(isVideo);
  return `<article class="lead${draft?' draft':''}">
    <div class="feature">
      <a class="picture" aria-label="Open top story" href="${urlFor('00')}">${photo(st.cover,st.alt)}</a>
      ${report?'<a class="watch" href="'+urlFor('00')+'#video"><span aria-hidden="true"></span>Watch video'+(report.duration?'<small>'+esc(report.duration)+'</small>':'')+'</a>':''}
    </div>
    <div class="lead-copy">
      <div class="kicker">Top story</div>
      <h1><a href="${urlFor('00')}"${draft?' aria-label="Top story"':''}>${esc(st.title)}</a></h1>
      <p>${esc(st.summary)}</p>
      <a class="read" href="${urlFor('00')}">Read the story</a>
    </div></article>`;
}

function choices(title,options,group) {
  return `<fieldset><legend>${esc(title)}</legend><div class="choices">${options.map((item,i)=>
    `<label><input type="radio" name="${group}" value="${i}" required><span>${esc(item)}</span></label>`
  ).join('')}</div><p class="validation" role="alert" hidden>Please select an answer.</p></fieldset>`;
}
// Use the native required check, with inline feedback in the site's language.
main.addEventListener('invalid',event=>{
  const field=event.target;
  if(field.type!=='radio')return;
  event.preventDefault();
  field.closest('fieldset').querySelector('.validation').hidden=false;
  if(field===field.form.querySelector('input:invalid'))field.focus();
},true);
main.addEventListener('change',event=>{
  if(event.target.type==='radio')event.target.closest('fieldset').querySelector('.validation').hidden=true;
});
function validChoice(options,value) {
  return /^\d+$/.test(value) && Object.hasOwn(options,value);
}
function formBox(title,id) {
  return `<section class="engage" id="${id}" aria-label="${esc(title)}" tabindex="-1"><h2>${esc(title)}</h2>
    <div id="interaction" tabindex="-1"></div></section>`;
}
function renderPoll() {
  const box=document.getElementById('interaction');
  box.innerHTML=`<form>${choices(poll.question,poll.choices,'vote')}
    <button type="submit">Vote</button></form>`;
  box.querySelector('form').addEventListener('submit',e=>{
    e.preventDefault();
    const index = new FormData(e.currentTarget).get('vote');
    if(!validChoice(poll.choices,index))return;
    box.innerHTML=`<div role="status"><strong>Thank you for voting!</strong>
      <p>Your choice: ${esc(poll.choices[index])}</p></div>
      <button type="button">Change answer</button>`;
    box.focus({preventScroll:true});
    box.querySelector('button').addEventListener('click',()=>{
      renderPoll();box.querySelector('input').focus();
    });
  });
}
function grade(answers) {
  return quiz.map((q,i)=>String(q.correct)===answers[i]);
}
function renderQuiz() {
  const box=document.getElementById('interaction');
  box.innerHTML='<form>'+quiz.map((q,i)=> choices((i+1)+'. '+q.q,q.choices,'q'+i)).join('')+
    '<button type="submit">Check answers</button></form>';
  box.querySelector('form').addEventListener('submit',e=>{
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const answers=quiz.map((_,i)=>data.get('q'+i));
    if(!answers.every((value,i)=>validChoice(quiz[i].choices,value)))return;
    const results=grade(answers);
    box.innerHTML=`<div role="status"><strong>You scored ${results.filter(Boolean).length} out of ${quiz.length}</strong></div>`+
      quiz.map((q,i)=>`<div class="result">
        <b>${i+1}. ${esc(q.q)}</b>
        <p class="${results[i]?'correct':'incorrect'}">${results[i]?'Correct':'Incorrect'} · ${esc(q.choices[answers[i]])}</p>
        ${results[i]?'':'<p>Correct answer: <b>'+esc(q.choices[q.correct])+'</b></p>'}
        <p>${esc(q.why)}</p></div>`).join('')+
      '<button type="button">Try again</button>';
    box.focus({preventScroll:true});
    document.getElementById('quiz').scrollIntoView({block:'start'});
    box.querySelector('button').addEventListener('click',()=>{
      renderQuiz();
      box.querySelector('input').focus({preventScroll:true});
      document.getElementById('quiz').scrollIntoView({block:'start'});
    });
  });
}
function frontPage() {
  const heading=section ? sections[section] : 'Latest stories';
  const pageTitle=section?'h1':'h2';
  document.title=section?heading+' | '+siteName:siteName;
  const list=storyList(section);
  main.innerHTML=(section?'':lead())+
    `<section class="listing" aria-label="${esc(heading)}">
       <div class="bar"><${pageTitle}>${esc(heading)}</${pageTitle}>
       ${section?'<a class="read" href="./index.html">All stories</a>':'<a class="read poll-link" href="#poll"><span aria-hidden="true"></span>Reader poll</a>'}</div>
       <div class="grid">${list.map(card).join('')}</div></section>`+
    (section?'':formBox('Reader poll','poll'));
  if(!section)renderPoll();
}
function caption(item) {
  const rights=item.photoRights;
  const link=rights?citation(rights.name,rights.url):'';
  const credit=esc(item.credit);
  const inCredit=rights && credit.includes(esc(rights.name));
  return [
    esc(item.caption),
    inCredit ? credit.replace(esc(rights.name),()=>link) : credit,
    item.photoSource && citation('Original photo',item.photoSource),
    !inCredit && link
  ].filter(Boolean).join(' · ');
}
function media(item) {
  if(!item.src)return '';
  let embed='';
  if(item.type==='image'){
    embed=photo(item.src,item.alt,true);
  } else if(item.type==='video'){
    const src=esc(item.src);
    const poster=item.poster?' poster="'+esc(item.poster)+'"':'';
    embed=`<video controls playsinline preload="metadata"${poster} aria-label="${esc(item.label||item.caption||'Video')}" src="${src}">Video playback is unavailable.</video>
      <div class="video-error" role="alert" hidden>Video playback is unavailable. <button type="button">Retry video</button></div>`;
  } else if(item.type==='embed' && approvedEmbed.test(item.src)){
    embed=`<iframe title="${esc(item.caption||'Video')}" src="${esc(item.src)}" loading="lazy" allowfullscreen></iframe>`;
  } else return '';
  const note=caption(item);
  return `<figure>${embed}${note?'<figcaption>'+note+'</figcaption>':''}</figure>`;
}
// Imported text consists of plain strings and the publisher's original inline links.
function inline(text) {
  if(!Array.isArray(text))return esc(text);
  return text.map(x=>typeof x==='string'?esc(x):citation(x.text,x.url)).join('');
}
function block(b) {
  if(b.type==='heading')return '<h2>'+inline(b.text)+'</h2>';
  if(b.type==='p')return '<p>'+inline(b.text)+'</p>';
  if(b.type==='related')return '<p class="related">'+inline(b.text)+'</p>';
  if(b.type==='quote')return '<blockquote>'+inline(b.text)+'</blockquote>';
  if(b.type==='list')return '<ul>'+b.items.map(it=>'<li>'+inline(it)+'</li>').join('')+'</ul>';
  return media(b);
}
function citation(name,url) {
  return /^https?:\/\//i.test(url||'')?'<a class="read" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(name||'Read original article')+'</a>':esc(name);
}
function detail() {
  if(!story) {
    document.title='Story unavailable | '+siteName;
    main.innerHTML='<article class="story"><h1>Story unavailable</h1><a class="read" href="./index.html">Back to home</a></article>';
    return;
  }
  const st=story, top=articleId==='00';
  const videoIndex=st.blocks.findIndex(isVideo);
  const firstImage=top && videoIndex!==-1 ? '':media({...st,type:'image',src:st.cover});
  const body=st.blocks.map((item,index)=>index===videoIndex?
    '<div id="video" tabindex="-1">'+media(item)+'</div>':block(item)).join('');
  const sourceLink=citation(st.source,st.url);
  const byline=(st.author?'<b>By '+esc(st.author)+'</b> ':'')+(st.date?'<span>'+esc(st.date)+'</span>':'');
  const deck=st.subtitle||st.summary;
  const attribution=st.license
    ? 'Originally published by '+sourceLink+' · '+citation(st.license.name,st.license.url)
      +(st.credits?'<small>'+esc(st.credits)+'</small>':'')
    : 'Source · '+sourceLink;
  const draft=draftLabel(articleId);
  document.title=(draft?draft+' · ':'')+st.title+' | '+siteName;
  main.innerHTML=`<article class="story${draft?' draft':''}">
    <div class="breadcrumb"><a href="./index.html">Home</a><span>/</span><a href="${home(top?'':st.section)}">${esc(label(st))}</a>${storyNumber(articleId)}</div>
    <h1${draft?' aria-label="'+esc(top?draft:label(st)+' · '+draft)+'"':''}>${esc(st.title)}</h1>
    ${deck?'<p class="deck">'+esc(deck)+'</p>':''}
    <div class="byline">${byline}
      ${st.license?'<span>'+esc(st.format||st.source)+'</span><a class="read" href="#sources">Source &amp; licence</a>':''}
      ${top?'<a class="read" href="#quiz">Take the quiz</a>':''}</div>
    <div class="prose">${firstImage}${body}</div>
    ${sourceLink?'<div class="source"><span id="sources">'+attribution+'</span></div>':''}
    ${top?formBox('News quiz','quiz'):''}
    <div class="return"><a class="read" href="./index.html">Back to home</a>
      ${top?'':'<a class="read" href="'+home(st.section)+'">More in '+esc(label(st))+'</a>'}</div>
    </article>`;
  if(top)renderQuiz();
}
document.addEventListener('error',e=>{
  const target=e.target;
  if(target.tagName==='IMG' && !target.dataset.fallback) {
    target.dataset.fallback='1';target.src='./images/00.svg';target.alt='Image placeholder';
  }
  if(target.tagName==='VIDEO') {
    const notice=target.nextElementSibling;
    notice.hidden=false;
    notice.querySelector('button').onclick=()=>{
      notice.hidden=true;
      target.load();
      target.focus();
    };
  }
},true);
masthead();
if(articlePage)detail();else frontPage();

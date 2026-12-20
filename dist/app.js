'use strict';
const {name: siteName, stories, sections, headlines = {}, team, poll, storyPoll, placeholder} = window.post;
const ids = Object.keys(stories).sort();
const params = new URLSearchParams(location.search);
const articlePage = document.body.dataset.page === 'article';
const aboutPage = document.body.dataset.page === 'about';
const articleId = params.get('id');
const story = articlePage && ids.includes(articleId) ? stories[articleId] : null;
const chosen = params.get('section');
const section = Object.keys(sections).includes(chosen) ? chosen : '';
const active = aboutPage ? null : articlePage ? (story?.section === 'top' ? '' : story?.section) : section;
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
}
function siteFooter() {
  // The directory is a preview. Only About Us has a destination.
  const groups=[
    ['Subscriptions','Digital Access','Newsstand'],
    ['Advertising','Our Rate Card','Classified'],
    ['Company Info','About Us','Job Opportunities','Investor Relations'],
    ['Help','Contact Us','FAQs'],
    ['Policies','Privacy Statement','Terms & Conditions']
  ];
  const directory=groups.map(([title,...items])=>
    `<section><h2>${esc(title)}</h2><ul>${items.map(item=>
      '<li>'+(item==='About Us'
        ? '<a href="./about.html"'+(aboutPage?' aria-current="page"':'')+'>About Us</a>'
        : esc(item))+'</li>').join('')}</ul></section>`
  ).join('');
  document.querySelector('footer').innerHTML=`
    <div class="footer-inner page">
      <div class="footer-directory">${directory}</div>
      <div class="footer-media" aria-hidden="true">
        <img src="./images/footer-social.svg" width="202" height="32" alt="">
        <img src="./images/footer-stores.svg" width="376" height="38" alt="">
      </div>
      <div class="footer-newsletter" aria-hidden="true">
        <strong>Subscribe to our free newsletter</strong>
        <div><span>Enter your email address</span><b>Subscribe</b></div>
      </div>
    </div>
    <div class="footer-base">Copyright © 2026 ${esc(siteName)}<span>Student edition</span></div>`;
}
function aboutUs() {
  document.title='About Us | '+siteName;
  const members=team.map(({photo:src,name,work},i)=>`
    <li class="team-member">
      ${photo(src||'./images/team-placeholder.svg',src?name:'Team member '+(i+1)+' photo placeholder')}
      <h3>${esc(name||placeholder.author)}</h3>
      <p>${esc(work||'Xxxxx xxxxxxx')}</p>
    </li>`).join('');
  main.innerHTML=`<h1>About Us</h1>
    <section aria-labelledby="team-title">
      <h2 id="team-title" class="kicker">Our team</h2>
      <ul class="team-grid">${members}</ul>
    </section>`;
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

function choices({question,choices},selected) {
  return `<fieldset><legend>${esc(question)}</legend><div class="choices">${choices.map((item,i)=>
    `<label><input type="radio" name="vote" value="${i}"${String(i)===selected?' checked':''} required><span>${esc(item)}</span></label>`
  ).join('')}</div><p class="validation" role="alert" hidden>Choose an option to vote.</p></fieldset>`;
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
function pollLink() {
  return '<a class="read poll-link" href="#poll"><span aria-hidden="true"></span>Reader poll</a>';
}
function pollBox() {
  return `<section class="engage" id="poll" aria-labelledby="poll-title" tabindex="-1">
    <h2 id="poll-title">Reader poll</h2>
    <div id="interaction" tabindex="-1"></div>
    <p class="poll-note">Your vote stays on this page and resets when you refresh.</p></section>`;
}
function renderPoll(config,selected) {
  const box=document.getElementById('interaction');
  box.innerHTML=`<form>${choices(config,selected)}
    <button type="submit">Vote</button></form>`;
  box.querySelector('form').addEventListener('submit',e=>{
    e.preventDefault();
    const index=new FormData(e.currentTarget).get('vote');
    if(!validChoice(config.choices,index))return;
    box.innerHTML=`<div role="status"><strong>Thank you for voting!</strong>
      <p>${esc(config.question)}</p><b>${esc(config.choices[index])}</b></div>
      <button type="button">Change vote</button>`;
    box.focus();
    box.querySelector('button').addEventListener('click',()=>{
      renderPoll(config,index);
      box.querySelector('input:checked').focus();
    });
  });
}
function headlineList(items) {
  return `<ul class="headlines">${items.map(({title,source,date,url,tag})=>`
    <li><a class="headline" href="${esc(url)}" target="_blank" rel="noopener noreferrer">
      <span class="headline-meta">
        <span>${esc(source)}</span> <span>${esc(date)}</span>
        ${tag?'<b>'+esc(tag)+'</b>':''}
      </span>
      <strong>${esc(title)}</strong>
      <span class="external" aria-hidden="true">↗</span>
    </a></li>`).join('')}</ul>`;
}
function press(hasStories) {
  const keys=Object.keys(headlines);
  if(section ? !headlines[section]?.length : !keys.length)return '';
  const content=section ? headlineList(headlines[section]) :
    `<div class="press-groups">${keys.map(key=>`
      <section>
        <h3><a href="${home(key)}">${esc(sections[key])} <span aria-hidden="true">→</span></a></h3>
        ${headlineList(headlines[key])}
      </section>`).join('')}</div>`;
  return `<section class="press" id="press" aria-label="From other publications">
    <div class="bar">
      ${hasStories?'<h2>From other publications</h2>':''}
      <p>Links open the original articles in a new tab.</p>
    </div>
    ${content}
  </section>`;
}
function frontPage() {
  const heading=section ? sections[section] : 'Latest stories';
  const pageTitle=section?'h1':'h2';
  document.title=section?heading+' | '+siteName:siteName;
  const list=storyList(section);
  main.innerHTML=(section?'':lead())+
    `<section class="listing" aria-label="${esc(heading)}">
       <div class="bar"><${pageTitle}>${esc(heading)}</${pageTitle}>
       ${section?'<a class="read" href="./index.html">All stories</a>':pollLink()}</div>
       ${list.length?'<div class="grid">'+list.map(card).join('')+'</div>':''}
       ${press(list.length>0)}
     </section>`+
    (section?'':pollBox());
  if(!section)renderPoll(poll);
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
      ${top?pollLink():''}</div>
    <div class="prose">${firstImage}${body}</div>
    ${sourceLink?'<div class="source"><span id="sources">'+attribution+'</span></div>':''}
    ${top?pollBox():''}
    <div class="return"><a class="read" href="./index.html">Back to home</a>
      ${top?'':'<a class="read" href="'+home(st.section)+'">More in '+esc(label(st))+'</a>'}</div>
    </article>`;
  if(top)renderPoll(storyPoll);
}
document.addEventListener('error',e=>{
  const target=e.target;
  if(target.tagName==='IMG' && !target.dataset.fallback) {
    target.dataset.fallback='1';
    target.src=target.closest?.('.team-member')?'./images/team-placeholder.svg':'./images/00.svg';
    target.alt='Image placeholder';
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
siteFooter();
if(aboutPage)aboutUs();
else if(articlePage)detail();
else frontPage();

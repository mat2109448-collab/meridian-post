'use strict';
const vm = require('node:vm');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const path = require('node:path');
const assert = require('node:assert/strict');
process.chdir(__dirname);
const inRepo = fs.existsSync('dist/index.html');
if (inRepo) process.chdir('dist');

// Pages packages dist after this check. Keep the transport parts out of the website.
function prepareReport() {
  const dest = 'videos/journey-of-wonders.mp4';
  const expected = '75b7ec9f6353014610b64f7da85bafa4f78dcf1b840620d88d2b7a9c9c314b21';
  const digest = bytes => createHash('sha256').update(bytes).digest('hex');
  if (inRepo) {
    const parts = Array.from({length:7}, (_,i) =>
      fs.readFileSync(path.join(__dirname, 'field-report', 'part-0' + (i+1) + '.bin')));
    const video = Buffer.concat(parts);
    assert.equal(digest(video), expected, 'The field report parts do not match the approved MP4');
    if (!fs.existsSync(dest)) {
      fs.mkdirSync('videos', {recursive:true});
      fs.writeFileSync(dest, video, {flag:'wx'});
    }
  }
  assert.equal(digest(fs.readFileSync(dest)), expected, 'Check the local report before replacing it');
}

// Run the same deferred scripts as the static pages. Layout and playback need a browser.
class Widget {
  constructor() {
    this.attrs = {};
    this.classList = {toggle: (name, value) => this[name] = value};
    this.dataset = {};
    this.nodes = {};
  }
  getAttribute(k) { return this.attrs[k]; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(k, f) { this[k] = f; }
  querySelector(k) { return this.nodes[k] ??= new Widget(); }
  getElementById(k) { return this.querySelector('#' + k); }
  focus() {}
  scrollIntoView() {}
}

function page(name, query = '') {
  const doc = new Widget();
  const index = fs.readFileSync(name + '.html', 'utf8');
  assert.match(index, /<html\b[^>]*\blang=["']en(?:-[a-z]+)?["']/i);
  doc.body = new Widget();
  doc.body.dataset.page = index.match(/data-page="(\w+)"/)[1];
  assert.equal(doc.body.dataset.page, name);
  const breakpoint = new Widget();
  const ctx = vm.createContext({
    matchMedia: () => breakpoint,
    document: doc, URLSearchParams, location: {search: query},
    FormData: class { constructor(form) { return {get: k => form[k] ?? null}; } }
  });
  ctx.window = ctx;
  for (const [, file] of index.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, {filename: file});
  }
  const html = doc.getElementById('main').innerHTML;
  const header = doc.querySelector('header');
  const rendered = [index, header.innerHTML, html, doc.querySelector('footer').innerHTML].join('\n');
  assert.doesNotMatch(rendered, /\bundefined\b/);
  assert.match(rendered, /id="top"/);
  checkLink(doc.querySelector('footer').innerHTML, 'Back to top', '#top');
  for (const [, ref] of rendered.matchAll(/\b(?:href|src|poster)="([^"]*)"/g)) {
    if (ref.startsWith('#') || /^https?:\/\//i.test(ref)) continue;
    const path = ref.split(/[?#]/)[0];
    assert(fs.existsSync(path) && fs.statSync(path).isFile(), 'Missing file: ' + ref);
  }
  const box = doc.getElementById('interaction');
  const submit = values => box.querySelector('form').submit({preventDefault() {}, currentTarget: values});
  return {doc, ctx, html, header, box, submit, breakpoint};
}

function links(html) {
  return Array.from(html.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi),
    ([, href, content]) => ({href: href.replace(/^\.\//, ''), text: content.replace(/<[^>]+>/g, '').trim()}));
}
function checkLink(html, label, href) {
  assert(links(html).some(a => a.href === href && a.text.includes(label)), label + ' → ' + href);
}
function checkListing(html, ids) {
  const stories = links(html).filter(a => a.href.startsWith('article.html?'));
  assert.deepEqual([...new Set(stories.map(a => a.href.split('#')[0]))].sort(), ids.map(id => 'article.html?id=' + id).sort());
  const cards = html.match(/<article\b[\s\S]*?<\/article>/g) || [];
  assert.equal(cards.length, ids.length);
  for (const [index,id] of ids.entries()) {
    const story = data.stories[id];
    const card = cards[index];
    checkLink(card, esc(story.title), 'article.html?id=' + id);
    assert(card.includes('src="' + esc(story.cover) + '"'), 'Cover for ' + id);
    assert(card.includes(esc(story.license ? story.source : story.summary)), 'Story information for ' + id);
    if (id !== '00' && story.title === data.placeholder.title) {
      checkLink(card, 'Story ' + id, 'article.html?id=' + id);
      assert(card.includes(esc(data.sections[story.section])), 'Section for ' + id);
    }
  }
}
const front = page('index');
const {post: data, esc, media} = front.ctx;
const groups = {my: ['01','05','09'], life: ['02','06','10'], biz: ['03','07','11'], arts: ['04','08','12']};
const allIds = ['00', ...Object.values(groups).flat()].sort();
assert.deepEqual(Object.keys(data.sections).sort(), Object.keys(groups).sort());
assert.deepEqual(Object.keys(data.stories).sort(), allIds);
assert.equal(data.stories['00'].section, 'top');
const report = data.stories['00'].blocks.find(item=>item.type==='video');
if (report?.src==='videos/journey-of-wonders.mp4') prepareReport();
assert.doesNotMatch(front.html, /Xxxxx|XX Xxx XXXX/);
assert.doesNotMatch(JSON.stringify(data.quiz), /placeholder/i);
checkListing(front.html, allIds);
checkLink(front.header.innerHTML, 'Home', 'index.html');
checkLink(front.html, 'Reader poll', '#poll');
checkLink(front.html, 'Watch video', 'article.html?id=00#video');
assert.match(front.html, /id="poll"/);
for (const [section, ids] of Object.entries(groups)) {
  for (const id of ids) assert.equal(data.stories[id].section, section, id);
  checkLink(front.header.innerHTML, data.sections[section], 'index.html?section=' + section);
  const listing = page('index', '?section=' + section);
  checkListing(listing.html, ids);
  assert.equal((listing.html.match(/<h2\b/g) || []).length, ids.length);
  checkLink(listing.html, 'All stories', 'index.html');
}

const pageTitles = new Set();
for (const [id, story] of Object.entries(data.stories)) {
  const {html, doc} = page('article', '?id=' + id);
  const top = id === '00';
  assert(doc.title.includes(story.title));
  assert(!pageTitles.has(doc.title), 'Indistinguishable tab title for ' + id);
  pageTitles.add(doc.title);
  if (!top && story.title === data.placeholder.title) {
    assert(doc.title.includes('Story ' + id));
    assert(html.includes('class="story-number">Story ' + id + '</span>'));
  }
  assert(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].includes(esc(story.title)), 'Title for ' + id);
  assert.equal(html.includes('News quiz'), top);
  assert.equal(/<video\b/.test(html), top);
  if (top) {
    assert.match(html, /<video\b[^>]*\bcontrols\b/);
    assert.doesNotMatch(html, /Xxxxx|XX Xxx XXXX|placeholder\.mp4/);
    assert(report?.poster && html.includes('poster="'+esc(report.poster)+'"'));
    assert(html.includes('src="'+esc(report.src)+'"'));
    assert(story.subtitle && html.includes(esc(story.subtitle)));
    for (const b of story.blocks.filter(item=>item.type==='p')) assert(html.includes(esc(b.text)));
    assert.match(html, /id="video"/);
    assert.match(html, /id="quiz"/);
    checkLink(html, 'Take the quiz', '#quiz');
  }
  checkLink(html, 'Back to home', 'index.html');
  if (!top) checkLink(html, 'More in ' + data.sections[story.section], 'index.html?section=' + story.section);
  const sourceArea = html.match(/<div class="source">([\s\S]*?)<\/div>/)?.[1] || '';
  assert(story.source.trim() && sourceArea.includes(esc(story.source)), 'Source for ' + id);
  if (story.url) checkLink(html, esc(story.source), esc(story.url));
  else assert(!links(html).some(a => a.text === esc(story.source)), 'Unlinked placeholder source for ' + id);
  const images = story.blocks.filter(block => block.type === 'image');
  assert(story.cover && story.alt.trim(), 'Cover configuration for ' + id);
  if (!top && story.title!==data.placeholder.title) {
    assert.match(story.url, /^https:\/\//);
    assert.doesNotMatch(html, /Xxxxx|XX Xxx XXXX|All stories and media are placeholders/);
    assert(story.author.trim() && html.includes(esc(story.author)), 'Byline for '+id);
    assert(html.includes(esc(story.date)) && html.includes('id="sources"'));
    if (story.license) {
      checkLink(html, 'Source &amp; licence', '#sources');
      assert.match(story.license.url, /^https:\/\//);
      checkLink(sourceArea, esc(story.license.name), esc(story.license.url));
      assert(!story.summary && story.blocks.some(b => b.type==='p'));
      if (story.subtitle) assert(html.includes(esc(story.subtitle)));
      if (story.credits) assert(sourceArea.includes(esc(story.credits)));
      for (const block of story.blocks) {
        if (block.type==='image') continue;
        assert(['p','quote','heading','related','list'].includes(block.type));
        for (const line of block.items || [block.text]) {
          for (const part of Array.isArray(line)?line:[line]) {
            if (typeof part==='string') assert(part && html.includes(esc(part)));
            else checkLink(html, esc(part.text), esc(part.url));
          }
        }
      }
    }
  } else {
    assert(images.length, 'Body image for ' + id);
  }
  if (!top) images.push({...story, src: story.cover});
  for (const image of images) {
    assert(image.src && image.alt.trim() && image.credit.trim(), 'Image metadata for ' + id);
    assert(html.includes('src="' + esc(image.src) + '"') && html.includes('alt="' + esc(image.alt) + '"'), image.src);
    if (story.license) {
      assert.match(image.src, /^images\/[\w-]+\.(?:jpg|png|webp)$/);
      const figure=(html.match(/<figure>[\s\S]*?<\/figure>/g)||[]).find(f=>f.includes('src="'+esc(image.src)+'"'));
      assert(figure && figure.replace(/<[^>]*>/g,'').includes(esc(image.credit)), 'Photo credit for '+id);
      checkLink(figure,'Original photo',esc(image.photoSource));
      checkLink(figure,esc(image.photoRights.name),esc(image.photoRights.url));
    }
  }
}
// Check a linked source only in this isolated page, leaving the placeholder files alone.
const source = page('article', '?id=01');
source.ctx.post.stories['01'].title = 'Test title';
source.ctx.post.stories['01'].url = 'https://example.org/news?a=1&b=2';
source.ctx.detail();
assert.equal(source.doc.title, 'Test title | ' + data.name);
assert(!source.doc.getElementById('main').innerHTML.includes('class="story-number"'));
checkLink(source.doc.getElementById('main').innerHTML, esc(data.stories['01'].source), 'https://example.org/news?a=1&amp;b=2');

for (const query of ['', '?id=', '?id=0', '?id=42', '?id=01x', '?id=constructor', '?id=__proto__']) {
  const missing = page('article', query);
  assert(missing.html.includes('Story unavailable'), query);
  checkLink(missing.html, 'Back to home', 'index.html');
}
checkListing(page('index', '?section=x').html, allIds);
const menu = front.header.querySelector('button');
menu.click();
assert(front.header.expanded);
assert.equal(menu.getAttribute('aria-expanded'), 'true');
front.header.keydown({key: 'Escape'});
assert(!front.header.expanded);
assert.equal(menu.getAttribute('aria-expanded'), 'false');
menu.click();
front.breakpoint.change();
assert.equal(menu.getAttribute('aria-expanded'), 'false');
const broken = {tagName: 'IMG', dataset: {}};
front.doc.error({target: broken});
assert.equal(broken.src, './images/00.svg');
assert.equal(media({type:'video', src:''}), '');
assert.match(media({type:'embed', src:'https://www.youtube-nocookie.com/embed/abc'}), /<iframe\b/);
assert.match(media({type:'embed', src:'https://player.vimeo.com/video/123'}), /<iframe\b/);
assert.equal(media({type:'embed', src:'http://example.net'}), '');

const pollForm = front.box.innerHTML;
assert(data.poll.choices.length >= 2 && pollForm.includes(esc(data.poll.question)));
for (const values of [{}, {vote: '99'}, {vote: 'constructor'}, {vote: 'length'}]) {
  front.submit(values);
  assert.equal(front.box.innerHTML, pollForm);
}
for (const [i, choice] of data.poll.choices.entries()) {
  assert(pollForm.includes(esc(choice)));
  front.submit({vote: String(i)});
  assert.match(front.box.innerHTML, /Thank you for voting!/);
  assert(front.box.innerHTML.includes(esc(choice)));
  front.box.querySelector('button').click();
  assert.equal(front.box.innerHTML, pollForm);
}

const quizPage = page('article', '?id=00');
const quizForm = quizPage.box.innerHTML;
assert.equal(data.quiz.length, 3);
assert.match(quizForm, /Check answers/);
let combinations = [{}];
for (const [i, question] of data.quiz.entries()) {
  assert(quizForm.includes(esc(question.q)) && question.choices.length >= 2);
  assert(Number.isInteger(question.correct) && question.choices[question.correct], 'Correct answer for q' + i);
  combinations = combinations.flatMap(previous =>
    question.choices.map((_, option) => ({...previous, ['q' + i]: String(option)})));
}
for (const values of [{}, {q0: '0'}, {...combinations[0], q0: '99'}]) {
  quizPage.submit(values);
  assert.equal(quizPage.box.innerHTML, quizForm);
}
for (const answers of combinations) {
  const score = data.quiz.filter((q, i) => answers['q' + i] === String(q.correct)).length;
  quizPage.submit(answers);
  const feedback = quizPage.box.innerHTML;
  assert(feedback.includes('You scored ' + score + ' out of ' + data.quiz.length), JSON.stringify(answers));
  for (const q of data.quiz) assert(feedback.includes(esc(q.choices[q.correct])) && feedback.includes(esc(q.why)));
  quizPage.box.querySelector('button').click();
  assert.equal(quizPage.box.innerHTML, quizForm);
}
console.log('PASS: 13 stories, four sections, links, sources, media, menu, invalid routes, poll and all ' +
  combinations.length + ' quiz combinations with retries.');

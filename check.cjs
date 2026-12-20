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
  for (const [, src] of index.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) {
    const file = src.split(/[?#]/)[0];
    vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, {filename: file});
  }
  const html = doc.getElementById('main').innerHTML;
  const header = doc.querySelector('header');
  const footer = doc.querySelector('footer').innerHTML;
  const rendered = [index, header.innerHTML, html, footer].join('\n');
  assert.doesNotMatch(rendered, /\bundefined\b/);
  assert.match(rendered, /id="top"/);
  checkFooter(footer);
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
  return Array.from(html.matchAll(/(<a\b[^>]*\bhref="([^"]+)"[^>]*>)([\s\S]*?)<\/a>/gi),
    ([, tag, href, content]) => ({tag, href: href.replace(/^\.\//, ''), text: content.replace(/<[^>]+>/g, '').trim()}));
}
function checkLink(html, label, href) {
  assert(links(html).some(a => a.href === href && a.text.includes(label)), label + ' → ' + href);
}
function checkFooter(footer) {
  assert.equal((footer.match(/<a\b/gi) || []).length, 1, 'Only About Us should be linked in the footer');
  checkLink(footer, 'About Us', 'about.html');
  assert.match(footer, /<li>Classified<\/li>/);
  assert.doesNotMatch(footer, /\bClassifieds\b/i);
  assert.doesNotMatch(footer, /<(?:button|form|input|select|textarea)\b|\bonclick\s*=|role="(?:button|link)"/i);
  for (const label of ['Subscriptions', 'Advertising', 'Company Info', 'Help', 'Policies', 'Subscribe', 'Meridian Post']) {
    assert(footer.includes(label), 'Missing footer text: ' + label);
  }
  assert.match(footer, /©|&copy;|copyright/i);
  assert.match(footer, /<img\b[^>]*src="(?:\.\/)?images\/footer-social\.svg(?:\?[^"]*)?"/);
  assert.match(footer, /<img\b[^>]*src="(?:\.\/)?images\/footer-stores\.svg(?:\?[^"]*)?"/);
}
function checkAbout() {
  const {html, header} = page('about');
  checkLink(header.innerHTML, 'Home', 'index.html');
  assert.match(html, /<h1\b[^>]*>\s*About Us\s*<\/h1>/i);
  const list = html.match(/<(?:ul|ol)\b[^>]*class="team-grid"[^>]*>([\s\S]*?)<\/(?:ul|ol)>/)?.[1];
  assert(list, 'Missing team list');
  const members = list.match(/<li\b[^>]*class="team-member"[^>]*>[\s\S]*?<\/li>/g) || [];
  assert.equal(members.length, 6, 'About Us should show six team members');
  for (const [i, member] of members.entries()) {
    const profile = data.team[i];
    const photo = profile.photo || './images/team-placeholder.svg';
    assert(member.includes('src="' + esc(photo) + '"'));
    if (profile.name) assert(member.includes('<h3>' + esc(profile.name) + '</h3>'));
    else assert.match(member, /<h3\b[^>]*>\s*x[x\s]*<\/h3>/i);
    if (profile.work) assert(member.includes('<p>' + esc(profile.work) + '</p>'));
    else assert.match(member, /<p\b[^>]*>\s*x[x\s]*<\/p>/i);
  }
}
function checkListing(html, ids) {
  const anchors = links(html);
  assert(!anchors.some(a => /^https?:\/\//i.test(a.href)), 'Open stories on the site first');
  const stories = anchors.filter(a => a.href.startsWith('article.html?'));
  assert.deepEqual([...new Set(stories.map(a => a.href.split('#')[0]))].sort(), ids.map(id => 'article.html?id=' + id).sort());
  const cards = html.match(/<article\b[\s\S]*?<\/article>/g) || [];
  assert.equal(cards.length, ids.length);
  const ordered = ids.filter(id => id !== '00').sort((a, b) =>
    Date.parse(data.stories[b].date) - Date.parse(data.stories[a].date) || Number(a) - Number(b));
  const home = ids.includes('00');
  if (home) ordered.unshift('00');
  for (const [index,id] of ordered.entries()) {
    const story = data.stories[id];
    const card = cards[index];
    checkLink(card, esc(story.title), 'article.html?id=' + id);
    assert(card.includes('src="' + esc(story.cover) + '"'), 'Cover for ' + id);
    if (id === '00') {
      assert(card.includes(esc(story.summary)), 'Top story summary');
      continue;
    }
    assert.match(card, /<article class="card\b/);
    assert.match(card, /class="picture\b/);
    assert.match(card, home ? /<h3\b/ : /<h2\b/);
    assert(card.includes(esc(data.sections[story.section])), 'Section for ' + id);
    if (story.title === data.placeholder.title) checkLink(card, 'Story ' + id, 'article.html?id=' + id);
    else assert(card.includes(esc(story.date)), 'Date for ' + id);
    if (story.license || story.originalOnly) {
      assert.match(card, /class="publisher\b/);
      assert(card.includes(esc(story.source)), 'Publisher for ' + id);
    } else assert(card.includes(esc(story.summary)), 'Story information for ' + id);
    if (story.originalOnly) {
      assert.match(card, /File photo/);
      if (story.format) assert(card.includes(esc(story.format)), 'Card format for ' + id);
    }
  }
}
function checkOriginal(html, story) {
  assert.equal(story.blocks.length, 0, 'Full text stays at the publisher');
  assert.doesNotMatch(html, /<div class="source">/);
  const byline = html.match(/<div class="byline\b[^"]*">([\s\S]*?)<\/div>/)?.[1] || '';
  if (story.format) assert(byline.includes(esc(story.format)), 'Byline format for ' + story.title);
  const link = links(byline).find(a => a.href === esc(story.url));
  assert(link && link.text.includes('Read full article at ' + esc(story.source)), 'Original link for ' + story.title);
  assert.match(link.tag, /\bid="sources"/);
  assert.match(link.tag, /\btarget="_blank"/);
  assert.match(link.tag, /\brel="noopener noreferrer"/);
}
const front = page('index');
const {post: data, esc, media} = front.ctx;
checkAbout();
const groups = {
  my: ['01','05','09','13','17','20','22'],
  world: ['14','18','21','23','24'],
  life: ['02','06','10','15','25','26','29','30'],
  borneo: ['16','19','27','28'],
  biz: ['03','07','11'],
  arts: ['04','08','12']
};
assert.equal(data.sections.world, 'International');
assert.equal(data.sections.borneo, 'Sabah & Sarawak News');
const allIds = ['00', ...Object.values(groups).flat()].sort();
assert.deepEqual(Object.keys(data.sections).sort(), Object.keys(groups).sort());
assert.deepEqual(Object.keys(data.stories).sort(), allIds);
const originals = allIds.filter(id => data.stories[id].originalOnly);
assert.deepEqual(originals, allIds.filter(id => Number(id) >= 13));
assert.equal(new Set(originals.map(id => data.stories[id].url)).size, 18, 'Distinct news links');
assert.equal(data.stories['00'].section, 'top');
const report = data.stories['00'].blocks.find(item=>item.type==='video');
if (report?.src==='videos/journey-of-wonders.mp4') prepareReport();
assert.doesNotMatch(front.html, /Xxxxx|XX Xxx XXXX/);
assert.notEqual(data.poll.question, data.storyPoll.question);
checkListing(front.html, allIds);
checkLink(front.header.innerHTML, 'Home', 'index.html');
checkLink(front.html, 'Reader poll', '#poll');
checkLink(front.html, 'Watch video', 'article.html?id=00#video');
assert.match(front.html, /id="poll"/);
for (const [section, ids] of Object.entries(groups)) {
  for (const id of ids) assert.equal(data.stories[id].section, section, id);
  checkLink(front.header.innerHTML, esc(data.sections[section]), 'index.html?section=' + section);
  const listing = page('index', '?section=' + section);
  checkListing(listing.html, ids);
  assert(!listing.html.includes('id="poll"'));
  checkLink(listing.html, 'All stories', 'index.html');
}

const pageTitles = new Set();
for (const [id, story] of Object.entries(data.stories)) {
  const {html, doc} = page('article', '?id=' + id);
  const top = id === '00';
  assert(doc.title.includes(story.title), 'Article page title for ' + id);
  assert(!pageTitles.has(doc.title), 'Indistinguishable tab title for ' + id);
  pageTitles.add(doc.title);
  if (!top && story.title === data.placeholder.title) {
    assert(doc.title.includes('Story ' + id));
    assert(html.includes('class="story-number">Story ' + id + '</span>'));
  }
  assert(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1].includes(esc(story.title)), 'Title for ' + id);
  assert.equal(html.includes('id="poll"'), top);
  assert.equal(/<video\b/.test(html), top);
  if (top) {
    assert.match(html, /<video\b[^>]*\bcontrols\b/);
    assert.doesNotMatch(html, /Xxxxx|XX Xxx XXXX|placeholder\.mp4/);
    assert(report?.poster && html.includes('poster="'+esc(report.poster)+'"'));
    assert(html.includes('src="'+esc(report.src)+'"'));
    assert(story.subtitle && html.includes(esc(story.subtitle)));
    for (const b of story.blocks.filter(item=>item.type==='p')) assert(html.includes(esc(b.text)));
    assert.match(html, /id="video"/);
    checkLink(html, 'Reader poll', '#poll');
  }
  checkLink(html, 'Back to home', 'index.html');
  if (!top) checkLink(html, 'More in ' + esc(data.sections[story.section]), 'index.html?section=' + story.section);
  const sourceArea = html.match(/<div class="source">([\s\S]*?)<\/div>/)?.[1] || '';
  assert(story.source.trim(), 'Source for ' + id);
  if (story.originalOnly) checkOriginal(html, story);
  else assert(sourceArea.includes(esc(story.source)), 'Source attribution for ' + id);
  if (story.url) checkLink(html, esc(story.source), esc(story.url));
  else assert(!links(html).some(a => a.text === esc(story.source)), 'Unlinked placeholder source for ' + id);
  const images = story.blocks.filter(block => block.type === 'image');
  if (top) assert.equal(images.at(-1)?.src, 'images/journey-centre-court-lights.jpg');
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
    if (story.license || story.originalOnly) {
      assert.match(image.src, /^images\/[\w-]+\.(?:jpg|png|webp)$/);
      const figure=(html.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/g)||[]).find(f=>f.includes('src="'+esc(image.src)+'"'));
      assert(figure && figure.replace(/<[^>]*>/g,'').includes(esc(image.credit)), 'Photo credit for '+id);
      if (story.originalOnly) {
        assert.match(figure, /File photo/);
        assert.match(image.photoSource, /^https:\/\//);
        assert.match(image.photoRights.url, /^https:\/\//);
      }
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

function checkPoll(view, config) {
  const {box, submit} = view;
  const {question, choices} = config;
  const form = box.innerHTML;
  assert.match(form, /<legend>/);
  assert(form.includes(esc(question)));
  assert(choices.length >= 2 && new Set(choices).size === choices.length);
  assert.equal((form.match(/type="radio" name="vote"/g) || []).length, choices.length);
  assert.equal((form.match(/\brequired\b/g) || []).length, choices.length);
  assert.match(form, /<button type="submit">Vote<\/button>/);
  assert(!form.includes(' checked'));
  for (const value of [null, '99', '-1', '1.5', 'constructor', 'length']) {
    submit({vote:value});
    assert.equal(box.innerHTML, form);
  }
  for (const [i, choice] of choices.entries()) {
    assert(form.includes(esc(choice)));
    submit({vote:String(i)});
    assert.match(box.innerHTML, /role="status"/);
    assert(box.innerHTML.includes(esc(question)) && box.innerHTML.includes(esc(choice)));
    assert.match(box.innerHTML, /Change vote/);
    box.querySelector('button').click();
    assert(box.innerHTML.includes('value="' + i + '" checked'));
    assert.equal(box.innerHTML.replace(' checked', ''), form);
  }
}
checkPoll(front, data.poll);
checkPoll(page('article', '?id=00'), data.storyPoll);
console.log('PASS: 31 stories across six sections, 18 publisher links, photo credits, footer, six team members, media, menu, invalid routes and both reader polls with vote changes.');

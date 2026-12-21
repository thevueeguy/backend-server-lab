import {JSDOM} from 'jsdom'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {cases} from '../public/cases.js'
import {course} from '../public/course.js'
const {window}=new JSDOM(readFileSync('reports.html','utf8'),{url:'https://architect.test/reports.html#fastly'})
Object.assign(global,{window,document:window.document,location:window.location})
window.HTMLElement.prototype.scrollIntoView=function(){}
await import('../public/reports.js')
const find=s=>document.querySelector(s)
assert.equal(find('#subject').textContent,cases.find(c=>c.id==='fastly').title)
assert.equal(document.querySelectorAll('.caseLink').length,cases.length)
for(const c of cases){
 window.history.replaceState(null,'','#'+c.id)
 window.dispatchEvent(new window.Event('hashchange'))
 assert.equal(find('.caseLink[aria-current] strong').textContent,c.org)
 assert.equal(find('.paper footer a').href,c.source)
 assert.equal(find('.exercise a').search,'?chapter='+c.chapter)
 assert(find('.exercise a').textContent.includes(course[c.chapter-1].title))
 assert.equal(document.querySelectorAll('.timeline li').length,c.timeline.length)
 for(const text of [c.cause,c.fix,c.follow,c.answer])assert(find('.paper').textContent.includes(text))
 window.dispatchEvent(new window.Event('beforeprint'))
 assert(find('details').open)
 window.dispatchEvent(new window.Event('afterprint'))
 assert(!find('details').open)
}
console.log('Report navigation, source attribution, exercises and print state passed')

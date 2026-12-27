import {chromium} from "playwright"
import assert from "node:assert/strict"
const b=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
try{
const p=await b.newPage()
p.on("pageerror",console.error)
await p.goto("http://localhost:5173/")
await p.evaluate(()=>document.fonts.ready)
for(const [width,height] of [[1100,700],[390,800]]){
await p.setViewportSize({width,height})
const frame=async t=>{
await p.evaluate(t=>scrollTo(0,t*innerHeight),t)
await p.waitForTimeout(115)
return p.evaluate(()=>document.querySelector('.spirit').toDataURL())
}
const snapshot=await frame(.58)
assert.equal(snapshot,await frame(.58))
await frame(.82)
assert.equal(snapshot,await frame(.58))
for(let n of [0,.52,.93,1,1.5,2,3,4,4.5,5]){
await frame(n)
if(n===Math.floor(n)&&n>0){
const light=await p.evaluate(n=>{const e=document.querySelectorAll('article h2 em')[n-1];return [getComputedStyle(e).getPropertyValue('--light'),e.offsetParent.tagName]},n)
assert.equal(light[0],'1')
assert.equal(light[1],'ARTICLE')
}
await p.screenshot({path:'test-artifacts/.testlight'+width+'-'+n+'.jpg',quality:86})
}
console.log(width,'hold, reverse, glow passed')
}
}finally{await b.close()}

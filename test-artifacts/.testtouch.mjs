import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,reducedMotion:'reduce'})
p.setDefaultTimeout(3000)
await p.goto('http://localhost:5173')
await p.getByLabel('Navigation').tap()
await p.getByText('Content Production',{exact:true}).tap()
await p.waitForTimeout(400)
assert.equal(await p.evaluate(()=>scrollY),2436)
await p.screenshot({path:'test-artifacts/.testcontent.jpg'})
const session=await p.context().newCDPSession(p)
for(let y=680;y>=150;y-=35)await session.send('Input.dispatchTouchEvent',{type:y===680?'touchStart':'touchMove',touchPoints:[{x:180,y}]})
await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
await p.waitForTimeout(800)
const pos=await p.evaluate(()=>scrollY)
console.log("swipe stopped at",pos)
assert(pos>2436)
await p.evaluate(()=>scrollTo(0,2720))
await p.waitForTimeout(500)
assert.equal(await p.evaluate(()=>scrollY),2720)
await p.getByText('Let’s talk',{exact:true}).first().tap()
assert.equal(await p.locator('dialog').isVisible(),true)
console.log("Mobile menu, swipe and contact passed")
}finally{await b.close()}



import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1440,height:900}})
p.on('pageerror',console.error)
await p.addInitScript(()=>{
const proto=WebGLRenderingContext.prototype, original=proto.drawArrays
window.draws=[]
proto.drawArrays=function(...args){window.draws.push([performance.now(),args[2]]);return original.apply(this,args)}
})
await p.route('**/ParticleNight.tsx*',async route=>{
 const res=await route.fetch()
 const body=(await res.text()).replace('reach*drift/focal','pitch*.16/focal*vec2(sin(time+phase),cos(time*.83+phase))').replace('+3.*drift','')
 await route.fulfill({response:res,body})
})
await p.goto('http://localhost:5173/')
await p.waitForTimeout(1200)
console.log(await p.evaluate(async()=>{
window.draws=[]
const start=performance.now()
let ticks=0
while(performance.now()-start<2200){
await new Promise(requestAnimationFrame)
window.dispatchEvent(new PointerEvent('pointermove',{isPrimary:true,clientX:350+Math.sin(performance.now()*.004)*280,clientY:365}))
ticks++
}
return {ticks,draws:draws.length,points:draws[0]?.[1],ms:performance.now()-start}
}))
await p.mouse.move(750,200)
await p.waitForTimeout(150)
await p.mouse.move(1150,210,{steps:12})
await p.screenshot({path:'test-artifacts/.testsweep.jpg',quality:96,clip:{x:750,y:75,width:670,height:310}})
await p.waitForTimeout(850)
await p.screenshot({path:'test-artifacts/.testrest.jpg',quality:96,clip:{x:750,y:75,width:670,height:310}})
await b.close()



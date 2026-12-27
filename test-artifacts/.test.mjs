import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1280,height:800}})
p.on('pageerror',console.error);p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,400))})
await p.goto('http://localhost:5173/')
async function shot(name){await p.waitForTimeout(1250);console.log(name,await p.evaluate(()=>[scrollY,document.documentElement.scrollWidth,!!document.querySelector("canvas")?.getContext("webgl")])); await p.screenshot({path:'test-artifacts/.test'+name+'.jpg',quality:89})}
await shot('home')
await p.getByLabel('Next section').click()
await shot('service')
await p.setViewportSize({width:390,height:844})
await p.getByLabel('Nizam home').click()
await shot('mobile')
await b.close()


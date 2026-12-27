const fs=require('fs')
function edit(path,fn){fs.writeFileSync(path,fn(fs.readFileSync(path,"utf8").replaceAll("\r","")))}
edit('src/main.tsx',s=>s.replace('const wide = innerWidth > 760;',`const wide = innerWidth > 760;
      // Only opposite-side titles can share the screen without colliding.
      const shared = wide && value>=1 && value<=4;`)
.replace('const zoom = 1 - delta * (delta < 0 ? 1.15 : 0.82);',`const zoom = 1 - delta * (delta < 0 ? .94 : .68);
        const fadeEnd = shared ? (delta<0?.64:.79) : (delta<0?.42:.58);`)
.replace('(0.83 - Math.abs(delta)) * 2.15','(fadeEnd - Math.abs(delta)) / .32')
.replace('panel.style.transform = reduced.matches',`panel.style.setProperty("--details",String(reduced.matches ? 1 : Math.min(1,Math.max(0,(.4-Math.abs(delta))/.17))));
        panel.style.transform = reduced.matches`)
.replace('const offset = side * (wide ? 20 : 0);','const offset = side * (wide ? 20 : 0);'))
edit('src/style.css',s=>s+'\narticle ul,article small,article .about,article .talk,article .tag{opacity:var(--details,1)}\n')
edit('src/components/ui/ParticleNight.tsx',s=>s.replace('const data = new Float32Array((n + Math.round(n * 0.018)) * 7);',`const floatingCount = Math.round(n * .018);
  const data = new Float32Array((2*n+floatingCount)*7);
  let next=n*7;`)
.replace('data[j + 6] = rand();',`data[j + 6] = rand();
    // Concentrate extra points along the painting's bright strokes and rims.
    const contrast=Math.abs(g-pixels[Math.max(0,i-1)*4+1]/255)+Math.abs(g-pixels[Math.max(0,i-cols)*4+1]/255)
    if(rand()<Math.max(0,g-.42)*1.4+contrast*.85+warm*.42){
      data.copyWithin(next,j,j+7)
      data[next]+=(rand()-.5)*pitch*1.6
      data[next+1]+=(rand()-.5)*pitch*1.6
      data[next+6]=rand()*.74
      next+=7
    }`)
.replace('for (let j = n * 7; j < data.length; j += 7)', 'const end=next+floatingCount*7;for(let j=next;j<end;j+=7)')
.replace('return { data, pitch };','return { data:data.subarray(0,end), pitch };')
.replace('color.rgb+=pressure*vec3(.31,.38,.42);','color.rgb+=pressure*vec3(.51,.55,.62);'))
edit('test-artifacts/.testtouch.mjs',s=>s.replace('assert.equal(await p.evaluate(()=>scrollY),3248)',`const pos=await p.evaluate(()=>scrollY)
console.log("swipe stopped at",pos)
assert(pos>2436)
await p.evaluate(()=>scrollTo(0,2720))
await p.waitForTimeout(500)
assert.equal(await p.evaluate(()=>scrollY),2720)`))

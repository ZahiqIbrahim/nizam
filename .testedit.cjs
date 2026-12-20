const fs=require('fs')
function edit(path,fn){fs.writeFileSync(path,fn(fs.readFileSync(path,"utf8").replaceAll("\r","")))}
edit('src/main.tsx',s=>s.replace(/    \/\/ Treat a trackpad[\s\S]*?    function keys/,'    function keys')
.replace(/.*EventListener\("wheel".*\n/g,'')
.replace('["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"]','["ArrowRight", "ArrowLeft"]')
.replace('(["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1)','(e.key === "ArrowRight" ? 1 : -1)')
.replace('Math.pow(3.7, Math.min(1, -delta))','1 - delta * (delta < 0 ? 1.15 : 0.82)')
.replace('Math.min(5, scrollY / document.querySelector("section")!.offsetHeight)','Math.min(5, (scrollY * 5) / Math.max(1,document.documentElement.scrollHeight - innerHeight))')
.replace('document.getElementById(ids[index])?.scrollIntoView();','document.getElementById(ids[index])?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});')
)
edit('src/style.css',s=>s.replace(/^  scroll-(?:snap-.*|behavior: smooth;)\n/gm,''))
edit('src/components/ui/ParticleNight.tsx',s=>s
.replace(/\/\/ Each sample[\s\S]*?const vertex/,'const vertex')
.replace(/uniform vec4 path.*\nuniform float strength.*\n/,'uniform vec2 cursor, lag;\nuniform float presence;\n')
.replace('pitch*.085','pitch*.14')
.replace('(.39+.42*seed)','(.27+.53*seed)')
.replace(/  float force=0\.;[\s\S]*?  gl_PointSize/, `  // Push the cloud into a thin shell around the pointer. Each point
  // follows at a different rate, stretching the rim during quick movements.
  vec2 d=p-cursor+lag*(.08+.46*seed);
  float dist=length(d);
  float r=radius*presence;
  if(dist<r*1.85){
    vec2 dir=dist>.01?d/dist:vec2(cos(phase),sin(phase));
    vec2 tangent=vec2(-dir.y,dir.x);
    float u=dist/r;
    float pressure=1.-smoothstep(.15,1.85,u);
    float edge=r*(.88+.17*seed+.035*sin(phase+time*2.));
    float shell=pow(pow(u,4.)+pow(edge/r,4.),.25);
    float drift=dot(lag,tangent);
    p+=dir*r*(shell-u)* (1.-smoothstep(1.35,1.85,u));
    p+=tangent*pressure*(.14*r*sin(phase+time*1.6)-drift*.38);
    color.rgb+=pressure*vec3(.31,.38,.42);
    size*=1.+.34*pressure;
  }
  gl_PointSize`)
.replaceAll('(rand() - 0.5) * 0.62','(rand() - 0.5) * 1.38')
.replace('0.84 + rand() * 0.45','0.68 + rand() * 0.73')
.replace('light * (r * r * 1.18 + warm * 0.62)','light * (r * r * 1.55 + warm * 0.62)')
.replace('light * (g * 1.22 + warm * 0.12)','light * (g * 1.32 + warm * 0.05)')
.replace(/      path = uniform[\s\S]*?    let count/, `      cursor=uniform("cursor"),lag=uniform("lag"),presence=uniform("presence");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let x=0,y=0,followX=0,followY=0,inside=false,amount=0
    let count`)
.replace(/      const now = performance.now\(\),[\s\S]*?    function resize/, `      x=e.clientX-width/2;y=e.clientY-height/2
      if(!inside){followX=x;followY=y}
      inside=true
    }
    function leave(){inside=false}
    function release(e:PointerEvent){if(e.pointerType!=="mouse")leave()}
    function resize`)
.replace('Math.min(158, Math.max(84, width * 0.105))','Math.min(105, Math.max(56, Math.min(width,height)*.104))')
.replace('trail.length = 0;', 'amount=0;inside=false;')
.replace(/      if \(reduced.matches\) trail[\s\S]*?      gl!.uniform1f\(travel/, `      const moving=inside ? amount<.999 || Math.abs(x-followX)+Math.abs(y-followY)>.1 : amount>.001
      if(t===prev && (reduced.matches || now-last<(moving?7:32)))return
      const dt=Math.min(80,Math.max(0,now-last))
      prev=t;last=now
      const ease=1-Math.exp(-dt/78)
      followX+=(x-followX)*ease
      followY+=(y-followY)*ease
      amount+=((inside?1:0)-amount)*(1-Math.exp(-dt/(inside?58:115)))
      const dx=x-followX,dy=y-followY
      const limit=Math.min(1,Math.min(width,height)*.13/Math.max(1,Math.hypot(dx,dy)))
      gl!.uniform2f(cursor,x,y)
      gl!.uniform2f(lag,dx*limit,dy*limit)
      gl!.uniform1f(presence,amount)
      gl!.uniform1f(zoom,1+.31*t)
      gl!.uniform1f(travel`)
.replace(/window\.(add|remove)EventListener\("pointermove", pointer\);/g,(_,op)=>`window.${op}EventListener("pointermove", pointer);
 window.${op}EventListener("pointerdown", pointer);
 window.${op}EventListener("pointerup", release);
 window.${op}EventListener("pointercancel",leave);
 window.${op}EventListener("blur",leave);
 document.documentElement.${op}EventListener("pointerleave",leave);`)
)

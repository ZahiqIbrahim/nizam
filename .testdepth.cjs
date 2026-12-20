const fs=require('fs')
const file='src/components/ui/ParticleNight.tsx'
let s=fs.readFileSync(file,'utf8').replaceAll('\r','')
s=s.replace('zoom,travel','travel').replace('uniform vec2 cursor, lag;', 'uniform vec2 cursor, lag, eye;')
.replace(/  vec2 p=point.xy[\s\S]*?  \/\/ Push/, `  // World space uses one focal length as the unit of distance. The
  // camera tracks forward with scroll and looks toward the painting.
  float focal=viewport.y*1.16;
  float cameraZ=travel*.116;
  float size;
  color=vec4(tint.rgb,1.);
  floating=point.z;
  vec3 world;
  if(floating<0.){
    vec2 uv=point.xy/viewport;
    float band=uv.y*13.+uv.x*3.3+1.23*sin(uv.x*6.+time*.24)-time*.67;
    float swell=sin(band);
    float crest=pow(.5+.5*cos(band),5.);
    float ripple=sin(uv.x*12.-uv.y*4.+time*.42);
    // Back-project the samples onto a relief surface, keeping the
    // source composition intact when viewed from the starting camera.
    float distanceZ=-point.z;
    world=vec3(point.xy/focal*distanceZ,distanceZ);
    world.z+=.021*swell+.009*ripple;
    world.xy+=vec2(.007*ripple,.011*swell);
    world.xy+=pitch*.16/focal*vec2(sin(time+phase),cos(time*.83+phase));
    color.rgb*=.84+.58*crest;
    color.rgb+=vec3(.09,.12,.16)*crest;
    size=pitch*(.29+.49*seed)*(1.+.23*crest);
  }else{
    // A second volume of drifting lights passes the camera.
    world=vec3((point.xy+19.*vec2(sin(phase+time*.32),cos(phase+time*.21)))/focal,
               .08+fract(floating-time*.009));
    float z=world.z-cameraZ;
    color.a=smoothstep(.065,.21,z)*(1.-smoothstep(.92,1.08,world.z))*(.76+.24*sin(phase+time*1.6));
    size=3.+seed*8.;
  }
  float depth=world.z-cameraZ;
  if(depth<.065){
    gl_Position=vec4(2.,2.,2.,1.);
    gl_PointSize=1.;
    return;
  }
  vec2 p=focal*((world.xy-eye)/depth+eye/(1.06-cameraZ));
  size*=floating<0.?pow(-point.z/depth,.73):1./(depth+.1);
  // Push`)
.replace('gl_PointSize=max(1.,size*scale);','gl_PointSize=max(1.,size*scale*(floating<0.?2.75:1.55));')
.replace('gl_Position=vec4(p*vec2(2.,-2.)/viewport,0.,1.);','gl_Position=vec4(p*vec2(2.,-2.)/viewport*depth,depth-.12,depth);')
.replace(/  float alpha=1.-smoothstep[\s\S]*?  gl_FragColor/, `  // A sharp luminous core with a wider additive halo in one draw call.
  float alpha=1.-smoothstep(.018,.113,d)+.15*exp(-4.8*d);
  if(floating>=0.)alpha=.28*exp(-5.8*d)+1.-smoothstep(.003,.055,d);
  gl_FragColor`)
.replace('    data[j + 2] = -1;','')
.replace('    const light =',`    // Gold stars sit nearer than the blue sky and distant shadows.
    data[j+2]=-(1.17-.24*g-.065*warm+.085*(rand()-.5))
    const light =`)
.replace('data[next + 6] =','data[next+2]+=.07*rand();data[next + 6] =')
.replace('zoom = uniform("zoom")','eye = uniform("eye")')
.replace('Math.min(105, Math.max(56, Math.min(width, height) * 0.104))','Math.min(48, Math.max(23, Math.min(width, height) * 0.046))')
.replace('Math.min(width, height) * 0.13','Math.min(width, height) * 0.055')
.replace('gl!.uniform1f(zoom, 1 + 0.31 * t);','gl!.uniform2f(eye,amount*followX/width*.112,amount*followY/height*.068);')
fs.writeFileSync(file,s)
const main="src/main.tsx"
s=fs.readFileSync(main,'utf8').replace('const zoom = 1 - delta * (delta < 0 ? 0.94 : 0.68);',`// Each title sits on a plane facing the moving camera.
        const depth = -delta * (delta < 0 ? 56 : 102);
        const turn = wide ? side * delta * 14 : 0;`)
.replace('0.4 - Math.abs(delta)','0.4 - Math.abs(delta)')
.replace('"translateX(" + offset * zoom + "vw) scale(" + zoom + ")"','`perspective(100vh) translate3d(${offset}vw, 0, ${depth}vh) rotateY(${turn}deg)`')
fs.writeFileSync(main,s)

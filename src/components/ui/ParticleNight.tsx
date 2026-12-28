import { useEffect, useRef, type RefObject } from "react";

const vertex = `
attribute vec3 point;
attribute vec4 tint;
attribute vec4 motion;
uniform vec2 viewport;
uniform float travel,time,scale,pitch,radius;
uniform vec2 cursor, lag, eye;
uniform float presence, painting, detail;
varying vec4 color;
varying float floating;
void main(){
  float seed=abs(tint.a);
  float phase=seed*258.;
  // Independent periods and phases keep neighboring dots from drifting in sync.
  // World space uses one focal length as the unit of distance. The
  // camera tracks forward with scroll and looks toward the painting.
  float focal=viewport.y*1.16;
  float cameraZ=travel*.116;
  float size;
  color=vec4(tint.rgb,tint.a<0.?detail:1.);
  floating=point.z;
  // Reject projected samples before evaluating waves. Allow for drift, depth
  // ripples and the pointer shell, including when the cursor is at an edge.
  if(floating<0.){
    float z=-point.z-cameraZ;
    vec2 center=point.xy*(-point.z)+focal*eye*(z/(1.06-cameraZ)-1.);
    vec2 margin=.012*viewport+.009*focal+pitch+3.*radius*presence;
    if(any(greaterThan(abs(center),viewport*.5*z+margin))){
      gl_Position=vec4(2.,2.,2.,1.);
      gl_PointSize=1.;
      return;
    }
  }
  vec2 drift=sin(time*motion.xy+vec2(phase,seed*419.7));
  vec3 world;
  if(floating<0.){
    float band=motion.z+1.6*sin(point.y/viewport.y*7.+time*.12)-time*.46;
    float swell=sin(band);
    float crest=.5+.5*cos(band);
    crest*=crest;
    float fourth=crest*crest;
    crest*=fourth*fourth;
    float ripple=sin(motion.w-time*.26);
    // Back-project the samples onto a relief surface, keeping the
    // source composition intact when viewed from the starting camera.
    float distanceZ=-point.z;
    world=vec3(point.xy/focal*distanceZ,distanceZ);
    world.z+=.008*swell+.0035*ripple;
    world.xy+=vec2(.0044*swell,.0028*ripple);
    float reach=pitch*(.38+.42*fract(seed*53.79));
    world.xy+=reach*drift/focal;
    color.rgb*=.84+.58*crest;
    color.rgb+=vec3(.14,.09,.18)*crest;
    size=pitch*(.29+.49*seed)*(1.+.15*crest);
  }else{
    // Ease the near lights into the first section without speeding up
    // to catch the painting. The same curve applies on the way back.
    float start=min(travel,1.);
    cameraZ-=.116*.8*start*(1.-.5*start);
    // A second volume of drifting lights passes the camera.
    // Recycle lights behind the camera into the far side of the volume.
    float shift=.26*smoothstep(4.,5.,travel);
    world=vec3((point.xy+19.*vec2(sin(phase+time*.32),cos(phase+time*.21))+3.*drift)/focal,
               .08+fract(floating-time*.009-shift)+shift);
    float z=world.z-cameraZ;
    color.a=smoothstep(.065,.21,z)*(1.-smoothstep(.92,1.08,world.z-shift))*(.76+.24*sin(phase+time*1.6));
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
  // Push the cloud into a thin shell around the pointer. Each point
  // follows at a different rate, stretching the rim during quick movements.
  vec2 d=p-cursor+lag*(.08+.46*seed);
  float r=radius*presence;
  if(dot(d,d)<r*r*3.4225){
    float dist=length(d);
    vec2 dir=dist>.01?d/dist:vec2(cos(phase),sin(phase));
    vec2 tangent=vec2(-dir.y,dir.x);
    float u=dist/r;
    float pressure=1.-smoothstep(.15,1.85,u);
    float edge=r*(.88+.17*seed+.035*sin(phase+time*2.));
    vec2 squared=vec2(u,edge/r);
    squared*=squared;
    float shell=sqrt(sqrt(dot(squared,squared)));
    float drift=dot(lag,tangent);
    p+=dir*r*(shell-u)* (1.-smoothstep(1.35,1.85,u));
    p+=tangent*pressure*(.14*r*sin(phase+time*1.6)-drift*.38);
    color.rgb+=pressure*vec3(.51,.55,.62);
    size*=1.+.34*pressure;
  }
  if(floating<0.) color.a*=painting;
  gl_PointSize=max(1.,size*scale*(floating<0.?3.3:1.8));
  gl_Position=vec4(p*vec2(2.,-2.)/viewport*depth,depth-.12,depth);
}`;
const fragment = `
precision mediump float;
varying vec4 color;
varying float floating;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float d=dot(q,q);
  // A sharp luminous core with a wider additive halo in one draw call.
  float alpha=1.-smoothstep(.009,.073,d)+.27*exp(-4.75*d);
  if(floating>=0.)alpha=.38*exp(-5.8*d)+1.-smoothstep(.003,.055,d);
  gl_FragColor=vec4(color.rgb,color.a*alpha);
}`;

// Crop first, then sample one color per jittered cell. The shader only
// receives visible points and a small margin around the edges.
function samples(img: HTMLImageElement, width: number, height: number) {
  const pitch = Math.max(
    width < 760 ? 3.65 : 4.55,
    Math.sqrt((width * height) / 76000),
  );
  const cols = Math.ceil((width * 1.05 + height * 0.034) / pitch),
    rows = Math.ceil((height * 1.075) / pitch);
  const scratch = document.createElement("canvas");
  scratch.width = cols;
  scratch.height = rows;
  const ctx = scratch.getContext("2d")!;
  const factor =
    Math.max(cols / img.naturalWidth, rows / img.naturalHeight) * 1.025;
  const w = img.naturalWidth * factor,
    h = img.naturalHeight * factor;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (cols - w) / 2, (rows - h) * 0.16, w, h);
  const pixels = ctx.getImageData(0, 0, cols, rows).data;
  const n = cols * rows;
  const floatingCount = Math.round(n * 0.018);
  const data = new Float32Array((2 * n + floatingCount) * 7);
  let next = n * 7;
  let seed = 12;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < n; i++) {
    const j = i * 7;
    data[j] = ((i % cols) + 0.5 - cols / 2 + (rand() - 0.5) * 1.38) * pitch;
    data[j + 1] =
      (Math.floor(i / cols) + 0.5 - rows / 2 + (rand() - 0.5) * 1.38) * pitch;

    const r = pixels[i * 4] / 255,
      g = pixels[i * 4 + 1] / 255,
      b = pixels[i * 4 + 2] / 255;
    const warm = Math.min(1, Math.max(0, (r - b + 0.015) * 5));
    // Gold stars sit nearer than the violet sky and distant shadows.
    data[j + 2] = -(1.17 - 0.24 * g - 0.065 * warm + 0.085 * (rand() - 0.5));
    const light = 0.68 + rand() * 0.73;
    const violet = (1 - warm) * g;
    data[j + 3] = light * (r * r * 1.55 + warm * 0.62 + violet * 1.18);
    data[j + 4] = light * (g * 1.32 + warm * 0.05 - violet * 0.68);
    data[j + 5] = light * b * (1.57 - warm * 0.96);
    data[j + 6] = rand();
    // Concentrate extra points along the painting's bright strokes and rims.
    const contrast =
      Math.abs(g - pixels[Math.max(0, i - 1) * 4 + 1] / 255) +
      Math.abs(g - pixels[Math.max(0, i - cols) * 4 + 1] / 255);
    if (rand() < Math.max(0, g - 0.42) * 1.4 + contrast * 0.85 + warm * 0.42) {
      data.copyWithin(next, j, j + 7);
      data[next] += (rand() - 0.5) * pitch * 1.6;
      data[next + 1] += (rand() - 0.5) * pitch * 1.6;
      data[next + 2] += 0.07 * rand();
      data[next + 6] = rand() * 0.74;
      next += 7;
    }
  }
  const end = next + floatingCount * 7;
  for (let j = next; j < end; j += 7) {
    const gold = rand() < 0.55;
    data.set(
      [
        (rand() - 0.5) * width,
        (rand() - 0.5) * height,
        rand(),
        gold ? 1 : 0.86,
        gold ? 0.8 : 0.67,
        gold ? 0.39 : 1,
        rand(),
      ],
      j,
    );
  }
  // Randomly distribute the fade group to avoid stripes on the sample grid.
  // A negative seed tags these points at the end of the buffer for fast scrolls.
  const count = end / 7;
  const packed = new Float32Array(count * 11);
  let base = 0,
    tail = packed.length;
  for (let j = 0; j < end; j += 7) {
    const optional = j < next && rand() < 1 / 7;
    if (optional) tail -= 11;
    const offset = optional ? tail : base;
    if (!optional) base += 11;
    for (let k = 0; k < 6; k++) packed[offset + k] = data[j + k];
    const seed = data[j + 6];
    const u = data[j] / width,
      v = data[j + 1] / height;
    packed[offset + 6] = optional ? -seed : seed;
    packed[offset + 7] = 0.48 + ((seed * 73.17) % 1) * 0.65;
    packed[offset + 8] = 0.39 + ((seed * 137.43) % 1) * 0.58;
    packed[offset + 9] = u * 32 + v * 7.8;
    packed[offset + 10] = u * 23 - v * 9;
  }
  return { data: packed, pitch, count, fullSpeedCount: base / 11 };
}

export function paintingOpacity(t: number) {
  const reveal = Math.max(0, Math.min(1, (t - 0.27) / 0.42));
  const hands = Math.max(0, Math.min(1, ((t - 4.15) * 3) / 0.85));
  return 0.09 + 0.91 * reveal - 0.96 * hands;
}

export default function ParticleNight({
  progress,
}: {
  progress: RefObject<number>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const base = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = canvas.current!,
      img = base.current!;
    const gl = el.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
    });
    if (!gl) {
      el.hidden = true;
      return;
    }
    const program = gl.createProgram()!;
    function compile(type: number, source: string) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS))
        throw Error(gl!.getShaderInfoLog(shader)!);
      gl!.attachShader(program, shader);
      gl!.deleteShader(shader);
    }
    compile(gl.VERTEX_SHADER, vertex);
    compile(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program)!);
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [name, size, offset] of [
      ["point", 3, 0],
      ["tint", 4, 12],
      ["motion", 4, 28],
    ] as const) {
      const id = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id, size, gl.FLOAT, false, 44, offset);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    const uniform = (key: string) => gl.getUniformLocation(program, key);
    const travel = uniform("travel"),
      detail = uniform("detail"),
      painting = uniform("painting"),
      time = uniform("time"),
      eye = uniform("eye"),
      cursor = uniform("cursor"),
      lag = uniform("lag"),
      presence = uniform("presence");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let x = 0,
      y = 0,
      followX = 0,
      followY = 0,
      inside = false,
      amount = 0;
    let count = 0,
      fastCount = 0,
      density = 1,
      lastFastFrame = -Infinity,
      fastUntil = 0,
      frame = 0,
      disposed = false,
      width = 0,
      height = 0,
      last = -100,
      prev = -1;
    function pointer(e: PointerEvent) {
      // A swipe starts with pointerdown and is then cancelled by native
      // scrolling. Treating it as hover briefly shifts the entire scene.
      if (reduced.matches || !e.isPrimary || e.pointerType === "touch") return;
      x = e.clientX - width / 2;
      y = e.clientY - height / 2;
      if (!inside) {
        followX = x;
        followY = y;
      }
      inside = true;
    }
    function leave() {
      inside = false;
    }
    function release(e: PointerEvent) {
      if (e.pointerType !== "mouse") leave();
    }
    // Change only the drawing buffer. Re-sampling the painting during a
    // scroll would move the dots and upload a new vertex buffer.
    let quality = 1;
    let previousFrame = 0;
    let slowFrames = 0;
    let lastScroll = 0;
    function resizeBuffer() {
      const ratio =
        quality *
        Math.min(devicePixelRatio, 1.6, Math.sqrt(2300000 / (width * height)));
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
      gl!.viewport(0, 0, el.width, el.height);
      gl!.uniform1f(uniform("scale"), ratio);
    }
    function resize() {
      width = el.clientWidth;
      height = el.clientHeight;
      quality = 1;
      slowFrames = 0;
      resizeBuffer();
      const {
        data,
        pitch,
        count: total,
        fullSpeedCount,
      } = samples(img, width, height);
      gl!.bufferData(gl!.ARRAY_BUFFER, data, gl!.STATIC_DRAW);
      count = total;
      fastCount = fullSpeedCount;
      density = 1;
      lastFastFrame = -Infinity;
      fastUntil = 0;
      gl!.uniform2f(uniform("viewport"), width, height);
      gl!.uniform1f(uniform("pitch"), pitch);
      gl!.uniform1f(
        uniform("radius"),
        Math.min(48, Math.max(23, Math.min(width, height) * 0.046)),
      );
      amount = 0;
      inside = false;
      prev = -1;
    }
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const t = progress.current;
      const interval = now - previousFrame;
      previousFrame = now;
      if (t !== prev && prev >= 0 && !reduced.matches) {
        if (
          interval > 0 &&
          interval < 100 &&
          Math.abs(t - prev) / interval > 0.0016
        ) {
          // A single jump to a section shouldn't dim the painting.
          if (now - lastFastFrame < 80) fastUntil = now + 110;
          lastFastFrame = now;
        }
        // Ignore isolated stalls and tab switches. Count animation frames,
        // not draws, since idle rendering is intentionally capped at 30 fps.
        if (now - lastScroll > 150) slowFrames = 0;
        lastScroll = now;
        slowFrames =
          interval > 23 && interval < 100
            ? slowFrames + 1
            : Math.max(0, slowFrames - 0.5);
        if (slowFrames >= 4 && quality > 0.75) {
          quality = quality === 1 ? 0.875 : 0.75;
          resizeBuffer();
          slowFrames = 0;
        }
      } else if (quality < 1 && now - lastScroll > 700) {
        quality = 1;
        resizeBuffer();
        prev = -1;
      }
      const moving = inside
        ? amount < 0.999 || Math.abs(x - followX) + Math.abs(y - followY) > 0.1
        : amount > 0.001;
      if (t === prev && (reduced.matches || now - last < (moving ? 7 : 32)))
        return;
      const dt = Math.min(80, Math.max(0, now - last));
      density =
        now < fastUntil
          ? Math.max(0, density - dt / 100)
          : Math.min(1, density + dt / 200);
      gl!.uniform1f(detail, density);
      prev = t;
      last = now;
      const ease = 1 - Math.exp(-dt / 78);
      followX += (x - followX) * ease;
      followY += (y - followY) * ease;
      amount +=
        ((inside ? 1 : 0) - amount) * (1 - Math.exp(-dt / (inside ? 58 : 115)));
      const dx = x - followX,
        dy = y - followY;
      const limit = Math.min(
        1,
        (Math.min(width, height) * 0.055) / Math.max(1, Math.hypot(dx, dy)),
      );
      gl!.uniform2f(cursor, x, y);
      gl!.uniform2f(lag, dx * limit, dy * limit);
      gl!.uniform1f(presence, amount);
      gl!.uniform2f(
        eye,
        ((amount * followX) / width) * 0.112,
        ((amount * followY) / height) * 0.068,
      );
      // Dim only the painting behind the wordmark and the hands.
      const opacity = paintingOpacity(t);
      const intro = t < 1 ? 1 - opacity : 0;
      gl!.uniform1f(painting, opacity);
      gl!.clearColor(0.008 + 0.044 * intro, 0.026, 0.078 + 0.033 * intro, 1);
      gl!.uniform1f(travel, reduced.matches ? 0 : t);
      gl!.uniform1f(time, reduced.matches ? 0 : now / 1000);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      gl!.drawArrays(gl!.POINTS, 0, density === 0 ? fastCount : count);
    }
    const observer = new ResizeObserver(() => {
      if (width !== el.clientWidth || height !== el.clientHeight) resize();
    });
    img.decode().then(() => {
      if (disposed) return;
      resize();
      draw(performance.now());
      observer.observe(el);
      img.hidden = true;
      window.addEventListener("pointermove", pointer);
      window.addEventListener("pointerdown", pointer);
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", leave);
      window.addEventListener("blur", leave);
      document.documentElement.addEventListener("pointerleave", leave);
      reduced.addEventListener("change", resize);
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("pointerdown", pointer);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", leave);
      window.removeEventListener("blur", leave);
      document.documentElement.removeEventListener("pointerleave", leave);
      reduced.removeEventListener("change", resize);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [progress]);
  return (
    <div className="sky fixed inset-0 pointer-events-none" aria-hidden>
      <img ref={base} src={import.meta.env.BASE_URL + "night.jpg"} alt="" />
      <canvas ref={canvas} />
    </div>
  );
}

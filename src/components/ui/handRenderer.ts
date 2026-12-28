// Both renderers consume the same packed x, y, diameter and opacity values.
export function handRenderer(
  canvas: HTMLCanvasElement,
  sprite: HTMLCanvasElement,
) {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false });
  if (!gl) {
    const ctx = canvas.getContext("2d")!;
    return {
      draw(data: Float32Array, end: number, ratio: number) {
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < end; i += 4) {
          const size = data[i + 2];
          ctx.globalAlpha = data[i + 3];
          ctx.drawImage(
            sprite,
            data[i] - size / 2,
            data[i + 1] - size / 2,
            size,
            size,
          );
        }
      },
      dispose() {},
    };
  }
  const program = gl.createProgram()!;
  function attach(type: number, source: string) {
    const shader = gl!.createShader(type)!;
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    gl!.attachShader(program, shader);
    gl!.deleteShader(shader);
  }
  // Sample at the true subpixel center instead of letting the rasterizer
  // round each tiny point's diameter as the hands come together.
  attach(
    gl.VERTEX_SHADER,
    `
    attribute vec4 dotData;
    uniform vec2 viewport;
    uniform float ratio;
    varying vec4 particle;
    void main() {
      vec2 center = dotData.xy * ratio;
      center.y = viewport.y - center.y;
      float size = dotData.z * ratio;
      particle = vec4(center, 1.0 / size, dotData.w);
      gl_Position = vec4(center * 2.0 / viewport - 1.0, 0., 1.);
      gl_PointSize = ceil(size) + 1.0;
    }`,
  );
  attach(
    gl.FRAGMENT_SHADER,
    `
    precision highp float;
    varying vec4 particle;
    uniform sampler2D glow;
    void main() {
      vec2 uv = (gl_FragCoord.xy - particle.xy) * particle.z + 0.5;
      if (any(greaterThan(abs(uv - 0.5), vec2(0.5)))) discard;
      gl_FragColor = texture2D(glow, uv) * particle.w;
    }`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) || "Hand shader failed");
  gl.useProgram(program);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sprite);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const attribute = gl.getAttribLocation(program, "dotData");
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 4, gl.FLOAT, false, 0, 0);
  const viewport = gl.getUniformLocation(program, "viewport");
  const pixelRatio = gl.getUniformLocation(program, "ratio");
  return {
    draw(data: Float32Array, end: number, ratio: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(viewport, canvas.width, canvas.height);
      gl.uniform1f(pixelRatio, ratio);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, end), gl.STREAM_DRAW);
      gl.drawArrays(gl.POINTS, 0, end / 4);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteTexture(texture);
    },
  };
}

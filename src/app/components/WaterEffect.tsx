import { useEffect, useRef } from "react";

const MAX_RIPPLES = 12;
const AMBIENT_RIPPLE_MS = 1600;
const RIPPLE_LIFETIME = 2.7;

const VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;

uniform sampler2D u_bg;
uniform float u_time;
uniform float u_imgA;
uniform float u_canA;
uniform float u_dist;
uniform float u_ca;

uniform vec2  u_centers[${MAX_RIPPLES}];
uniform float u_births[${MAX_RIPPLES}];
uniform int   u_count;

in vec2 v_uv;
out vec4 fc;

vec2 coverUV(vec2 uv) {
  vec2 o = uv;
  if (u_imgA > u_canA) {
    float s = u_canA / u_imgA;
    o.x = (uv.x - 0.5) * s + 0.5;
  } else {
    float s = u_imgA / u_canA;
    o.y = (uv.y - 0.5) * s + 0.5;
  }
  return o;
}

void main() {
  vec2 offset = vec2(0.0);

  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    if (i >= u_count) break;

    float age    = u_time - u_births[i];
    float speed  = 0.235;
    float radius = age * speed;

    vec2 delta = v_uv - u_centers[i];
    delta.x   *= u_canA;
    float dist = length(delta);

    float w    = 0.010 + age * 0.006;
    float d    = (dist - radius) / w;

    float amp  = exp(-age * 1.1) * exp(-d * d);

    float dhdr = -2.0 * d / w * amp;

    vec2 dir = delta / (dist + 1e-5);
    dir.x   /= u_canA;

    offset += dir * dhdr * u_dist;
  }

  vec2 uv0 = v_uv + offset;
  float r = texture(u_bg, coverUV(uv0 + offset * u_ca)).r;
  float g = texture(u_bg, coverUV(uv0)).g;
  float b = texture(u_bg, coverUV(uv0 - offset * u_ca)).b;

  fc = vec4(r, g, b, 1.0);
}`;

interface Ripple { x: number; y: number; birth: number }

export default function WaterEffect({ imageUrl }: { imageUrl: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ripplesRef = useRef<Ripple[]>([]);
  const isDownRef  = useRef(false);
  const prevRef    = useRef<{ x: number; y: number } | null>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2") as WebGL2RenderingContext | null;
    if (!gl) { console.warn("WaterEffect: WebGL2 unavailable"); return; }

    const resize = () => {
      const w = canvas.clientWidth  || canvas.parentElement?.clientWidth  || window.innerWidth;
      const h = canvas.clientHeight || canvas.parentElement?.clientHeight || window.innerHeight;
      const dpr = Math.min(devicePixelRatio, 2);
      canvas.width  = w * dpr;
      canvas.height = h * dpr;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const firstRaf = requestAnimationFrame(resize);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        console.error("shader:", gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 8, 0);

    const U = (n: string) => gl.getUniformLocation(prog, n);
    const u = {
      bg: U("u_bg"), time: U("u_time"), imgA: U("u_imgA"), canA: U("u_canA"),
      dist: U("u_dist"), ca: U("u_ca"), count: U("u_count"),
      centers: Array.from({ length: MAX_RIPPLES }, (_, i) => U(`u_centers[${i}]`)),
      births:  Array.from({ length: MAX_RIPPLES }, (_, i) => U(`u_births[${i}]`)),
    };

    const bgTex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, bgTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([20, 15, 10, 255]));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p =>
      gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(p =>
      gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR));

    let imgAspect = 1.777;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgAspect = img.width / img.height;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bgTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p =>
        gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
      [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(p =>
        gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR));
    };
    img.src = imageUrl;

    const toUV = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width,
        y: 1 - (e.clientY - r.top) / r.height,
      };
    };

    const addRipple = (x: number, y: number) => {
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      ripplesRef.current.push({ x, y, birth: performance.now() / 1000 });
      if (ripplesRef.current.length > MAX_RIPPLES)
        ripplesRef.current.shift();
    };

    const onDown = (e: MouseEvent) => {
      isDownRef.current = true;
      prevRef.current = null;
      const { x, y } = toUV(e);
      pointerRef.current = { x, y };
      addRipple(x, y);
    };
    const onMove = (e: MouseEvent) => {
      const { x, y } = toUV(e);
      pointerRef.current = { x, y };
      if (!isDownRef.current) return;
      const prev = prevRef.current;
      if (!prev || Math.hypot(x - prev.x, y - prev.y) > 0.018) {
        addRipple(x, y);
        prevRef.current = { x, y };
      }
    };
    const onUp = () => { isDownRef.current = false; prevRef.current = null; };

    window.addEventListener("mousedown", onDown);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup",   onUp);

    const ambientTimer = window.setInterval(() => {
      const pointer = pointerRef.current;
      if (pointer) addRipple(pointer.x, pointer.y);
    }, AMBIENT_RIPPLE_MS);

    let rafId: number;

    const render = () => {
      const now = performance.now() / 1000;

      ripplesRef.current = ripplesRef.current.filter(r => now - r.birth < RIPPLE_LIFETIME);

      gl.useProgram(prog);
      gl.uniform1i(u.bg, 0);
      gl.uniform1f(u.time, now);
      gl.uniform1f(u.imgA, imgAspect);
      gl.uniform1f(u.canA, canvas.width / (canvas.height || 1));
      gl.uniform1f(u.dist, 0.012);
      gl.uniform1f(u.ca,   0.4);
      gl.uniform1i(u.count, ripplesRef.current.length);

      ripplesRef.current.forEach((r, i) => {
        gl.uniform2f(u.centers[i], r.x, r.y);
        gl.uniform1f(u.births[i],  r.birth);
      });

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafId = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(firstRaf);
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup",   onUp);
      window.clearInterval(ambientTimer);
      gl.deleteProgram(prog);
      gl.deleteTexture(bgTex);
      gl.deleteBuffer(buf);
    };
  }, [imageUrl]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: "100%", height: "100%", display: "block" }}
    />
  );
}

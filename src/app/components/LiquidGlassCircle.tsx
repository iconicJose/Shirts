import { useEffect, useRef } from "react";

interface Props {
  backgroundUrl: string;
  width?: number;
  height?: number;
  radius?: number;
  canvasRef?: React.MutableRefObject<HTMLCanvasElement | null>;
  children?: React.ReactNode;
}

const VERT = `
  attribute vec2 a_position;
  attribute vec2 a_texCoord;
  varying vec2 v_uv;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_uv = a_texCoord;
  }
`;

const FRAG = `
  precision highp float;

  uniform float u_time;
  uniform vec2  u_resolution;
  uniform vec2  u_mouse;
  uniform sampler2D u_texture;
  uniform float u_distortion;
  uniform float u_blur;
  uniform float u_chromaticAberration;
  uniform float u_cornerRadius;
  uniform float u_tintR;
  uniform float u_tintG;
  uniform float u_tintB;
  uniform float u_saturation;
  uniform float u_imageAspect;
  uniform float u_canvasAspect;

  varying vec2 v_uv;

  vec2 coverUV(vec2 uv) {
    vec2 out_uv = uv;
    if (u_imageAspect > u_canvasAspect) {
      float s = u_canvasAspect / u_imageAspect;
      out_uv.x = (uv.x - 0.5) * s + 0.5;
    } else {
      float s = u_imageAspect / u_canvasAspect;
      out_uv.y = (uv.y - 0.5) * s + 0.5;
    }
    return out_uv;
  }

  float roundedBoxSDF(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  vec2 toCentered(vec2 uv) {
    vec2 p = uv - 0.5;
    p.x *= u_canvasAspect;
    return p;
  }

  float shapeSDF(vec2 uv) {
    vec2 p = toCentered(uv);
    float pad = 0.045;
    vec2  b   = vec2(0.5 * u_canvasAspect - pad, 0.5 - pad);
    float r   = min(u_cornerRadius, min(b.x, b.y));
    return roundedBoxSDF(p, b, r);
  }

  vec3 saturate(vec3 c, float f) {
    float g = dot(c, vec3(0.299, 0.587, 0.114));
    return mix(vec3(g), c, f);
  }

  vec3 sampleBlurred(vec2 uv, float amt) {
    vec3 sum = texture2D(u_texture, coverUV(uv)).rgb;
    if (amt <= 0.0) return sum;
    float r = amt * 0.012;
    sum += texture2D(u_texture, coverUV(uv + vec2( r,  0.0))).rgb;
    sum += texture2D(u_texture, coverUV(uv + vec2(-r,  0.0))).rgb;
    sum += texture2D(u_texture, coverUV(uv + vec2( 0.0,  r))).rgb;
    sum += texture2D(u_texture, coverUV(uv + vec2( 0.0, -r))).rgb;
    sum += texture2D(u_texture, coverUV(uv + vec2( r,  r) * 0.707)).rgb;
    sum += texture2D(u_texture, coverUV(uv + vec2(-r,  r) * 0.707)).rgb;
    sum += texture2D(u_texture, coverUV(uv + vec2( r, -r) * 0.707)).rgb;
    sum += texture2D(u_texture, coverUV(uv + vec2(-r, -r) * 0.707)).rgb;
    return sum / 9.0;
  }

  void main() {
    vec2 uv = v_uv;

    float sdf = shapeSDF(uv);

    if (sdf > 0.0) {
      discard;
    }

    float e = 1.0 / u_resolution.y;
    vec2 grad = normalize(vec2(
      shapeSDF(uv + vec2(e, 0.0)) - shapeSDF(uv - vec2(e, 0.0)),
      shapeSDF(uv + vec2(0.0, e)) - shapeSDF(uv - vec2(0.0, e))
    ) + vec2(1e-6));

    float edgeBand = 0.14;
    float rim  = 1.0 - clamp(-sdf / edgeBand, 0.0, 1.0);

    vec2 refractOffset = grad * pow(rim, 3.0) * u_distortion * 0.14;
    vec2 sampleUV = uv + refractOffset;

    float blurAmt = u_blur * (0.4 + 0.6 * rim);

    vec3 col;
    if (u_chromaticAberration > 0.0) {
      vec2 ca = grad * u_chromaticAberration * 0.010 * pow(rim, 2.0);
      col.r = sampleBlurred(sampleUV + ca, blurAmt).r;
      col.g = sampleBlurred(sampleUV,      blurAmt).g;
      col.b = sampleBlurred(sampleUV - ca, blurAmt).b;
    } else {
      col = sampleBlurred(sampleUV, blurAmt);
    }

    col = saturate(col, u_saturation);
    col *= vec3(u_tintR, u_tintG, u_tintB);

    float spec = clamp(dot(grad, normalize(vec2(-0.6, 0.8))), 0.0, 1.0);
    col += pow(spec, 2.5) * pow(rim, 1.5) * 0.35;

    float shade = clamp(dot(grad, normalize(vec2(0.6, -0.8))), 0.0, 1.0);
    col -= pow(shade, 3.0) * pow(rim, 2.0) * 0.10;

    float aa = 1.5 / u_resolution.x;
    float alpha = smoothstep(0.0, -aa, sdf);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
  }
`;

export default function LiquidGlassCircle({
  backgroundUrl,
  width = 220,
  height = 64,
  radius = 20,
  canvasRef: externalRef,
  children,
}: Props) {
  const localRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0.5, y: 0.5 });

  useEffect(() => {
    const canvas = localRef.current;
    if (!canvas) return;
    if (externalRef) externalRef.current = canvas;

    const gl = canvas.getContext("webgl", {
      preserveDrawingBuffer: true,
      alpha: true,
      premultipliedAlpha: false,
    }) as WebGLRenderingContext | null;
    if (!gl) return;

    const dpr = Math.min(window.devicePixelRatio, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
      }
      return s;
    };

    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const verts = new Float32Array([
      -1, -1, 0, 1,
       1, -1, 1, 1,
      -1,  1, 0, 0,
       1,  1, 1, 0,
    ]);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, "a_position");
    const aTex = gl.getAttribLocation(prog, "a_texCoord");
    gl.enableVertexAttribArray(aPos);
    gl.enableVertexAttribArray(aTex);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 16, 0);
    gl.vertexAttribPointer(aTex, 2, gl.FLOAT, false, 16, 8);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const U = (n: string) => gl.getUniformLocation(prog, n);
    const uni = {
      time: U("u_time"),
      res: U("u_resolution"),
      mouse: U("u_mouse"),
      tex: U("u_texture"),
      distortion: U("u_distortion"),
      blur: U("u_blur"),
      ca: U("u_chromaticAberration"),
      corner: U("u_cornerRadius"),
      tintR: U("u_tintR"),
      tintG: U("u_tintG"),
      tintB: U("u_tintB"),
      sat: U("u_saturation"),
      imgA: U("u_imageAspect"),
      canA: U("u_canvasAspect"),
    };

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([230, 230, 230, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let imageAspect = 1;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imageAspect = img.width / img.height;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    };
    img.src = backgroundUrl;

    const onMove = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      mouseRef.current = {
        x: (e.clientX - r.left) / r.width,
        y: 1 - (e.clientY - r.top) / r.height,
      };
    };
    window.addEventListener("mousemove", onMove);

    let animId: number;
    const t0 = performance.now();
    const render = () => {
      gl.useProgram(prog);
      gl.uniform1f(uni.time, (performance.now() - t0) / 1000);
      gl.uniform2f(uni.res, canvas.width, canvas.height);
      gl.uniform2f(uni.mouse, mouseRef.current.x, mouseRef.current.y);
      gl.uniform1i(uni.tex, 0);
      gl.uniform1f(uni.distortion, 1.6);
      gl.uniform1f(uni.blur, 1.4);
      gl.uniform1f(uni.ca, 1.4);
      gl.uniform1f(uni.corner, radius / height);
      gl.uniform1f(uni.tintR, 1.0);
      gl.uniform1f(uni.tintG, 1.0);
      gl.uniform1f(uni.tintB, 1.0);
      gl.uniform1f(uni.sat, 1.05);
      gl.uniform1f(uni.imgA, imageAspect);
      gl.uniform1f(uni.canA, width / height);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      animId = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("mousemove", onMove);
      gl.deleteProgram(prog);
    };
  }, [backgroundUrl, width, height, radius, externalRef]);

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width, height }}
    >
      <canvas
        ref={localRef}
        style={{
          width,
          height,
          borderRadius: radius,
          display: "block",
          boxShadow: "0 12px 32px rgba(0,0,0,0.32), inset 0 0 0 1px rgba(255,255,255,0.12)",
        }}
      />
      {children && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {children}
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useRef } from "react";

const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_resolution;
uniform sampler2D u_field;

vec3 evalCrimsonWaves(vec2 uv, float phaseShift, float softness) {
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  float x = uv.x * 3.4;
  float t = u_time + phaseShift;

  // Base near-black #0A0A0C
  vec3 base = vec3(0.039, 0.039, 0.047);

  // Subtle deep blood ambient undertone (#450A0A)
  float ambient = smoothstep(1.15, 0.0, length((uv - vec2(0.32, 0.5)) * vec2(aspect * 0.55, 1.0)));
  vec3 col = base + vec3(0.11, 0.012, 0.024) * ambient;

  // 4 layered slow organic harmonic ribbons
  float sharp = mix(24.0, 9.5, softness);

  float w1 = 0.50 + 0.14 * sin(x * 1.15 - t * 0.85) + 0.06 * cos(x * 2.3 + t * 0.55);
  float d1 = abs(uv.y - w1);
  float r1 = pow(1.0 / (1.0 + d1 * sharp), 1.9);

  float w2 = 0.46 + 0.17 * sin(x * 0.92 + t * 0.68 + 1.4) + 0.05 * sin(x * 2.8 - t * 0.45);
  float d2 = abs(uv.y - w2);
  float r2 = pow(1.0 / (1.0 + d2 * (sharp * 0.82)), 1.75);

  float w3 = 0.55 + 0.12 * cos(x * 1.45 - t * 0.95 + 2.6) + 0.04 * sin(x * 3.2 + t * 0.7);
  float d3 = abs(uv.y - w3);
  float r3 = pow(1.0 / (1.0 + d3 * (sharp * 1.15)), 2.1);

  float w4 = 0.42 + 0.20 * sin(x * 0.75 - t * 0.52 + 4.1);
  float d4 = abs(uv.y - w4);
  float r4 = pow(1.0 / (1.0 + d4 * (sharp * 0.55)), 1.5);

  // Crimson / Scarlet / Rose glow palette (#E11D48, #DC2626, #FB7185, #7F1D1D)
  vec3 crimson = vec3(0.882, 0.114, 0.282);
  vec3 scarlet = vec3(0.863, 0.149, 0.149);
  vec3 roseGlow = vec3(0.984, 0.443, 0.522);
  vec3 deepRed = vec3(0.498, 0.114, 0.114);

  col += crimson * r1 * 0.52;
  col += scarlet * r2 * 0.36;
  col += roseGlow * r3 * 0.28;
  col += deepRed * r4 * 0.34;

  // Soft edge vignette so content stays ultra-legible
  float vig = smoothstep(0.0, 0.18, uv.x) * smoothstep(1.0, 0.78, uv.y) * smoothstep(0.0, 0.14, uv.y);
  col = mix(base, col, 0.35 + 0.65 * vig);

  return col;
}

void main() {
  vec4 f = texture2D(u_field, v_uv);
  float sinP = f.r * 2.0 - 1.0;
  float cosP = f.g * 2.0 - 1.0;
  float localPhase = atan(sinP, cosP);
  float localBlur = f.b;

  vec3 color;
  if (localBlur > 0.015) {
    // Localized multi-tap Vogel disk blur ONLY around cursor influence
    vec3 acc = vec3(0.0);
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    float radius = localBlur * 0.042;
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      float r = sqrt((fi + 0.5) / 9.0) * radius;
      float theta = fi * 2.3999632;
      vec2 offset = vec2(cos(theta) / aspect, sin(theta)) * r;
      vec4 sf = texture2D(u_field, clamp(v_uv + offset, 0.0, 1.0));
      float sp = atan(sf.r * 2.0 - 1.0, sf.g * 2.0 - 1.0);
      acc += evalCrimsonWaves(v_uv + offset, sp, localBlur);
    }
    color = acc / 9.0;
    // Subtle frosted ambient lift in blurred region
    color += vec3(0.882, 0.114, 0.282) * (localBlur * 0.055);
  } else {
    color = evalCrimsonWaves(v_uv, localPhase, 0.0);
  }

  gl_FragColor = vec4(color, 1.0);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function InteractiveWaveCanvas({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: true,
      premultipliedAlpha: false,
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    // Fullscreen quad
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const timeLoc = gl.getUniformLocation(program, "u_time");
    const resLoc = gl.getUniformLocation(program, "u_resolution");
    const fieldLoc = gl.getUniformLocation(program, "u_field");

    // 32x16 localized phase & blur field texture
    const GRID_W = 32;
    const GRID_H = 16;
    const phaseField = new Float32Array(GRID_W * GRID_H);
    const blurField = new Float32Array(GRID_W * GRID_H);
    const texBytes = new Uint8Array(GRID_W * GRID_H * 4);

    for (let i = 0; i < GRID_W * GRID_H; i++) {
      texBytes[i * 4 + 0] = 128; // sin(0) = 0 -> 128
      texBytes[i * 4 + 1] = 255; // cos(0) = 1 -> 255
      texBytes[i * 4 + 2] = 0;   // blur = 0
      texBytes[i * 4 + 3] = 255;
    }

    const fieldTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fieldTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      GRID_W,
      GRID_H,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      texBytes
    );
    gl.uniform1i(fieldLoc, 0);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Track pointer relative to parent Spotlight container as well
    const targetEl = canvas.parentElement ?? canvas;
    let pointerActive = false;
    let targetX = 0.5;
    let targetY = 0.5;
    let smoothX = 0.5;
    let smoothY = 0.5;

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetX = (e.clientX - rect.left) / rect.width;
      targetY = 1.0 - (e.clientY - rect.top) / rect.height; // WebGL UV y=0 bottom
      if (!pointerActive) {
        smoothX = targetX;
        smoothY = targetY;
      }
      pointerActive = true;
    };

    const onPointerLeave = () => {
      pointerActive = false;
    };

    targetEl.addEventListener("pointermove", onPointerMove);
    targetEl.addEventListener("pointerleave", onPointerLeave);

    let rafId = 0;
    let baseTime = 0;
    let lastTs = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      // Very calm, slow base motion
      if (!prefersReduced) {
        baseTime += dt * 0.34;
      }

      smoothX += (targetX - smoothX) * Math.min(1, dt * 12);
      smoothY += (targetY - smoothY) * Math.min(1, dt * 12);

      const aspect = canvas.width / Math.max(1, canvas.height);

      for (let gy = 0; gy < GRID_H; gy++) {
        const cy = (gy + 0.5) / GRID_H;
        for (let gx = 0; gx < GRID_W; gx++) {
          const cx = (gx + 0.5) / GRID_W;
          const idx = gy * GRID_W + gx;

          let targetBlur = 0;
          if (pointerActive && !prefersReduced) {
            const dx = (cx - smoothX) * aspect * 0.62;
            const dy = cy - smoothY;
            const distSq = dx * dx + dy * dy;
            // Localized radius around cursor (~17% height)
            targetBlur = Math.exp(-distSq / (2 * 0.175 * 0.175));
            if (targetBlur < 0.01) targetBlur = 0;
          }

          const current = blurField[idx];
          if (targetBlur > current) {
            // Smooth swell on hover
            blurField[idx] = current + (targetBlur - current) * Math.min(1, dt * 7.5);
          } else {
            // Smooth organic decay when cursor leaves area
            blurField[idx] = current + (targetBlur - current) * Math.min(1, dt * 2.2);
          }

          // Local wave acceleration strictly proportional to local cursor field
          if (blurField[idx] > 0.002 && !prefersReduced) {
            phaseField[idx] = (phaseField[idx] + dt * blurField[idx] * 2.55) % (Math.PI * 2);
          }

          const p = phaseField[idx];
          const off = idx * 4;
          texBytes[off + 0] = Math.round((Math.sin(p) * 0.5 + 0.5) * 255);
          texBytes[off + 1] = Math.round((Math.cos(p) * 0.5 + 0.5) * 255);
          texBytes[off + 2] = Math.round(Math.min(1, Math.max(0, blurField[idx])) * 255);
        }
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fieldTex);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        GRID_W,
        GRID_H,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        texBytes
      );

      gl.uniform1f(timeLoc, baseTime);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      targetEl.removeEventListener("pointermove", onPointerMove);
      targetEl.removeEventListener("pointerleave", onPointerLeave);
      gl.deleteTexture(fieldTex);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`w-full h-full block ${className}`}
    />
  );
}

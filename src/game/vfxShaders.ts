import * as THREE from 'three';

/**
 * Lightweight additive GLSL ShaderMaterials for Rim Rattle visual effects:
 * - Glowing multi-layer shot trail ribbons (luminous core + neon bloom halo)
 * - Procedural starburst shockwaves (blocks, steals, greens, dunks, posterizers, abilities)
 * - Swirling plasma vortex / supernova disk (hoop finishing effects)
 * - Rising energy aura around players during signature abilities and dunks
 */

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export function createGlowingTrailMaterial(isCore: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: isCore ? 1.55 : 1.35 },
      uIsCore: { value: isCore ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        vUv = uv;
        vColor = color;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uIsCore;
      varying vec2 vUv;
      varying vec3 vColor;

      void main() {
        // vUv.x = 0 at ball head, 1 at tail tip; vUv.y = 0..1 across ribbon width
        float crossDist = abs(vUv.y - 0.5) * 2.0;
        float tailFade = pow(clamp(1.0 - vUv.x, 0.0, 1.0), uIsCore > 0.5 ? 0.85 : 0.65);

        // Smooth neon bloom falloff across ribbon width
        float falloff = uIsCore > 0.5 ? 5.2 : 2.5;
        float glow = exp(-crossDist * crossDist * falloff);
        float edgeMask = smoothstep(1.0, 0.12, crossDist);

        // Energy shimmer streaming from ball toward tail
        float pulse = 0.86 + 0.18 * sin(vUv.x * 18.0 - uTime * 26.0);
        float hotSpine = exp(-crossDist * crossDist * 14.0);

        vec3 baseCol = vColor * uIntensity * pulse;
        vec3 col = uIsCore > 0.5
          ? mix(baseCol, vec3(1.0, 1.0, 1.0), clamp(hotSpine * 0.78 + (1.0 - vUv.x) * 0.22, 0.0, 0.92))
          : mix(baseCol, vec3(1.0), hotSpine * 0.35);

        float alpha = glow * edgeMask * tailFade * (uIsCore > 0.5 ? 0.96 : 0.78);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

export function createShockwaveBurstMaterial(
  colorA: number,
  colorB: number,
  spikes = 14.0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uSpikes: { value: spikes },
      uIntensity: { value: 1.0 },
    },
    vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uSpikes;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float prog = clamp(uProgress, 0.0, 1.0);
        float fade = pow(max(0.0, 1.0 - prog), 1.35);

        float ringRadius1 = 0.14 + prog * 0.82;
        float ring1 = smoothstep(0.11, 0.0, abs(r - ringRadius1));

        float ringRadius2 = 0.06 + prog * 0.62;
        float ring2 = smoothstep(0.075, 0.0, abs(r - ringRadius2)) * 0.8;

        float rayWave = pow(abs(cos(angle * uSpikes * 0.5 + uTime * 3.5)), 5.0);
        float rayReach = (0.32 + rayWave * 0.66) * (0.45 + prog * 0.65);
        float rays = smoothstep(rayReach, rayReach * 0.25, r) * (0.4 + rayWave * 0.9);

        float coreFlash = exp(-r * 8.5) * pow(max(0.0, 1.0 - prog * 1.8), 2.0) * 0.72;
        float centerCut = smoothstep(0.08, 0.34, r);

        float energy = (ring1 * 1.15 + ring2 * 0.85 + rays * 0.78 * centerCut + coreFlash) * fade * uIntensity;
        vec3 col = mix(uColorB, uColorA, clamp(ring1 + rays * 0.5, 0.0, 1.0));
        col += vec3(1.0) * (coreFlash * 0.35 + ring1 * 0.22);

        float alpha = clamp(energy, 0.0, 0.9) * smoothstep(1.0, 0.72, r);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.1, alpha);
      }
    `,
  });
}

export function createVortexPlasmaMaterial(
  colorCore: number,
  colorEdge: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uColorCore: { value: new THREE.Color(colorCore) },
      uColorEdge: { value: new THREE.Color(colorEdge) },
      uSwirl: { value: 5.5 },
      uArms: { value: 6.0 },
    },
    vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform float uTime;
      uniform vec3 uColorCore;
      uniform vec3 uColorEdge;
      uniform float uSwirl;
      uniform float uArms;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float prog = clamp(uProgress, 0.0, 1.0);
        float env = sin(prog * 3.14159265);

        float spiral = sin(angle * uArms + r * uSwirl - uTime * 8.5);
        float spiral2 = cos(angle * (uArms * 0.5) - r * (uSwirl * 1.3) + uTime * 6.0);
        float strands = smoothstep(-0.15, 0.92, spiral * 0.65 + spiral2 * 0.35);

        float corona = smoothstep(0.16, 0.0, abs(r - (0.38 + sin(uTime * 9.0) * 0.05)));
        float radialMask = smoothstep(1.0, 0.18, r) * smoothstep(0.05, 0.24, r);
        float coreGlow = exp(-r * 3.8) * 1.1;

        vec3 col = mix(uColorEdge, uColorCore, clamp(coreGlow + strands * 0.55, 0.0, 1.0));
        col += vec3(1.0) * (corona * 0.45 + coreGlow * 0.35);

        float alpha = (strands * radialMask * 0.85 + corona * 0.75 + coreGlow * 0.55) * env;
        alpha = clamp(alpha, 0.0, 0.95);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.2, alpha);
      }
    `,
  });
}

export function createPlayerAuraMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uColorA: { value: new THREE.Color(0x38bdf8) },
      uColorB: { value: new THREE.Color(0xfacc15) },
    },
    vertexShader: QUAD_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        if (uIntensity <= 0.01) discard;
        vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
        float dx = abs(p.x);

        float flameWave = sin(p.y * 12.0 - uTime * 14.0 + dx * 6.0) * 0.14
                        + cos(p.y * 20.0 - uTime * 19.0 - dx * 9.0) * 0.08;
        float envelope = (1.0 - p.y * 0.78) * (0.72 + flameWave);
        float bodyMask = smoothstep(envelope, envelope * 0.18, dx);

        float edgeHighlight = smoothstep(0.12, 0.58, dx) * bodyMask;
        float sparks = pow(max(0.0, sin(p.y * 28.0 - uTime * 24.0 + p.x * 11.0)), 6.0) * bodyMask;

        float verticalFade = smoothstep(0.0, 0.16, p.y) * smoothstep(1.0, 0.35, p.y);
        vec3 col = mix(uColorB, uColorA, clamp(p.y * 0.8 + edgeHighlight * 0.5, 0.0, 1.0));
        col += vec3(1.0) * sparks * 0.75;

        float alpha = (edgeHighlight * 0.82 + bodyMask * 0.28 + sparks * 0.65) * verticalFade * uIntensity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.25, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

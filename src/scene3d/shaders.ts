import * as THREE from 'three';

export interface SkyMoodParams {
  zenithColor: number;
  horizonColor: number;
  groundColor: number;
  sunColor: number;
  sunDir: [number, number, number];
  sunSize: number;
  starIntensity: number;
}

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  uniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uGround: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunSize: { value: number };
    uStarIntensity: { value: number };
    uTime: { value: number };
  };
}

/**
 * Physical atmospheric Rayleigh/Mie sky dome with sun/moon disc, horizon scattering,
 * twinkling starfield, and smooth per-chapter mood lerping.
 */
export function buildSkyDome(): SkyDomeRig {
  const uniforms = {
    uZenith: { value: new THREE.Color(0x0b1630) },
    uHorizon: { value: new THREE.Color(0xd98e54) },
    uGround: { value: new THREE.Color(0x181c28) },
    uSunColor: { value: new THREE.Color(0xffdfa8) },
    uSunDir: { value: new THREE.Vector3(-0.45, 0.14, -0.88).normalize() },
    uSunSize: { value: 0.996 },
    uStarIntensity: { value: 0.35 },
    uTime: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uSunSize;
      uniform float uStarIntensity;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;

        // Rayleigh vertical atmospheric gradient
        float skyFactor = pow(max(h, 0.0), 0.52);
        vec3 col = mix(uHorizon, uZenith, skyFactor);

        // Subtle natural atmospheric horizon haze band (no washed-out glow)
        float band = exp(-abs(h) * 10.0);
        col += uHorizon * band * 0.08;

        // Subtle lower hemisphere bounce for realistic aerial lighting
        if (h < 0.0) {
          float gf = clamp(-h * 3.8, 0.0, 1.0);
          col = mix(uHorizon * 0.68, uGround, gf);
        }

        // Soft controlled Mie sunlight scatter & natural sun/moon disc (zero lens glare blowout)
        float sunDot = dot(dir, normalize(uSunDir));
        float mieWide = pow(max(sunDot, 0.0), 8.0) * 0.14;
        float mieTight = pow(max(sunDot, 0.0), 64.0) * 0.22;
        float disc = smoothstep(uSunSize - 0.0022, uSunSize + 0.0012, sunDot);
        float horizonMask = smoothstep(-0.06, 0.1, h);
        col += uSunColor * (mieWide + mieTight) * horizonMask;
        col = mix(col, uSunColor * 1.15, disc * horizonMask);

        // Crisp procedural night starfield above horizon
        if (uStarIntensity > 0.01 && h > 0.04) {
          vec3 grid = floor(dir * 260.0);
          float rnd = hash31(grid);
          if (rnd > 0.9945) {
            float twinkle = 0.65 + 0.35 * sin(uTime * (1.8 + rnd * 3.0) + rnd * 90.0);
            float brightness = smoothstep(0.9945, 0.9999, rnd) * twinkle * smoothstep(0.04, 0.28, h);
            vec3 starTint = mix(vec3(0.82, 0.9, 1.0), vec3(1.0, 0.92, 0.76), fract(rnd * 71.3));
            col += starTint * brightness * uStarIntensity * 1.4;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(720, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

export interface WaterRig {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uDeepColor: { value: THREE.Color };
    uSkyColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
  };
}

/**
 * Animated reflective Fresnel water surface (Dubai Creek / Lake Michigan)
 * with multi-octave normal waves and sparkling sun/city glints.
 */
export function buildWaterPlane(
  width: number,
  depth: number,
  deepHex: number,
  skyHex: number,
  sunHex: number,
): WaterRig {
  const uniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(deepHex) },
    uSkyColor: { value: new THREE.Color(skyHex) },
    uSunColor: { value: new THREE.Color(sunHex) },
    uSunDir: { value: new THREE.Vector3(0.2, 0.22, -0.95).normalize() },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.x * 0.08 + uTime * 1.2) * 0.14 + cos(p.y * 0.12 + uTime * 0.9) * 0.09;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float wave(vec2 p) {
        float w = sin(p.x * 0.45 + uTime * 1.4) * cos(p.y * 0.35 - uTime * 0.9);
        w += sin(p.x * 1.15 - p.y * 0.8 + uTime * 2.1) * 0.42;
        w += cos(p.x * 2.4 + p.y * 1.9 + uTime * 2.6) * 0.18;
        return w;
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.36;
        float e = 0.08;
        float h = wave(p);
        float hx = wave(p + vec2(e, 0.0));
        float hz = wave(p + vec2(0.0, e));
        vec3 n = normalize(vec3(h - hx, 0.55, h - hz));

        vec3 v = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(v, n), 0.0), 4.0);
        vec3 base = mix(uDeepColor, uSkyColor, clamp(fresnel * 1.15 + 0.08, 0.0, 0.92));

        // Specular sun/skyline glints
        vec3 halfVec = normalize(normalize(uSunDir) + v);
        float spec = pow(max(dot(n, halfVec), 0.0), 96.0);
        // Distant shimmer reflections from city skyline
        float shimmer = pow(max(sin(vWorldPos.x * 0.25 + h * 1.6), 0.0), 10.0) * 0.14;
        vec3 col = base + uSunColor * (spec * 1.65 + shimmer * fresnel);

        // Edge shoreline softening
        float fade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        col = mix(uDeepColor * 0.65, col, fade);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth, 64, 16), mat);
  mesh.rotation.x = -Math.PI / 2;
  return { mesh, uniforms };
}

/**
 * Subtle cinema post-processing shader pass:
 * ACES-compatible contrast lift, cool-shadow / warm-highlight film split tone,
 * soft anamorphic vignette, micro film grain, and dynamic radial speed sensation.
 */
export const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uSpeedBlur: { value: 0 },
    uVignette: { value: 0.16 },
    uContrast: { value: 1.03 },
    uSaturation: { value: 1.02 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uSpeedBlur;
    uniform float uVignette;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);

      // Subtle radial speed motion blur during high-speed takeoff roll & climb
      vec3 col = vec3(0.0);
      if (uSpeedBlur > 0.002) {
        vec2 dir = center * uSpeedBlur * 0.012 * smoothstep(0.18, 0.72, dist);
        col += texture2D(tDiffuse, vUv).rgb * 0.4;
        col += texture2D(tDiffuse, vUv - dir).rgb * 0.28;
        col += texture2D(tDiffuse, vUv - dir * 2.0).rgb * 0.19;
        col += texture2D(tDiffuse, vUv - dir * 3.0).rgb * 0.13;
      } else {
        col = texture2D(tDiffuse, vUv).rgb;
      }

      // Film split-toning: crisp cinematic teal/blue shadows, warm amber highlights
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.95, 0.99, 1.06);
      vec3 highlightTint = vec3(1.04, 1.01, 0.94);
      col *= mix(shadowTint, highlightTint, smoothstep(0.18, 0.85, luma));

      // Gentle contrast & saturation polish
      col = mix(vec3(luma), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      col = max(col, vec3(0.0));

      // Subtle optical vignette
      float vig = 1.0 - smoothstep(0.46, 0.96, dist) * uVignette;
      col *= vig;

      // Subtle cinema grain (barely perceptible, avoids banding)
      float grain = (rand(vUv + fract(uTime * 0.37)) - 0.5) * 0.005;
      col += grain;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

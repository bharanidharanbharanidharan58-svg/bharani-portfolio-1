import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { getScrollOverlayProgress, useSitePointer } from "../lib/siteMotion";

const fullscreenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

const lensFlareFragment = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform vec2 uResolution;
  uniform float uEnabled;
  uniform float uIntensity;
  uniform float uThreshold;
  uniform float uStreakScale;
  uniform float uHotspotPower;
  uniform float uGate;
  uniform float uStarRays;
  uniform vec3 uTailColor;
  varying vec2 vUv;

  float luma(vec3 color) { return dot(color, vec3(0.2126, 0.7152, 0.0722)); }
  float brightMask(float luminance) {
    float value = max(luminance - uThreshold, 0.0) / max(1.0 - uThreshold, 1e-5);
    value = clamp(value, 0.0, 1.0);
    value = value * value * (3.0 - 2.0 * value);
    float hotspotPower = max(uHotspotPower, 1.0);
    if (hotspotPower > 1.01) value = pow(value, hotspotPower);
    float gate = clamp(uGate, 0.0, 1.0);
    float gateMask = clamp((value - gate) / max(1.0 - gate, 1e-5), 0.0, 1.0);
    return value * gateMask;
  }
  vec3 sampleBright(vec2 uv) {
    vec3 color = texture2D(tDiffuse, uv).rgb;
    return color * brightMask(luma(color));
  }
  vec3 streak(vec2 directionPx) {
    vec3 accumulated = vec3(0.0);
    vec2 pixel = floor(vUv * uResolution);
    float hash = fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
    float phase = step(0.5, hash) * 0.5;
    for (int index = 1; index <= 8; index++) {
      float distancePx = float(index) * 1.5 + phase;
      float weight = 1.0 / (1.0 + distancePx * 0.22);
      weight *= weight;
      float t = clamp(distancePx / 8.0, 0.0, 1.0);
      vec3 ramp = mix(vec3(1.0), uTailColor, pow(t, 0.5));
      vec2 offset = directionPx * distancePx;
      accumulated += sampleBright(vUv + offset) * (weight * ramp);
      accumulated += sampleBright(vUv - offset) * (weight * ramp);
    }
    return accumulated;
  }
  void main() {
    vec3 flare = vec3(0.0);
    if (uEnabled >= 0.5 && uIntensity > 0.0001) {
      vec3 base = texture2D(tDiffuse, vUv).rgb;
      vec2 px = (1.0 / max(uResolution, vec2(1.0))) * uStreakScale;
      flare += base * brightMask(luma(base)) * 1.2;
      if (uStarRays >= 7.5) {
        flare += streak(vec2(px.x, 0.0));
        flare += streak(vec2(0.0, px.y));
        const float c45 = 0.70710678;
        flare += streak(vec2(px.x * c45, px.y * c45));
        flare += streak(vec2(px.x * c45, -px.y * c45));
      } else if (uStarRays >= 5.5) {
        flare += streak(vec2(0.0, px.y));
        const float c30 = 0.8660254;
        const float s30 = 0.5;
        flare += streak(vec2(px.x * c30, px.y * s30));
        flare += streak(vec2(px.x * c30, -px.y * s30));
      } else {
        flare += streak(vec2(px.x, 0.0));
        flare += streak(vec2(0.0, px.y));
      }
    }
    gl_FragColor = vec4(flare * (uIntensity * 0.75), 1.0);
  }
`;

const lensCompositeFragment = /* glsl */ `
  uniform sampler2D tBase;
  uniform sampler2D tFlare;
  varying vec2 vUv;
  void main() {
    gl_FragColor = vec4(texture2D(tBase, vUv).rgb + texture2D(tFlare, vUv).rgb, 1.0);
  }
`;

const copyFragment = /* glsl */ `
  uniform sampler2D tDiffuse;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(tDiffuse, vUv);
    #include <colorspace_fragment>
  }
`;

const curlFragment = /* glsl */ `
  uniform sampler2D uVelocity;
  uniform vec2 uTexelSize;
  varying vec2 vUv;
  void main() {
    float left = texture2D(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).y;
    float right = texture2D(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).y;
    float top = texture2D(uVelocity, vUv + vec2(0.0, uTexelSize.y)).x;
    float bottom = texture2D(uVelocity, vUv - vec2(0.0, uTexelSize.y)).x;
    gl_FragColor = vec4(0.5 * (right - left - top + bottom), 0.0, 0.0, 1.0);
  }
`;

const vorticityFragment = /* glsl */ `
  uniform sampler2D uVelocity;
  uniform sampler2D uCurl;
  uniform vec2 uTexelSize;
  uniform vec2 uResolution;
  uniform vec2 uPointer;
  uniform vec2 uPointerDelta;
  uniform float uCurlStrength;
  uniform float uSplatRadius;
  uniform float uSplatForce;
  varying vec2 vUv;
  void main() {
    float left = abs(texture2D(uCurl, vUv - vec2(uTexelSize.x, 0.0)).x);
    float right = abs(texture2D(uCurl, vUv + vec2(uTexelSize.x, 0.0)).x);
    float top = abs(texture2D(uCurl, vUv + vec2(0.0, uTexelSize.y)).x);
    float bottom = abs(texture2D(uCurl, vUv - vec2(0.0, uTexelSize.y)).x);
    float center = texture2D(uCurl, vUv).x;
    vec2 force = vec2(top - bottom, right - left);
    float forceLength = length(force);
    force = forceLength > 0.0001 ? force / forceLength : vec2(0.0);
    force *= uCurlStrength * center;
    force.y *= -1.0;
    vec2 velocity = texture2D(uVelocity, vUv).xy + force * 0.016;
    velocity = clamp(velocity, vec2(-1000.0), vec2(1000.0));
    vec2 mouseUv = uPointer / max(uResolution, vec2(0.0001));
    vec2 diff = vUv - mouseUv;
    diff.x *= uResolution.x / max(uResolution.y, 0.0001);
    float pointerMask = exp(-dot(diff, diff) / max(uSplatRadius, 0.0001));
    velocity += (uPointerDelta / max(uResolution, vec2(0.0001))) * pointerMask * uSplatForce;
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }
`;

const divergenceFragment = /* glsl */ `
  uniform sampler2D uVelocity;
  uniform vec2 uTexelSize;
  varying vec2 vUv;
  void main() {
    float left = texture2D(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).x;
    float right = texture2D(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).x;
    float top = texture2D(uVelocity, vUv + vec2(0.0, uTexelSize.y)).y;
    float bottom = texture2D(uVelocity, vUv - vec2(0.0, uTexelSize.y)).y;
    gl_FragColor = vec4(0.5 * (right - left + top - bottom), 0.0, 0.0, 1.0);
  }
`;

const clearFragment = /* glsl */ `void main() { gl_FragColor = vec4(0.0); }`;

const pressureFragment = /* glsl */ `
  uniform sampler2D uPressure;
  uniform sampler2D uDivergence;
  uniform vec2 uTexelSize;
  varying vec2 vUv;
  void main() {
    float left = texture2D(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
    float right = texture2D(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
    float top = texture2D(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
    float bottom = texture2D(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
    float divergence = texture2D(uDivergence, vUv).x;
    gl_FragColor = vec4((left + right + top + bottom - divergence) * 0.25, 0.0, 0.0, 1.0);
  }
`;

const gradientFragment = /* glsl */ `
  uniform sampler2D uVelocity;
  uniform sampler2D uPressure;
  uniform vec2 uTexelSize;
  varying vec2 vUv;
  void main() {
    float left = texture2D(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
    float right = texture2D(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
    float top = texture2D(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
    float bottom = texture2D(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
    vec2 velocity = texture2D(uVelocity, vUv).xy - vec2(right - left, top - bottom);
    gl_FragColor = vec4(velocity, 0.0, 1.0);
  }
`;

const advectFragment = /* glsl */ `
  uniform sampler2D uProjectedVelocity;
  uniform vec2 uTexelSize;
  uniform float uDissipation;
  varying vec2 vUv;
  void main() {
    vec2 velocity = texture2D(uProjectedVelocity, vUv).xy;
    vec2 coord = clamp(vUv - velocity * uTexelSize * 0.016, 0.0, 1.0);
    vec2 advected = texture2D(uProjectedVelocity, coord).xy;
    advected /= 1.0 + uDissipation * 0.016;
    gl_FragColor = vec4(advected, 0.0, 1.0);
  }
`;

const fluidDisplayFragment = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D uVelocity;
  uniform vec2 uSimSize;
  uniform float uDisplacementStrength;
  uniform float uChromaticBoost;
  uniform float uEffectEnabled;
  uniform vec2 uTrail[16];
  uniform float uTrailStrength[16];
  uniform float uTrailCount;
  uniform vec3 uPointerColor;
  uniform float uPointerOpacity;
  uniform float uPointerDotRadius;
  uniform float uPointerPixelSize;
  uniform vec2 uResolution;
  uniform float uDevicePixelRatio;
  varying vec2 vUv;

  vec3 spectrum(float x) {
    return cos((x - vec3(0.0, 0.5, 1.0)) * vec3(0.6, 1.0, 0.5) * 3.14);
  }
  vec4 getFluidDisplayColor(vec2 uv) {
    vec2 velocity = texture2D(uVelocity, uv).xy;
    float effectEnabled = step(0.5, uEffectEnabled);
    vec2 displacement = velocity / max(uSimSize, vec2(1.0)) * uDisplacementStrength * effectEnabled;
    float velocityMagnitude = length(displacement);
    vec4 color = vec4(0.0);
    vec3 weightSum = vec3(0.0);
    for (int index = 0; index < 4; index++) {
      float t = float(index) / 3.0;
      vec3 weight = max(vec3(0.0), cos((t - vec3(0.0, 0.5, 1.0)) * 3.14159 * 0.5));
      vec4 sampleColor = texture2D(tDiffuse, clamp(uv - displacement * 0.3 * (t + 0.3) * velocityMagnitude, 0.0, 1.0));
      color.rgb += sampleColor.rgb * weight;
      color.a += sampleColor.a * (weight.r + weight.g + weight.b) / 3.0;
      weightSum += weight;
    }
    color.rgb /= max(weightSum, vec3(0.0001));
    color.a /= max((weightSum.r + weightSum.g + weightSum.b) / 3.0, 0.0001);
    vec3 spectralHighlight = spectrum(sin(velocityMagnitude * 2.0) * 0.4 + 0.6);
    color.rgb += spectralHighlight * smoothstep(0.2, 0.8, velocityMagnitude) * 0.5 * uChromaticBoost * effectEnabled;
    return color;
  }
  float cellEquals(vec2 a, vec2 b) {
    vec2 d = abs(a - b);
    return 1.0 - step(0.5, max(d.x, d.y));
  }
  vec4 applyPointerOverlay(vec2 uv, vec4 baseColor) {
    float cssPixelSize = uPointerPixelSize * max(uDevicePixelRatio, 1.0);
    vec2 normalizedPixelSize = vec2(
      cssPixelSize / max(uResolution.x, 1.0),
      cssPixelSize / max(uResolution.y, 1.0)
    );
    vec2 safePixelSize = max(normalizedPixelSize, vec2(1e-6));
    vec2 cellId = floor(uv / safePixelSize);
    vec2 cellUV = fract(uv / safePixelSize);
    float highlight = 0.0;
    for (int i = 0; i < 16; i++) {
      float enabled = step(float(i), uTrailCount - 1.0);
      vec2 pointerCell = floor(uTrail[i] / safePixelSize);
      float isSame = cellEquals(cellId, pointerCell);
      highlight = max(highlight, enabled * isSame * clamp(uTrailStrength[i], 0.0, 1.0));
    }
    float distToCenter = distance(cellUV, vec2(0.5));
    float aa = fwidth(distToCenter) * 1.5;
    float circleMask = smoothstep(uPointerDotRadius, uPointerDotRadius - aa, distToCenter);
    float overlayAlpha = circleMask * highlight * clamp(uPointerOpacity, 0.0, 1.0);
    baseColor.rgb = mix(baseColor.rgb, uPointerColor, overlayAlpha);
    return baseColor;
  }
  void main() {
    gl_FragColor = applyPointerOverlay(vUv, getFluidDisplayColor(vUv));
    #include <colorspace_fragment>
  }
`;

function material(fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    vertexShader: fullscreenVertex,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: false,
    toneMapped: false,
  });
}

function target(width = 1, height = 1, halfFloat = false, depthBuffer = false) {
  return new THREE.WebGLRenderTarget(width, height, {
    depthBuffer,
    stencilBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
  });
}

export function InteractivePostProcess({ dark }: { dark: boolean }) {
  const { camera, gl, scene, size } = useThree();
  const pointer = useSitePointer();
  const frame = useRef(0);
  const reducedMotion = useRef(false);
  const solidOverlay = useRef(false);
  const previousPointerPx = useRef(new THREE.Vector2(-1, -1));
  const pointerPx = useRef(new THREE.Vector2(-1, -1));
  const pointerDelta = useRef(new THREE.Vector2());
  const lastPointerCell = useRef(new THREE.Vector2(-1, -1));
  const trail = useMemo(() => Array.from({ length: 16 }, () => new THREE.Vector2(0.5, 0.5)), []);
  const trailStrength = useMemo(() => Array.from({ length: 16 }, () => 0), []);

  const targets = useMemo(() => ({
    base: target(1, 1, false, true),
    flare: target(),
    composite: target(),
    velocityRead: target(1, 1, true),
    velocityWrite: target(1, 1, true),
    curl: target(1, 1, true),
    vort: target(1, 1, true),
    divergence: target(1, 1, true),
    pressureA: target(1, 1, true),
    pressureB: target(1, 1, true),
    projected: target(1, 1, true),
  }), []);

  const materials = useMemo(() => {
    const texel = new THREE.Vector2(1, 1);
    const resolution = new THREE.Vector2(1, 1);
    return {
      flare: material(lensFlareFragment, {
        tDiffuse: { value: null }, uResolution: { value: resolution.clone() }, uEnabled: { value: 1 },
        uStarRays: { value: 6 }, uIntensity: { value: 0.7 }, uThreshold: { value: 0.99 },
        uStreakScale: { value: 8 }, uHotspotPower: { value: 32 }, uGate: { value: 0.88 },
        uTailColor: { value: new THREE.Color("#ffa300") },
      }),
      composite: material(lensCompositeFragment, { tBase: { value: null }, tFlare: { value: null } }),
      copy: material(copyFragment, { tDiffuse: { value: null } }),
      curl: material(curlFragment, { uVelocity: { value: null }, uTexelSize: { value: texel.clone() } }),
      vorticity: material(vorticityFragment, {
        uVelocity: { value: null }, uCurl: { value: null }, uTexelSize: { value: texel.clone() },
        uResolution: { value: resolution.clone() }, uPointer: { value: pointerPx.current },
        uPointerDelta: { value: pointerDelta.current }, uCurlStrength: { value: 0 },
        uSplatRadius: { value: 0.003 }, uSplatForce: { value: 3000 },
      }),
      divergence: material(divergenceFragment, { uVelocity: { value: null }, uTexelSize: { value: texel.clone() } }),
      clear: material(clearFragment, {}),
      pressure: material(pressureFragment, {
        uPressure: { value: null }, uDivergence: { value: null }, uTexelSize: { value: texel.clone() },
      }),
      gradient: material(gradientFragment, {
        uVelocity: { value: null }, uPressure: { value: null }, uTexelSize: { value: texel.clone() },
      }),
      advect: material(advectFragment, {
        uProjectedVelocity: { value: null }, uTexelSize: { value: texel.clone() }, uDissipation: { value: 3 },
      }),
      display: material(fluidDisplayFragment, {
        tDiffuse: { value: null }, uVelocity: { value: null }, uSimSize: { value: new THREE.Vector2(1, 1) },
        uDisplacementStrength: { value: 1 }, uChromaticBoost: { value: 0.5 }, uEffectEnabled: { value: 1 },
        uTrail: { value: trail }, uTrailStrength: { value: trailStrength }, uTrailCount: { value: 14 },
        uPointerColor: { value: new THREE.Color("#c0fe04") }, uPointerOpacity: { value: 0 },
        uPointerDotRadius: { value: 0.8 }, uPointerPixelSize: { value: 16 },
        uResolution: { value: resolution.clone() }, uDevicePixelRatio: { value: 1 },
      }),
    };
  }, [trail, trailStrength]);

  const passScene = useMemo(() => new THREE.Scene(), []);
  const passCamera = useMemo(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), []);
  const passMesh = useMemo(() => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), materials.copy), [materials.copy]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { reducedMotion.current = query.matches; };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    passScene.add(passMesh);
    return () => { passScene.remove(passMesh); };
  }, [passMesh, passScene]);

  useEffect(() => {
    const drawing = gl.getDrawingBufferSize(new THREE.Vector2());
    const width = Math.max(1, Math.floor(drawing.x));
    const height = Math.max(1, Math.floor(drawing.y));
    const dpr = Math.min(gl.getPixelRatio(), 2);
    targets.base.setSize(width, height);
    targets.composite.setSize(width, height);
    targets.flare.setSize(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5)));
    const aspect = width / height;
    const simWidth = aspect > 1 ? Math.round(160 * aspect) : 160;
    const simHeight = aspect > 1 ? 160 : Math.round(160 / Math.max(aspect, 0.0001));
    for (const current of [
      targets.velocityRead, targets.velocityWrite, targets.curl, targets.vort, targets.divergence,
      targets.pressureA, targets.pressureB, targets.projected,
    ]) current.setSize(simWidth, simHeight);
    const simulationMaterials = [materials.curl, materials.vorticity, materials.divergence, materials.pressure, materials.gradient, materials.advect];
    for (const current of simulationMaterials) current.uniforms.uTexelSize?.value.set(1 / simWidth, 1 / simHeight);
    materials.vorticity.uniforms.uResolution.value.set(width, height);
    materials.flare.uniforms.uResolution.value.set(width, height);
    materials.flare.uniforms.uStreakScale.value = 8 * (Math.max(1, size.width) / 1920) * (size.width < 1024 ? 2 : 1);
    materials.display.uniforms.uSimSize.value.set(simWidth, simHeight);
    materials.display.uniforms.uResolution.value.set(width, height);
    materials.display.uniforms.uDevicePixelRatio.value = dpr;
  }, [gl, materials, size.height, size.width, targets]);

  useEffect(() => {
    materials.flare.uniforms.uTailColor.value.set(dark ? "#1600ff" : "#ffa300");
  }, [dark, materials.flare]);

  useEffect(() => () => {
    Object.values(targets).forEach((current) => current.dispose());
    Object.values(materials).forEach((current) => current.dispose());
    passMesh.geometry.dispose();
  }, [materials, passMesh, targets]);

  useFrame((_, delta) => {
    const previousTarget = gl.getRenderTarget();
    const drawing = gl.getDrawingBufferSize(new THREE.Vector2());
    const overlayProgress = getScrollOverlayProgress();
    solidOverlay.current = solidOverlay.current
      ? overlayProgress > 0.82
      : overlayProgress >= 0.9;
    const isMobile = size.width < 1024;
    const canUsePointer = pointer.inside && !isMobile && !reducedMotion.current;
    const now = performance.now();
    const fluidActive = canUsePointer && !solidOverlay.current && now - pointer.movedAt <= 600;
    const pointerOverlayActive = canUsePointer && solidOverlay.current;

    if (canUsePointer) {
      pointerPx.current.set(pointer.uv.x * drawing.x, pointer.uv.y * drawing.y);
      if (previousPointerPx.current.x >= 0) {
        pointerDelta.current.copy(pointerPx.current).sub(previousPointerPx.current);
      } else {
        pointerDelta.current.set(0, 0);
      }
      previousPointerPx.current.copy(pointerPx.current);
    } else {
      pointerDelta.current.multiplyScalar(0.9);
      previousPointerPx.current.set(-1, -1);
    }

    const decayFrom = pointerOverlayActive ? 1 : 0;
    for (let index = decayFrom; index < 14; index += 1) {
      trailStrength[index] = THREE.MathUtils.damp(trailStrength[index], 0, 2, delta);
    }
    if (pointerOverlayActive) {
      const cellX = Math.floor(pointer.uv.x / Math.max(16 / Math.max(size.width, 1), 1e-6));
      const cellY = Math.floor(pointer.uv.y / Math.max(16 / Math.max(size.height, 1), 1e-6));
      if (cellX !== lastPointerCell.current.x || cellY !== lastPointerCell.current.y) {
        for (let index = 13; index > 0; index -= 1) {
          trail[index].copy(trail[index - 1]);
          trailStrength[index] = trailStrength[index - 1];
        }
        lastPointerCell.current.set(cellX, cellY);
      }
      trail[0].copy(pointer.uv);
      trailStrength[0] = 1;
    } else {
      lastPointerCell.current.set(-1, -1);
    }

    gl.setRenderTarget(targets.base);
    gl.clear();
    gl.render(scene, camera);

    const banner = document.querySelector<HTMLElement>(".home-hero")?.getBoundingClientRect();
    const footer = document.querySelector<HTMLElement>("#contact")?.getBoundingClientRect();
    const brightSectionVisible = [banner, footer].some((rect) => rect && rect.bottom > 0 && rect.top < size.height);
    if (brightSectionVisible && !solidOverlay.current && frame.current % 2 === 0) {
      materials.flare.uniforms.tDiffuse.value = targets.base.texture;
      passMesh.material = materials.flare;
      gl.setRenderTarget(targets.flare);
      gl.clear();
      gl.render(passScene, passCamera);
    }
    frame.current += 1;

    if (brightSectionVisible && !solidOverlay.current) {
      materials.composite.uniforms.tBase.value = targets.base.texture;
      materials.composite.uniforms.tFlare.value = targets.flare.texture;
      passMesh.material = materials.composite;
    } else {
      materials.copy.uniforms.tDiffuse.value = targets.base.texture;
      passMesh.material = materials.copy;
    }
    gl.setRenderTarget(targets.composite);
    gl.clear();
    gl.render(passScene, passCamera);

    let velocityRead = targets.velocityRead;
    let velocityWrite = targets.velocityWrite;
    if (fluidActive) {
      const renderSimulation = (currentMaterial: THREE.ShaderMaterial, currentTarget: THREE.WebGLRenderTarget) => {
        passMesh.material = currentMaterial;
        gl.setRenderTarget(currentTarget);
        gl.clear();
        gl.render(passScene, passCamera);
      };
      materials.curl.uniforms.uVelocity.value = velocityRead.texture;
      renderSimulation(materials.curl, targets.curl);
      materials.vorticity.uniforms.uVelocity.value = velocityRead.texture;
      materials.vorticity.uniforms.uCurl.value = targets.curl.texture;
      renderSimulation(materials.vorticity, targets.vort);
      materials.divergence.uniforms.uVelocity.value = targets.vort.texture;
      renderSimulation(materials.divergence, targets.divergence);
      renderSimulation(materials.clear, targets.pressureA);
      let pressureRead = targets.pressureA;
      let pressureWrite = targets.pressureB;
      for (let iteration = 0; iteration < 4; iteration += 1) {
        materials.pressure.uniforms.uPressure.value = pressureRead.texture;
        materials.pressure.uniforms.uDivergence.value = targets.divergence.texture;
        renderSimulation(materials.pressure, pressureWrite);
        [pressureRead, pressureWrite] = [pressureWrite, pressureRead];
      }
      materials.gradient.uniforms.uVelocity.value = targets.vort.texture;
      materials.gradient.uniforms.uPressure.value = pressureRead.texture;
      renderSimulation(materials.gradient, targets.projected);
      materials.advect.uniforms.uProjectedVelocity.value = targets.projected.texture;
      renderSimulation(materials.advect, velocityWrite);
      [velocityRead, velocityWrite] = [velocityWrite, velocityRead];
      targets.velocityRead = velocityRead;
      targets.velocityWrite = velocityWrite;
    }

    if (fluidActive || solidOverlay.current) {
      materials.display.uniforms.tDiffuse.value = targets.composite.texture;
      materials.display.uniforms.uVelocity.value = targets.velocityRead.texture;
      materials.display.uniforms.uEffectEnabled.value = fluidActive ? 1 : 0;
      materials.display.uniforms.uPointerOpacity.value = pointerOverlayActive ? 1 : 0;
      passMesh.material = materials.display;
    } else {
      materials.copy.uniforms.tDiffuse.value = targets.composite.texture;
      passMesh.material = materials.copy;
    }
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(passScene, passCamera);
    gl.setRenderTarget(previousTarget);
  }, 998);

  return null;
}

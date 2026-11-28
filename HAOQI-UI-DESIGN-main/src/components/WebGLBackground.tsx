import { PerspectiveCamera, useGLTF, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { InteractivePostProcess } from "./InteractivePostProcess";
import { WorkImageLayers } from "./WorkImageLayers";
import {
  getHomeScroller,
  getScrollOverlayProgress,
  isSectionInViewport,
  readSectionLayout,
  scrollSyncedWorldY,
  sectionEntryProgress,
  useSitePointer,
} from "../lib/siteMotion";

let refractionTexture: THREE.Texture | null = null;
const refractionResolution = new THREE.Vector2(1, 1);

const fullscreenVertex = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const vignetteFragment = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;
  uniform float uRadius;
  uniform float uFalloff;
  uniform float uSkew;
  uniform float uEdgeIntensity;
  uniform vec2 uPos;
  uniform vec2 uResolution;
  uniform vec3 uClearColor;
  uniform vec3 uVignetteColor;

  void main() {
    vec2 aspectRatio = vec2(uResolution.x / uResolution.y, 1.0);
    vec2 skew = vec2(uSkew, 1.0 - uSkew);
    float halfRadius = uRadius * 0.5;
    float innerEdge = halfRadius - uFalloff * halfRadius * 0.5;
    float outerEdge = halfRadius + uFalloff * halfRadius * 0.5;
    float radius = distance(vUv * aspectRatio * skew, uPos * aspectRatio * skew);
    float falloff = smoothstep(innerEdge, outerEdge, radius);
    falloff = mix(falloff, 0.0, max(uEdgeIntensity, 0.0));
    falloff = mix(falloff, 1.0, max(-uEdgeIntensity, 0.0));
    gl_FragColor = vec4(mix(uClearColor, uVignetteColor, falloff), falloff);
  }
`;

const swirlFragment = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;
  uniform sampler2D tInput;
  uniform vec2 uResolution;
  uniform vec2 uPos;
  uniform float uRadius;
  uniform float uAngle;
  uniform float uTime;
  uniform float uMix;

  void main() {
    vec2 uv = vUv;
    vec2 originalUV = uv;
    uv -= uPos;
    vec2 R = vec2(uv.x * uResolution.x / uResolution.y, uv.y);
    float distanceToCenter = length(R);
    if (distanceToCenter <= uRadius) {
      float rotation = atan(R.y, R.x) + uAngle * 10.0 * smoothstep(uRadius, 0.0, distanceToCenter);
      uv = vec2(cos(rotation + uTime / 20.0), sin(rotation + uTime / 20.0));
      uv = distanceToCenter * uv + uPos;
    }
    float t = smoothstep(0.0, uRadius, distanceToCenter);
    vec2 mixedUV = mix(uv, originalUV, t);
    gl_FragColor = texture2D(tInput, mix(vUv, mixedUV, uMix));
  }
`;

const sineFragment = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;
  uniform sampler2D tInput;
  uniform vec2 uPos;
  uniform float uFrequency;
  uniform float uAmplitude;
  uniform float uTime;

  void main() {
    vec2 waveCoord = vUv * 2.0 - 1.0;
    float frequency = 20.0 * uFrequency;
    float waveX = sin((waveCoord.y + uPos.y) * frequency + uTime * 0.25) * uAmplitude * 0.2;
    waveCoord.x += waveX;
    vec2 finalUV = waveCoord * 0.5 + 0.5;
    gl_FragColor = texture2D(tInput, finalUV);
  }
`;

const shatterFragment = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;
  uniform sampler2D tInput;
  uniform float uAmount;
  uniform float uSpread;
  uniform float uAngle;
  uniform float uTime;
  uniform float uSkew;
  uniform float uCellScale;
  uniform vec2 uPos;
  uniform vec2 uResolution;
  uniform float uMixRadius;
  uniform int uMixRadiusInvert;
  uniform int uEasing;
  uniform float uRoundness;

  vec2 random2(vec2 p) {
    return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
  }

  mat2 rotate2d(float angle) {
    return mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  }

  float easeValue(int mode, float t) {
    if (mode == 1) return 1.0 - (1.0 - t) * (1.0 - t);
    if (mode == 2) return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
    return t;
  }

  void main() {
    vec2 uv = vUv;
    float aspectRatio = uResolution.x / uResolution.y;
    vec2 skew = mix(vec2(1.0), vec2(1.0, 0.0), uSkew);
    vec2 st = (uv - uPos) * vec2(aspectRatio, 1.0) * uCellScale * uAmount;
    st = st * rotate2d(uAngle * 6.28318530718) * skew;
    vec2 cell = floor(st);
    vec2 cellUv = fract(st);
    float nearest = 15.0;
    float secondNearest = 15.0;
    vec2 nearestPoint = vec2(0.0);

    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 neighbor = vec2(float(x), float(y));
        vec2 point = random2(cell + neighbor);
        point = 0.5 + 0.5 * sin(5.0 + uTime * 0.2 + 6.2831 * point);
        float distanceToPoint = length(neighbor + point - cellUv);
        if (distanceToPoint < nearest) {
          secondNearest = nearest;
          nearest = distanceToPoint;
          nearestPoint = point;
        } else if (distanceToPoint < secondNearest) {
          secondNearest = distanceToPoint;
        }
      }
    }

    vec2 offset = nearestPoint * 0.4 * uSpread - uSpread * 0.2;
    float cornerSoft = smoothstep(0.0, max(0.0001, uRoundness) * 2.0, secondNearest - nearest);
    float edgeSoft = smoothstep(0.0, max(0.0001, uRoundness), nearest) * cornerSoft;
    offset *= edgeSoft;
    float distanceMix = max(0.0, 1.0 - distance(uv * vec2(aspectRatio, 1.0), uPos * vec2(aspectRatio, 1.0)) * 4.0 * (1.0 - uMixRadius));
    if (uMixRadiusInvert == 1) distanceMix = 1.0 - distanceMix;
    distanceMix = easeValue(uEasing, distanceMix);
    gl_FragColor = texture2D(tInput, uv + offset * distanceMix);
  }
`;

const bokehFragment = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;
  uniform sampler2D tInput;
  uniform sampler2D tBlueNoise;
  uniform vec2 uResolution;
  uniform vec2 uBlueNoiseResolution;
  uniform float uAmount;
  uniform float uTilt;
  uniform vec2 uPos;

  #define PI2 6.28318530718
  #define ITERATIONS 32.0
  #define GOLDEN_ANGLE 2.39996323

  vec2 sampleSpiral(float theta, inout float radius) {
    radius += 1.0 / radius;
    return (radius - 1.0) * vec2(cos(theta), sin(theta));
  }

  float blueNoiseOffset(vec2 point) {
    vec2 textureSize = uBlueNoiseResolution;
    vec2 uv = fract(point * (uResolution / textureSize) * vec2(textureSize.x / textureSize.y, 1.0));
    return mod((texture2D(tBlueNoise, uv).r - 0.5) * PI2, PI2);
  }

  vec4 bokeh(sampler2D source, vec2 uv, float blurRadius) {
    vec3 accumulatedColor = vec3(0.0);
    vec3 accumulatedWeights = vec3(0.0);
    float accumulatedAlpha = 0.0;
    float aspectRatio = uResolution.x / uResolution.y;
    vec2 pixelSize = vec2(1.0 / aspectRatio, 1.0) * 0.003;
    float radius = 1.0;
    float noise = (blueNoiseOffset(uv) - 0.5) * 0.01;
    float angle = noise * PI2;
    mat2 rotation = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
    for (float j = 0.0; j < GOLDEN_ANGLE * ITERATIONS; j += GOLDEN_ANGLE) {
      vec2 offset = sampleSpiral(j, radius) * pixelSize * blurRadius;
      offset *= 1.0 + 0.05 * (sin(j * 0.1) * 0.5 + 0.5) * sin(j * 0.7 + noise);
      vec4 sampleColor = texture2D(source, uv + rotation * offset);
      vec3 weight = vec3(5.0) + pow(sampleColor.rgb, vec3(9.0)) * 150.0;
      accumulatedAlpha += sampleColor.a;
      accumulatedColor += sampleColor.rgb * weight;
      accumulatedWeights += weight;
    }
    return vec4(accumulatedColor / accumulatedWeights, accumulatedAlpha / ITERATIONS);
  }

  void main() {
    float distanceFromCenter = distance(vUv, uPos) * 1000.0;
    float tilt = mix(1.0 - distanceFromCenter * 0.001, distanceFromCenter * 0.001, uTilt);
    gl_FragColor = bokeh(tInput, vUv, uAmount * tilt);
  }
`;

const outputFragment = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;
  uniform sampler2D tInput;
  uniform vec3 uBgColor;
  uniform vec3 uOutputColor;
  uniform float uOutputMix;

  vec3 overlay(vec3 base, vec3 blend) {
    return mix(2.0 * base * blend, 1.0 - 2.0 * (1.0 - base) * (1.0 - blend), step(0.5, base));
  }

  void main() {
    vec3 base = mix(uBgColor, overlay(uBgColor, vec3(1.0)), 0.61);
    vec3 inputColor = texture2D(tInput, vUv).rgb;
    vec3 blend = clamp(inputColor + uOutputColor * 0.35, 0.0, 1.0);
    vec3 finalColor = base * mix(vec3(1.0), blend, clamp(uOutputMix, 0.0, 1.0));
    gl_FragColor = vec4(finalColor, 1.0);
    #include <colorspace_fragment>
  }
`;

const glassVertex = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vEyeVector;
  varying float vModelLocalY;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
    vWorldNormal = normalize(modelMatrix * vec4(normal, 0.0)).xyz;
    vEyeVector = normalize(worldPos.xyz - cameraPosition);
    vModelLocalY = position.y;
  }
`;

const glassFragment = /* glsl */ `
  precision highp float;

  uniform float uIorR;
  uniform float uIorG;
  uniform float uIorB;
  uniform float uSaturation;
  uniform float uChromaticAberration;
  uniform float uRefractPower;
  uniform float uFresnelPower;
  uniform float uShininess;
  uniform float uDiffuseness;
  uniform float uBrightness;
  uniform float uContrast;
  uniform float uGamma;
  uniform float uSpecularStrength;
  uniform float uFresnelStrength;
  uniform vec3 uFresnelSideDir;
  uniform vec4 uTintColorA;
  uniform vec4 uTintColorB;
  uniform vec2 uTintLocalYRange;
  uniform float uTintEnabled;
  uniform float uTintMix;
  uniform float uTintThicknessMinAlpha;
  uniform float uTintThicknessMaxAlpha;
  uniform vec2 uScreenResolutionPx;
  uniform sampler2D uTexture;
  uniform int uLoop;
  uniform vec3 uLight;
  uniform float uDark;

  varying vec3 vWorldNormal;
  varying vec3 vEyeVector;
  varying float vModelLocalY;

  float random(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  vec3 sat(vec3 rgb, float adjustment) {
    const vec3 W = vec3(0.2125, 0.7154, 0.0721);
    return mix(vec3(dot(rgb, W)), rgb, adjustment);
  }

  float fresnel(vec3 eyeDir, vec3 normal, float power) {
    return pow(1.0 - abs(dot(eyeDir, normal)), power);
  }

  float specular(vec3 light, vec3 normal, vec3 eyeDir, float shininess, float diffuseness) {
    vec3 lightVector = normalize(-light);
    vec3 halfVector = normalize(eyeDir + lightVector);
    float diffuse = max(0.0, dot(normal, lightVector));
    return pow(abs(dot(normal, halfVector)), shininess) + diffuse * diffuseness;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / uScreenResolutionPx.xy;
    vec3 normal = normalize(vWorldNormal);
    vec3 eyeDir = normalize(vEyeVector);

    vec3 refractR = refract(eyeDir, normal, 1.0 / uIorR);
    vec3 refractG = refract(eyeDir, normal, 1.0 / uIorG);
    vec3 refractB = refract(eyeDir, normal, 1.0 / uIorB);
    float noise = random(uv) * 0.025;
    vec3 color = vec3(0.0);
    for (int i = 0; i < uLoop; i++) {
      float slide = float(i) / float(uLoop) * 0.1 + noise;
      float offset = (uRefractPower + slide) * uChromaticAberration;
      color.r += texture2D(uTexture, uv + refractR.xy * offset).r;
      color.g += texture2D(uTexture, uv + refractG.xy * offset).g;
      color.b += texture2D(uTexture, uv + refractB.xy * offset).b;
    }
    color /= float(uLoop);
    color = sat(color, uSaturation);
    color *= uBrightness;
    color = (color - 0.5) * uContrast + 0.5;
    color = pow(max(color, 0.0), vec3(1.0 / max(uGamma, 0.0001)));

    float range = max(uTintLocalYRange.y - uTintLocalYRange.x, 1e-5);
    float gradient = clamp((vModelLocalY - uTintLocalYRange.x) / range, 0.0, 1.0);
    vec4 tint = mix(uTintColorB, uTintColorA, gradient);
    float thicknessMask = clamp(1.0 - abs(dot(normal, eyeDir)), 0.0, 1.0);
    float tintAlpha = clamp(tint.a, 0.0, 1.0);
    tintAlpha *= mix(
      clamp(uTintThicknessMaxAlpha, 0.0, 1.0),
      clamp(uTintThicknessMinAlpha, 0.0, 1.0),
      thicknessMask
    );
    float beerMix = clamp(uTintEnabled, 0.0, 1.0) * tintAlpha;
    vec3 transmittance = pow(
      clamp(tint.rgb, 0.001, 1.0),
      vec3(clamp(uTintMix, 0.01, 3.0))
    );
    vec3 beerColor = mix(color, color * transmittance, beerMix);
    vec3 base = clamp(color, 0.0, 1.0);
    vec3 blend = clamp(tint.rgb, 0.0, 1.0);
    vec3 hard = mix(2.0 * base * blend, 1.0 - 2.0 * (1.0 - base) * (1.0 - blend), step(vec3(0.5), blend));
    float hardMix = clamp(uTintEnabled, 0.0, 1.0) * clamp(uTintMix, 0.0, 1.0) * tintAlpha;
    color = mix(beerColor, mix(color, hard, hardMix), clamp(uDark, 0.0, 1.0));

    color += specular(uLight, normal, eyeDir, uShininess, uDiffuseness) * uSpecularStrength;
    float sideMask = smoothstep(-0.5, 0.5, dot(normal, normalize(uFresnelSideDir)));
    color += fresnel(eyeDir, normal, uFresnelPower) * sideMask * uFresnelStrength;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createNoiseTexture(size = 128) {
  const data = new Uint8Array(size * size * 4);
  for (let index = 0; index < data.length; index += 4) {
    const value = Math.floor(Math.random() * 255);
    data[index] = value;
    data[index + 1] = value;
    data[index + 2] = value;
    data[index + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function shaderMaterial(fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    vertexShader: fullscreenVertex,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.NoBlending,
  });
}

function FluidBackground({ dark }: { dark: boolean }) {
  const { gl, size } = useThree();
  const pointer = useSitePointer();
  const center = useRef(new THREE.Vector2(0.5, -0.1));
  const resolution = useMemo(() => new THREE.Vector2(1, 1), []);
  const noise = useMemo(() => createNoiseTexture(), []);
  const targets = useRef({
    read: new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType }),
    write: new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType }),
  });

  const materials = useMemo(() => {
    const light = {
      background: new THREE.Color("#ffead6"),
      vignette: new THREE.Color("#6196ff"),
      output: new THREE.Color("#acffb9"),
    };
    const vignette = shaderMaterial(vignetteFragment, {
      uRadius: { value: 0.354 },
      uFalloff: { value: 1 },
      uSkew: { value: 0.54 },
      uEdgeIntensity: { value: -0.16 },
      uPos: { value: center.current },
      uResolution: { value: resolution },
      uClearColor: { value: light.background.clone() },
      uVignetteColor: { value: light.vignette.clone() },
    });
    const swirl = shaderMaterial(swirlFragment, {
      tInput: { value: null },
      uResolution: { value: resolution },
      uPos: { value: center.current },
      uRadius: { value: 0.25 },
      uAngle: { value: 0.1 },
      uTime: { value: 0 },
      uMix: { value: 0.5 },
    });
    const sine = shaderMaterial(sineFragment, {
      tInput: { value: null },
      uPos: { value: center.current },
      uFrequency: { value: 0.35 },
      uAmplitude: { value: 1.18 },
      uTime: { value: 0 },
    });
    const shatter = shaderMaterial(shatterFragment, {
      tInput: { value: null },
      uAmount: { value: 1 },
      uSpread: { value: 0.9 },
      uAngle: { value: -45 / 360 },
      uTime: { value: 0 },
      uSkew: { value: 0.9 },
      uCellScale: { value: 16 },
      uPos: { value: new THREE.Vector2(0.5, -0.1) },
      uResolution: { value: resolution },
      uMixRadius: { value: 1 },
      uMixRadiusInvert: { value: 0 },
      uEasing: { value: 1 },
      uRoundness: { value: 0.02 },
    });
    const bokeh = shaderMaterial(bokehFragment, {
      tInput: { value: null },
      tBlueNoise: { value: noise },
      uResolution: { value: resolution },
      uBlueNoiseResolution: { value: new THREE.Vector2(128, 128) },
      uAmount: { value: 3.125 * 0.754 },
      uTilt: { value: 0.5 },
      uPos: { value: center.current },
    });
    const output = shaderMaterial(outputFragment, {
      tInput: { value: null },
      uBgColor: { value: light.background.clone() },
      uOutputColor: { value: light.output.clone() },
      uOutputMix: { value: 0.65 },
    });
    return { passes: [vignette, swirl, sine, shatter, bokeh], vignette, shatter, output };
  }, [noise, resolution]);

  const passScene = useMemo(() => new THREE.Scene(), []);
  const passCamera = useMemo(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), []);
  const passMesh = useMemo(
    () => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), materials.passes[0]),
    [materials],
  );

  useEffect(() => {
    passScene.add(passMesh);
    return () => {
      passScene.remove(passMesh);
    };
  }, [passMesh, passScene]);

  useEffect(() => {
    const width = Math.max(1, Math.floor(size.width * 0.3));
    const height = Math.max(1, Math.floor(size.height * 0.3));
    resolution.set(width, height);
    targets.current.read.setSize(width, height);
    targets.current.write.setSize(width, height);
  }, [gl, resolution, size.height, size.width]);

  useEffect(() => {
    const palette = dark
      ? { background: "#2c4bd5", vignette: "#00000d", output: "#00344c", mix: 0.95, edge: -0.82 }
      : { background: "#ffead6", vignette: "#6196ff", output: "#acffb9", mix: 0.65, edge: -0.16 };
    materials.vignette.uniforms.uClearColor.value.set(palette.background);
    materials.vignette.uniforms.uVignetteColor.value.set(palette.vignette);
    materials.vignette.uniforms.uEdgeIntensity.value = palette.edge;
    materials.output.uniforms.uBgColor.value.set(palette.background);
    materials.output.uniforms.uOutputColor.value.set(palette.output);
    materials.output.uniforms.uOutputMix.value = palette.mix;
  }, [dark, materials]);

  useEffect(() => () => {
    targets.current.read.dispose();
    targets.current.write.dispose();
    noise.dispose();
    passMesh.geometry.dispose();
    materials.passes.forEach((material) => material.dispose());
    materials.output.dispose();
  }, [materials, noise, passMesh]);

  useFrame(({ clock }) => {
    if (size.width < 1024) {
      center.current.set(0.5, -0.1);
    } else {
      const target = pointer.inside ? pointer.uv : new THREE.Vector2(0.5, 0.5);
      center.current.lerp(target, 0.1);
    }
    const elapsed = clock.getElapsedTime();
    materials.shatter.uniforms.uPos.value.set(0.5, size.width < 1024 ? -0.1 : 0.5);
    materials.passes.forEach((material) => {
      if (material.uniforms.uTime) material.uniforms.uTime.value = elapsed;
      if (material.uniforms.uPos) material.uniforms.uPos.value.copy(center.current);
    });

    let { read, write } = targets.current;
    for (const material of materials.passes) {
      if (material.uniforms.tInput) material.uniforms.tInput.value = read.texture;
      passMesh.material = material;
      gl.setRenderTarget(write);
      gl.render(passScene, passCamera);
      gl.setRenderTarget(null);
      [read, write] = [write, read];
    }
    targets.current.read = read;
    targets.current.write = write;
    materials.output.uniforms.tInput.value = read.texture;

  }, -2);

  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <primitive object={materials.output} attach="material" />
    </mesh>
  );
}

function RefractionCapture() {
  const { camera, gl, scene, size } = useThree();
  const target = useRef(new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: true,
    stencilBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
    samples: 0,
  }));

  useEffect(() => {
    camera.layers.enable(10);
  }, [camera]);

  useEffect(() => {
    const drawingBuffer = gl.getDrawingBufferSize(new THREE.Vector2());
    target.current.setSize(
      Math.max(1, Math.floor(drawingBuffer.x * 0.5)),
      Math.max(1, Math.floor(drawingBuffer.y * 0.5)),
    );
    refractionResolution.copy(drawingBuffer);
  }, [gl, size.height, size.width]);

  useEffect(() => () => target.current.dispose(), []);

  useFrame(() => {
    const previousMask = camera.layers.mask;
    const previousTarget = gl.getRenderTarget();
    const previousAutoClear = gl.autoClear;
    gl.setRenderTarget(target.current);
    gl.clear();
    camera.layers.mask = 1;
    gl.render(scene, camera);
    camera.layers.mask = previousMask;
    gl.setRenderTarget(previousTarget);
    gl.autoClear = previousAutoClear;
    refractionTexture = target.current.texture;
    gl.getDrawingBufferSize(refractionResolution);
  }, -1);

  return null;
}

type ModelProps = {
  url: string;
  tintA: string;
  tintB: string;
  darkTintA: string;
  darkTintB: string;
  modelRef: React.RefObject<THREE.Group | null>;
  rotationRef: React.RefObject<THREE.Group | null>;
  axisTilt?: [number, number, number];
  initialRotation: [number, number, number];
};

function RecoveredModel({
  url,
  tintA,
  tintB,
  darkTintA,
  darkTintB,
  modelRef,
  rotationRef,
  axisTilt = [0, 0, 0],
  initialRotation,
}: ModelProps) {
  const gltf = useGLTF(url);
  const geometry = useMemo(() => {
    gltf.scene.updateMatrixWorld(true);
    const parts: THREE.BufferGeometry[] = [];
    gltf.scene.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.geometry) return;
      parts.push(node.geometry.clone().applyMatrix4(node.matrixWorld));
    });
    const merged = parts.length > 1 ? mergeGeometries(parts, true) : parts[0];
    const result = merged ?? parts[0];
    if (!result) return new THREE.BufferGeometry();
    result.computeBoundingBox();
    const center = result.boundingBox?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
    result.translate(-center.x, -center.y, -center.z);
    result.computeBoundingBox();
    result.computeBoundingSphere();
    for (const part of parts) if (part !== result) part.dispose();
    return result;
  }, [gltf.scene]);
  const localYRange = useMemo(() => {
    const bounds = geometry.boundingBox;
    return new THREE.Vector2(bounds?.min.y ?? 0, bounds?.max.y ?? 1);
  }, [geometry]);
  const material = useMemo(() => {
    const result = new THREE.ShaderMaterial({
      vertexShader: glassVertex,
      fragmentShader: glassFragment,
      uniforms: {
        uTexture: { value: refractionTexture },
        uIorR: { value: 1.15 },
        uIorG: { value: 1.18 },
        uIorB: { value: 1.22 },
        uSaturation: { value: 1.2 },
        uChromaticAberration: { value: 0.14 },
        uRefractPower: { value: 0.72 },
        uFresnelPower: { value: 1 },
        uShininess: { value: 120 },
        uDiffuseness: { value: 0.1 },
        uBrightness: { value: 0.78 },
        uContrast: { value: 0.9 },
        uGamma: { value: 1 },
        uSpecularStrength: { value: 1.2 },
        uFresnelStrength: { value: 0.24 },
        uFresnelSideDir: { value: new THREE.Vector3(-1, 1, -1) },
        uScreenResolutionPx: { value: refractionResolution.clone() },
        uTintColorA: { value: new THREE.Vector4(...new THREE.Color(tintA).toArray(), 1) },
        uTintColorB: { value: new THREE.Vector4(...new THREE.Color(tintB).toArray(), 1) },
        uTintLocalYRange: { value: localYRange },
        uTintEnabled: { value: 1 },
        uTintMix: { value: 1 },
        uTintThicknessMinAlpha: { value: 1 },
        uTintThicknessMaxAlpha: { value: 0.92 },
        uLoop: { value: 3 },
        uLight: { value: new THREE.Vector3(4, 9, 0.5) },
        uDark: { value: 0 },
      },
      side: THREE.FrontSide,
      depthTest: true,
      depthWrite: true,
      transparent: true,
      toneMapped: false,
    });
    result.userData.lightTintA = new THREE.Color(tintA);
    result.userData.lightTintB = new THREE.Color(tintB);
    result.userData.darkTintA = new THREE.Color(darkTintA);
    result.userData.darkTintB = new THREE.Color(darkTintB);
    return result;
  }, [darkTintA, darkTintB, localYRange, tintA, tintB]);

  useEffect(() => () => {
    material.dispose();
    geometry.dispose();
  }, [geometry, material]);

  return (
    <group ref={modelRef}>
      <group rotation={axisTilt}>
        <group ref={rotationRef} rotation={initialRotation}>
          <group rotation={axisTilt.map((value) => -value) as [number, number, number]}>
            <mesh
              geometry={geometry}
              material={material}
              onUpdate={(mesh) => mesh.layers.set(10)}
            />
          </group>
        </group>
      </group>
    </group>
  );
}

const STICKER_URLS = Array.from(
  { length: 12 },
  (_, index) => `/sticker_img/s_${String(index + 1).padStart(2, "0")}.png`,
);

const stickerVertex = /* glsl */ `
  attribute vec4 uvRect;
  varying vec2 vAtlasUv;

  void main() {
    vAtlasUv = uvRect.xy + uv * uvRect.zw;
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const stickerFragment = /* glsl */ `
  uniform sampler2D map;
  varying vec2 vAtlasUv;

  void main() {
    vec4 color = texture2D(map, vAtlasUv);
    if (color.a < 0.01) discard;
    gl_FragColor = color;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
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

  float luma(vec3 color) {
    return dot(color, vec3(0.2126, 0.7152, 0.0722));
  }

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
      float tail = pow(t, 0.5);
      vec3 ramp = mix(vec3(1.0), uTailColor, tail);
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
    vec3 base = texture2D(tBase, vUv).rgb;
    vec3 flare = texture2D(tFlare, vUv).rgb;
    gl_FragColor = vec4(base + flare, 1.0);
    #include <colorspace_fragment>
  }
`;

type StickerParticle = {
  position: THREE.Vector3;
  startY: number;
  fallSpeed: number;
  rotation: number;
  rotationSpeed: number;
  lifeScale: number;
  textureIndex: number;
  windPhase: number;
  windAmplitude: number;
  emitAt: number;
  hasStarted: boolean;
  dead: boolean;
  isOneShot: boolean;
  originX: number;
  originY: number;
  originZ: number;
};

const STICKER_CONFIG = {
  spawnWidth: 32,
  clickSpawnWidth: 24,
  spawnHeight: 24,
  clickSpawnHeight: 24,
  positionY: 24,
  fallDistance: 48,
  zDepth: 4,
  zOffset: -6,
  windStrength: 1.8,
  windFrequency: 0.3,
  scale: 1.4,
  clickScale: 1.4,
  rotationSpeed: 0.8,
  fallSpeed: 1.8,
};

function nextPowerOfTwo(value: number) {
  return 2 ** Math.ceil(Math.log2(Math.max(1, value)));
}

function makeStickerParticle(textureIndex: number, isOneShot: boolean): StickerParticle {
  return {
    position: new THREE.Vector3(),
    startY: 0,
    fallSpeed: 0,
    rotation: 0,
    rotationSpeed: 0,
    lifeScale: 1,
    textureIndex,
    windPhase: 0,
    windAmplitude: 0,
    emitAt: 0,
    hasStarted: !isOneShot,
    dead: false,
    isOneShot,
    originX: 0,
    originY: 0,
    originZ: 0,
  };
}

function respawnSticker(particle: StickerParticle, click: boolean) {
  const spawnHeight = click ? STICKER_CONFIG.clickSpawnHeight : STICKER_CONFIG.spawnHeight;
  const verticalSpread = Math.min(0.5 * Math.max(spawnHeight, 0), 8);
  const spawnY = click
    ? STICKER_CONFIG.positionY + (Math.random() * 2 - 1) * verticalSpread
    : STICKER_CONFIG.positionY + Math.random() * Math.max(spawnHeight, 0);
  particle.position.set(
    particle.originX + (Math.random() - 0.5) * (click ? STICKER_CONFIG.clickSpawnWidth : STICKER_CONFIG.spawnWidth),
    particle.originY + spawnY,
    particle.originZ + (Math.random() - 0.5) * STICKER_CONFIG.zDepth + STICKER_CONFIG.zOffset,
  );
  particle.startY = particle.position.y;
  particle.fallSpeed = STICKER_CONFIG.fallSpeed * (0.6 + 0.8 * Math.random());
  particle.rotation = Math.random() * Math.PI * 2;
  particle.rotationSpeed = (Math.random() - 0.5) * STICKER_CONFIG.rotationSpeed * 2;
  particle.lifeScale = 1;
  particle.windPhase = Math.random() * Math.PI * 2;
  particle.windAmplitude = 0.3 + Math.random() * STICKER_CONFIG.windStrength;
  particle.dead = false;
  particle.hasStarted = true;
  particle.emitAt = 0;
}

function FallingStickers() {
  const textures = useTexture(STICKER_URLS);
  const { camera, gl, size } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const particles = useRef<StickerParticle[]>([]);
  const elapsed = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointer = useMemo(() => new THREE.Vector2(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);

  const atlas = useMemo(() => {
    const images = textures.map((texture) => texture.image as HTMLImageElement);
    const maxWidth = Math.max(...images.map((image) => image.width));
    const maxHeight = Math.max(...images.map((image) => image.height));
    const columns = Math.ceil(Math.sqrt(images.length));
    const rows = Math.ceil(images.length / columns);
    const cellWidth = maxWidth + 4;
    const cellHeight = maxHeight + 4;
    const canvas = document.createElement("canvas");
    canvas.width = nextPowerOfTwo(columns * cellWidth);
    canvas.height = nextPowerOfTwo(rows * cellHeight);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to create sticker atlas");
    const uvRects = new Float32Array(images.length * 4);
    const aspects: number[] = [];
    images.forEach((image, index) => {
      const row = Math.floor(index / columns);
      const x = (index % columns) * cellWidth + 2;
      const y = row * cellHeight + 2;
      context.drawImage(image, x, y, image.width, image.height);
      const offset = index * 4;
      uvRects[offset] = (x + 0.5) / canvas.width;
      uvRects[offset + 1] = 1 - (y + image.height - 0.5) / canvas.height;
      uvRects[offset + 2] = (image.width - 1) / canvas.width;
      uvRects[offset + 3] = (image.height - 1) / canvas.height;
      aspects[index] = image.width / image.height;
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return { texture, uvRects, aspects };
  }, [textures]);

  const geometry = useMemo(() => {
    const result = new THREE.PlaneGeometry(2, 2);
    result.setAttribute(
      "uvRect",
      new THREE.InstancedBufferAttribute(new Float32Array(2048 * 4), 4),
    );
    return result;
  }, []);
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { map: { value: atlas.texture } },
    vertexShader: stickerVertex,
    fragmentShader: stickerFragment,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    toneMapped: false,
  }), [atlas.texture]);

  useEffect(() => {
    const order = Array.from({ length: STICKER_URLS.length }, (_, index) => index);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [order[index], order[swap]] = [order[swap], order[index]];
    }
    particles.current = order.map((textureIndex) => {
      const particle = makeStickerParticle(textureIndex, false);
      respawnSticker(particle, false);
      return particle;
    });
  }, [atlas]);

  useEffect(() => () => {
    atlas.texture.dispose();
    geometry.dispose();
    material.dispose();
  }, [atlas.texture, geometry, material]);

  useEffect(() => {
    if (size.width < 1024) return;
    let gesture: { id: number; x: number; y: number; at: number; cancelled: boolean } | null = null;
    const onDown = (event: PointerEvent) => {
      if (!event.isPrimary || (event.pointerType !== "touch" && event.button !== 0)) return;
      gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, cancelled: false };
    };
    const onMove = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.id) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (dx * dx + dy * dy > 16) gesture.cancelled = true;
    };
    const onUp = (event: PointerEvent) => {
      const current = gesture;
      gesture = null;
      if (!current || event.pointerId !== current.id || current.cancelled || event.timeStamp - current.at > 600) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().trim()) return;
      const rect = gl.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -(((event.clientY - rect.top) / rect.height) * 2 - 1),
      );
      raycaster.setFromCamera(pointer, camera);
      const hit = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(plane, hit)) return;
      groupRef.current?.worldToLocal(hit);
      let delay = Math.random() * 0.05;
      const burst = Array.from({ length: STICKER_URLS.length }, (_, index) => {
        const particle = makeStickerParticle(index, true);
        particle.originX = hit.x;
        particle.originY = hit.y - STICKER_CONFIG.positionY;
        particle.emitAt = elapsed.current + delay;
        delay += 0.04 + Math.random() * 0.04;
        return particle;
      });
      const base = particles.current.filter((particle) => !particle.isOneShot || !particle.dead);
      const oneShots = base.filter((particle) => particle.isOneShot).sort((a, b) => b.emitAt - a.emitAt);
      particles.current = base.filter((particle) => !particle.isOneShot).concat(oneShots.slice(0, 372), burst);
    };
    const onCancel = () => { gesture = null; };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onCancel, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onCancel, true);
    };
  }, [camera, gl.domElement, plane, pointer, raycaster, size.width]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    elapsed.current += Math.min(delta, 0.1);
    const now = elapsed.current;
    const visible: StickerParticle[] = [];
    for (const particle of particles.current) {
      if (!particle.hasStarted) {
        if (now < particle.emitAt) continue;
        respawnSticker(particle, particle.isOneShot);
      }
      if (particle.dead) continue;
      particle.position.y -= particle.fallSpeed * Math.min(delta, 0.1);
      particle.position.x += Math.sin(now * STICKER_CONFIG.windFrequency + particle.windPhase) * particle.windAmplitude * Math.min(delta, 0.1);
      particle.rotation += particle.rotationSpeed * Math.min(delta, 0.1);
      const progress = (particle.startY - particle.position.y) / STICKER_CONFIG.fallDistance;
      particle.lifeScale = progress < 0.05 ? progress / 0.05 : progress > 0.9 ? (1 - progress) / 0.1 : 1;
      particle.lifeScale = THREE.MathUtils.clamp(particle.lifeScale, 0, 1);
      if (particle.position.y < particle.startY - STICKER_CONFIG.fallDistance) {
        if (particle.isOneShot) particle.dead = true;
        else {
          particle.textureIndex = Math.floor(Math.random() * atlas.aspects.length);
          particle.emitAt = now + 0.04 + Math.random() * 0.04;
          particle.hasStarted = false;
        }
        continue;
      }
      visible.push(particle);
    }
    visible.sort((a, b) => a.position.z - b.position.z);
    const uvRect = geometry.getAttribute("uvRect") as THREE.InstancedBufferAttribute;
    const count = Math.min(visible.length, 2048);
    for (let index = 0; index < count; index += 1) {
      const particle = visible[index];
      const scale = (particle.isOneShot ? STICKER_CONFIG.clickScale : STICKER_CONFIG.scale) * particle.lifeScale;
      dummy.position.copy(particle.position);
      dummy.rotation.set(0, 0, particle.rotation);
      dummy.scale.set(scale * (atlas.aspects[particle.textureIndex] ?? 1), scale, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      const offset = particle.textureIndex * 4;
      uvRect.setXYZW(index, atlas.uvRects[offset], atlas.uvRects[offset + 1], atlas.uvRects[offset + 2], atlas.uvRects[offset + 3]);
    }
    mesh.count = count;
    mesh.visible = count > 0;
    mesh.instanceMatrix.needsUpdate = true;
    uvRect.needsUpdate = true;
  });

  return (
    <group ref={groupRef}>
      <instancedMesh ref={meshRef} args={[geometry, material, 2048]} frustumCulled={false} />
    </group>
  );
}

function LensFlareRenderer({ dark }: { dark: boolean }) {
  const { camera, gl, scene, size } = useThree();
  const frame = useRef(0);
  const baseTarget = useRef(new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
    samples: 0,
  }));
  const flareTarget = useRef(new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  }));
  const passScene = useMemo(() => new THREE.Scene(), []);
  const passCamera = useMemo(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), []);
  const flareMaterial = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uResolution: { value: new THREE.Vector2(1, 1) },
      uEnabled: { value: 1 },
      uStarRays: { value: 6 },
      uIntensity: { value: 0.7 },
      uThreshold: { value: 0.99 },
      uStreakScale: { value: 8 },
      uHotspotPower: { value: 32 },
      uGate: { value: 0.88 },
      uTailColor: { value: new THREE.Color("#ffa300") },
    },
    vertexShader: fullscreenVertex,
    fragmentShader: lensFlareFragment,
    depthTest: false,
    depthWrite: false,
    transparent: false,
    toneMapped: false,
  }), []);
  const compositeMaterial = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      tBase: { value: null },
      tFlare: { value: null },
    },
    vertexShader: fullscreenVertex,
    fragmentShader: lensCompositeFragment,
    depthTest: false,
    depthWrite: false,
    transparent: false,
    toneMapped: false,
  }), []);
  const passMesh = useMemo(() => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flareMaterial), [flareMaterial]);

  useEffect(() => {
    passScene.add(passMesh);
    return () => {
      passScene.remove(passMesh);
    };
  }, [passMesh, passScene]);

  useEffect(() => {
    const drawingBuffer = gl.getDrawingBufferSize(new THREE.Vector2());
    const width = Math.max(1, Math.floor(drawingBuffer.x));
    const height = Math.max(1, Math.floor(drawingBuffer.y));
    baseTarget.current.setSize(width, height);
    flareTarget.current.setSize(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5)));
    flareMaterial.uniforms.uResolution.value.set(width, height);
    flareMaterial.uniforms.uStreakScale.value = 8 * (Math.max(1, size.width) / 1920) * (size.width < 1024 ? 2 : 1);
  }, [flareMaterial, gl, size.height, size.width]);

  useEffect(() => {
    flareMaterial.uniforms.uTailColor.value.set(dark ? "#1600ff" : "#ffa300");
  }, [dark, flareMaterial]);

  useEffect(() => () => {
    baseTarget.current.dispose();
    flareTarget.current.dispose();
    flareMaterial.dispose();
    compositeMaterial.dispose();
    passMesh.geometry.dispose();
  }, [compositeMaterial, flareMaterial, passMesh]);

  useFrame(() => {
    const previousTarget = gl.getRenderTarget();
    gl.setRenderTarget(baseTarget.current);
    gl.clear();
    gl.render(scene, camera);

    if (frame.current % 2 === 0) {
      flareMaterial.uniforms.tDiffuse.value = baseTarget.current.texture;
      passMesh.material = flareMaterial;
      gl.setRenderTarget(flareTarget.current);
      gl.clear();
      gl.render(passScene, passCamera);
    }
    frame.current += 1;

    compositeMaterial.uniforms.tBase.value = baseTarget.current.texture;
    compositeMaterial.uniforms.tFlare.value = flareTarget.current.texture;
    passMesh.material = compositeMaterial;
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(passScene, passCamera);
    gl.setRenderTarget(previousTarget);
  }, 998);

  return null;
}

const scrollOverlayFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uPixelSize;
  uniform float uRadiusScale;
  uniform vec2 uResolution;
  void main() {
    float a = clamp(uOpacity, 0.0, 1.0);
    vec2 normalizedPixelSize = vec2(
      uPixelSize / max(uResolution.x, 1.0),
      uPixelSize / max(uResolution.y, 1.0)
    );
    vec2 cellUV = fract(vUv / max(normalizedPixelSize, vec2(1e-6)));
    float radius = uRadiusScale * a;
    float distanceFromCenter = distance(cellUV, vec2(0.5));
    float aa = fwidth(distanceFromCenter) * 1.5;
    float circleMask = smoothstep(radius, radius - aa, distanceFromCenter);
    gl_FragColor = vec4(uColor, circleMask);
    #include <colorspace_fragment>
  }
`;

function ScrollOverlay({ dark }: { dark: boolean }) {
  const { size } = useThree();
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: fullscreenVertex,
    fragmentShader: scrollOverlayFragment,
    uniforms: {
      uColor: { value: new THREE.Color(dark ? "#0f1111" : "#fbfaf4") },
      uOpacity: { value: 0 },
      uPixelSize: { value: 4 },
      uRadiusScale: { value: 0.9 },
      uResolution: { value: new THREE.Vector2(size.width, size.height) },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  }), []);

  useEffect(() => {
    material.uniforms.uColor.value.set(dark ? "#0f1111" : "#fbfaf4");
  }, [dark, material]);
  useEffect(() => {
    material.uniforms.uResolution.value.set(Math.max(1, size.width), Math.max(1, size.height));
  }, [material, size.height, size.width]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => {
    material.uniforms.uOpacity.value = getScrollOverlayProgress();
  });

  return (
    <mesh renderOrder={10} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

type ModelMotion = {
  root: THREE.Group | null;
  rotation: THREE.Group | null;
  element: HTMLElement | null;
  position: [number, number, number];
  scrollSyncFactor: number;
  before: [number, number, number];
  settled: [number, number, number];
  after?: [number, number, number];
  scale: number;
};

function SceneModels() {
  const { camera, size, viewport } = useThree();
  const pointer = useSitePointer();
  const hello = useRef<THREE.Group>(null);
  const helloRotation = useRef<THREE.Group>(null);
  const cursor = useRef<THREE.Group>(null);
  const cursorRotation = useRef<THREE.Group>(null);
  const contact = useRef<THREE.Group>(null);
  const contactRotation = useRef<THREE.Group>(null);
  const cameraBase = useRef<THREE.Vector2 | null>(null);
  const parallax = useRef(new THREE.Vector3());
  const parallaxLook = useRef(new THREE.Vector3());
  const desiredParallax = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);
  const zero = useMemo(() => new THREE.Vector3(), []);
  const viewportPoint = useMemo(() => new THREE.Vector3(), []);
  const cameraReady = useRef(0);
  const lightRadius = Math.hypot(4, 9);
  const defaultLightAngle = Math.atan2(9, 4);
  const lightAngle = useRef(defaultLightAngle);
  const pointerLightAngle = useRef(defaultLightAngle);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);
  const pointerPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []);
  const pointerIntersection = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const aspect = size.width / Math.max(1, size.height);
    const horizontalFov = size.width >= 1024 ? 60 : 38;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(horizontalFov) / 2) / aspect));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }, [camera, size.height, size.width]);

  useFrame(({ clock }, delta) => {
    const scroller = getHomeScroller();
    const scrollTop = scroller?.scrollTop ?? 0;
    const viewportHeight = Math.max(1, scroller?.clientHeight ?? size.height);
    cameraBase.current ??= new THREE.Vector2(camera.position.x, camera.position.y);

    const overlayProgress = getScrollOverlayProgress();
    const cameraZ = THREE.MathUtils.lerp(24, 32, overlayProgress);
    cameraReady.current = Math.min(cameraReady.current + delta / 1.2, 1);
    const readyEase = 1 - (1 - cameraReady.current) ** 3;
    camera.position.z = THREE.MathUtils.lerp(cameraZ + 8, cameraZ, readyEase);

    const mobile = size.width < 1024;
    if (!mobile && cameraBase.current) {
      const x = (0.5 - pointer.uv.x) * 2;
      const y = (0.5 - pointer.uv.y) * 2;
      desiredParallax.set(x * 1.4, y * 1.4 * 0.6, 0);
      desiredLook.set(-desiredParallax.x * 0.12, -desiredParallax.y * 0.12, 0);
      const lag = pointer.inside ? 0.18 : 0.05;
      parallax.current.lerp(pointer.inside ? desiredParallax : zero, lag);
      parallaxLook.current.lerp(pointer.inside ? desiredLook : zero, lag);
      camera.position.x = pointer.inside ? cameraBase.current.x + parallax.current.x : cameraBase.current.x;
      camera.position.y = pointer.inside ? cameraBase.current.y + parallax.current.y : cameraBase.current.y;
      camera.lookAt(pointer.inside ? parallaxLook.current : zero);
    } else if (cameraBase.current) {
      camera.position.x = cameraBase.current.x;
      camera.position.y = cameraBase.current.y;
      camera.lookAt(0, 0, 0);
    }

    pointerNdc.set(pointer.uv.x * 2 - 1, pointer.uv.y * 2 - 1);
    raycaster.setFromCamera(pointerNdc, camera);
    const hit = raycaster.ray.intersectPlane(pointerPlane, pointerIntersection);
    if (!mobile && pointer.inside && hit && pointerIntersection.x ** 2 + pointerIntersection.y ** 2 > 1e-6) {
      pointerLightAngle.current = Math.atan2(-pointerIntersection.y, -pointerIntersection.x);
    }
    const targetLightAngle = !mobile && pointer.inside && hit ? pointerLightAngle.current : defaultLightAngle;
    const angleDelta = Math.atan2(
      Math.sin(targetLightAngle - lightAngle.current),
      Math.cos(targetLightAngle - lightAngle.current),
    );
    lightAngle.current += angleDelta * (1 - Math.exp(-6 * delta));
    const lightX = lightRadius * Math.cos(lightAngle.current);
    const lightY = lightRadius * Math.sin(lightAngle.current);

    const isDark = document.documentElement.classList.contains("dark");
    for (const group of [hello.current, cursor.current, contact.current]) {
      group?.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.ShaderMaterial)) return;
        node.material.uniforms.uTexture.value = refractionTexture;
        node.material.uniforms.uScreenResolutionPx.value.copy(refractionResolution);
        node.material.uniforms.uLight.value.set(lightX, lightY, 0.5);
        node.material.uniforms.uDark.value = isDark ? 1 : 0;
        node.material.uniforms.uLoop.value = mobile ? 2 : 3;
        node.material.uniforms.uShininess.value = isDark ? 100 : 120;
        node.material.uniforms.uDiffuseness.value = isDark ? 0.05 : 0.1;
        node.material.uniforms.uFresnelPower.value = isDark ? 3 : 1;
        node.material.uniforms.uFresnelStrength.value = isDark ? 0.72 : 0.24;
        node.material.uniforms.uBrightness.value = isDark ? 0.6 : 0.78;
        node.material.uniforms.uContrast.value = isDark ? 0.98 : 0.9;
        node.material.uniforms.uTintThicknessMaxAlpha.value = isDark ? 0.4 : 0.92;
        const tintA = node.material.userData[isDark ? "darkTintA" : "lightTintA"] as THREE.Color;
        const tintB = node.material.userData[isDark ? "darkTintB" : "lightTintB"] as THREE.Color;
        node.material.uniforms.uTintColorA.value.set(tintA.r, tintA.g, tintA.b, 1);
        node.material.uniforms.uTintColorB.value.set(tintB.r, tintB.g, tintB.b, 1);
      });
    }

    const floatOffset = mobile ? 0 : 0.18 * Math.sin(1.2 * clock.elapsedTime) + 0.06 * Math.sin(0.6 * clock.elapsedTime);
    const updateModel = ({ root, rotation, element, position, scrollSyncFactor, before, settled, after, scale }: ModelMotion) => {
      if (!root || !rotation || !element) return;
      const layout = readSectionLayout(element);
      const visible = isSectionInViewport(layout, scrollTop, viewportHeight);
      root.visible = visible;
      root.scale.setScalar(scale);
      if (!visible) return;
      const viewportWorldHeight = viewport.getCurrentViewport(camera, viewportPoint.set(0, 0, position[2])).height;
      root.position.set(
        position[0],
        scrollSyncedWorldY({ layout, scrollTop, viewportHeight, viewportWorldHeight, scrollSyncFactor }) + position[1] + floatOffset,
        position[2],
      );
      const progress = sectionEntryProgress(layout, scrollTop, viewportHeight);
      const target = before.map((value, index) => THREE.MathUtils.lerp(value, settled[index], progress.entry)) as [number, number, number];
      if (after) {
        for (let index = 0; index < 3; index += 1) {
          target[index] = THREE.MathUtils.lerp(target[index], after[index], progress.after);
        }
      }
      rotation.rotation.x = THREE.MathUtils.damp(rotation.rotation.x, target[0], 6, delta);
      rotation.rotation.y = THREE.MathUtils.damp(rotation.rotation.y, target[1], 6, delta);
      rotation.rotation.z = THREE.MathUtils.damp(rotation.rotation.z, target[2], 6, delta);
    };

    const radians = THREE.MathUtils.degToRad;
    const banner = document.querySelector<HTMLElement>(".home-hero");
    const footer = document.querySelector<HTMLElement>("#contact");
    updateModel({
      root: hello.current, rotation: helloRotation.current, element: banner,
      position: [-0.1, 0, 2], scrollSyncFactor: 0.72,
      before: [0, radians(240), 0], settled: [0, radians(4), 0], after: [0, radians(90), 0],
      scale: mobile ? 19 : 22,
    });
    updateModel({
      root: cursor.current, rotation: cursorRotation.current, element: banner,
      position: [mobile ? 6.6 : 11.6, mobile ? -5.6 : -4.2, -3], scrollSyncFactor: 0.72,
      before: [0, 0, 0], settled: [0, 0, 0], after: [0, radians(720), 0], scale: 0.1,
    });
    updateModel({
      root: contact.current, rotation: contactRotation.current, element: footer,
      position: [0, 0, 0], scrollSyncFactor: 1,
      before: [radians(-180), 0, 0], settled: [0, 0, 0], scale: 19,
    });
  });

  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight position={[4, 9, 5]} intensity={4.2} color="#d9edff" />
      <RecoveredModel
        url="/model/hello.gltf" tintA="#009dff" tintB="#ffffff" darkTintA="#64c3ff" darkTintB="#8e9dc4"
        modelRef={hello} rotationRef={helloRotation} initialRotation={[0, THREE.MathUtils.degToRad(240), 0]}
      />
      <RecoveredModel
        url="/model/cursor.glb" tintA="#009dff" tintB="#009dff" darkTintA="#64c3ff" darkTintB="#64c3ff"
        modelRef={cursor} rotationRef={cursorRotation} axisTilt={[0, 0, Math.PI / 4]} initialRotation={[0, 0, 0]}
      />
      <RecoveredModel
        url="/model/cnt.gltf" tintA="#ffffff" tintB="#009dff" darkTintA="#8e9dc4" darkTintB="#64c3ff"
        modelRef={contact} rotationRef={contactRotation} initialRotation={[-Math.PI, 0, 0]}
      />
    </>
  );
}

export function WebGLBackground({ dark }: { dark: boolean }) {
  return (
    <div className="webgl-background" aria-hidden="true">
      <Canvas
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      >
        <PerspectiveCamera makeDefault position={[0, 0, 22]} />
        <FluidBackground dark={dark} />
        <FallingStickers />
        <WorkImageLayers />
        <RefractionCapture />
        <SceneModels />
        <ScrollOverlay dark={dark} />
        <InteractivePostProcess dark={dark} />
      </Canvas>
    </div>
  );
}

useGLTF.preload("/model/hello.gltf");
useGLTF.preload("/model/cursor.glb");
useGLTF.preload("/model/cnt.gltf");

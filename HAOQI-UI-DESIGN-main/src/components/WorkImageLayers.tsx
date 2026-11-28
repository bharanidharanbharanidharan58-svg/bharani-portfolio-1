import { useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { getHomeScroller } from "../lib/siteMotion";

const layers = [
  ["/img/bharani_portrait.png", "/img/bharani_portrait.png"],
  ["/work/reunimos01.png", "/work/reunimos02.png"],
  ["/work/inspire_mono_01.png", "/work/inspire_mono_02.png"],
  ["/work/wasm01.png", "/work/wasm02.png"],
  ["/work/vs01.png", "/work/vs02.png"],
  ["/work/ds01.png", "/work/ds02.png"],
  ["/work/ali01.png", "/work/ali02.png"],
  ["/work/si.png", "/work/si02.png"],
  ["/work/c4.png", "/work/c4.png"],
  ["/work/s01.png", "/work/s02.png"],
  ["/work/sd01.png", "/work/sd02.png"],
] as const;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  uniform sampler2D mapHover;
  uniform vec4 uRect;
  uniform float uCurlStrength;
  uniform float uPolarityPositive;
  uniform float uLayerOpacity;
  uniform float uRevealProgress;
  uniform float uRevealSoftness;
  uniform float uRevealDirection;
  uniform float uHoverRevealProgress;
  uniform float uDotPixelSize;
  uniform vec2 uViewportPx;
  varying vec2 vUv;

  vec2 applyCurl(vec2 screenUv) {
    float centered = 2.0 * screenUv.y - 1.0;
    float profile = 1.0 - sqrt(max(0.0, 1.0 - centered * centered));
    float uvScale = 1.0 - profile * uCurlStrength;
    return vec2((screenUv.x - 0.5) * uvScale + 0.5, screenUv.y);
  }
  vec3 applyPolarity(vec3 rgb) {
    return mix(1.0 - rgb, rgb, clamp(uPolarityPositive, 0.0, 1.0));
  }
  float hoverDotCoverage(vec2 screenUv) {
    float hoverProgress = clamp(uHoverRevealProgress, 0.0, 1.0);
    if (hoverProgress <= 0.0) return 0.0;
    vec2 viewportPx = max(uViewportPx, vec2(1.0));
    float dotPx = max(2.0, uDotPixelSize);
    vec2 safeCellSize = max(vec2(dotPx) / viewportPx, vec2(1.0 / 4096.0));
    float rectWidthPx = max(uRect.z * viewportPx.x, 1.0);
    float rectHeightPx = max(uRect.w * viewportPx.y, 1.0);
    float rectAspect = max(rectWidthPx / rectHeightPx, 1e-5);
    vec2 localUv = (screenUv - uRect.xy) / uRect.zw;
    vec2 centered = localUv * 2.0 - 1.0;
    centered.x *= rectAspect;
    float distToCenter = length(centered);
    float maxRadius = sqrt(1.0 + rectAspect * rectAspect);
    float revealBand = max(length(safeCellSize) * 18.0, 0.08);
    float revealRadius = hoverProgress * (maxRadius + revealBand);
    float grow = smoothstep(0.0, 1.0, clamp((revealRadius - distToCenter) / revealBand, 0.0, 1.0));
    vec2 cellUv = fract(screenUv / safeCellSize);
    vec2 cellFromCenter = abs(cellUv - vec2(0.5));
    float squareExtent = mix(0.0, 0.5, grow);
    float squareDist = max(cellFromCenter.x, cellFromCenter.y);
    float squareAa = max(fwidth(squareDist), 0.0001) * 1.5;
    if (squareExtent <= squareAa) return 0.0;
    if (grow >= 0.999) return 1.0;
    return 1.0 - smoothstep(squareExtent - squareAa, squareExtent + squareAa, squareDist);
  }
  vec4 sampleSourceRgba(vec2 localUv, float hoverCoverage) {
    vec2 uv = clamp(localUv, 0.0, 1.0);
    vec4 baseColor = texture2D(map, uv);
    if (hoverCoverage < 0.001) return baseColor;
    return mix(baseColor, texture2D(mapHover, uv), clamp(hoverCoverage, 0.0, 1.0));
  }
  float edgeAaMask(vec2 uv, vec2 aaRef) {
    vec2 edgeDist = min(uv, 1.0 - uv);
    return smoothstep(0.0, aaRef.x, edgeDist.x) * smoothstep(0.0, aaRef.y, edgeDist.y);
  }
  void main() {
    vec2 distortedScreenUv = applyCurl(vUv);
    vec2 revealLocalUv = (vUv - uRect.xy) / uRect.zw;
    vec2 localUv = (distortedScreenUv - uRect.xy) / uRect.zw;
    vec2 aa = max(fwidth(localUv), vec2(1e-5));
    float revealProgress = clamp(uRevealProgress, 0.0, 1.0);
    float revealMask = 1.0;
    if (revealProgress <= 0.001) {
      revealMask = 0.0;
    } else if (revealProgress < 0.999) {
      float revealCoord = uRevealDirection < 0.0 ? 1.0 - revealLocalUv.x : revealLocalUv.x;
      float feather = max(uRevealSoftness, 0.0);
      revealMask = feather <= 0.0
        ? step(revealCoord, revealProgress)
        : 1.0 - smoothstep(revealProgress - feather, revealProgress + feather, revealCoord);
    }
    vec4 sourceColor = sampleSourceRgba(localUv, hoverDotCoverage(vUv));
    float alpha = sourceColor.a * edgeAaMask(localUv, aa) * revealMask * clamp(uLayerOpacity, 0.0, 1.0);
    if (alpha < 0.001) discard;
    gl_FragColor = vec4(applyPolarity(sourceColor.rgb), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function easeInOutCubic(value: number) {
  return value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2;
}

export function WorkImageLayers() {
  const urls = useMemo(() => layers.flatMap(([base, hover]) => [base, hover]), []);
  const textures = useTexture(urls);
  const { size } = useThree();
  const [reducedMotion, setReducedMotion] = useState(false);
  const meshes = useRef<Array<THREE.Mesh | null>>([]);
  const hoverProgress = useRef(new Float32Array(layers.length));
  const revealProgress = useRef(new Float32Array(layers.length));
  const previousScroll = useRef<number | null>(null);
  const smoothedVelocity = useRef(0);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const materials = useMemo(() => layers.map((_, index) => new THREE.ShaderMaterial({
    uniforms: {
      map: { value: textures[index * 2] },
      mapHover: { value: textures[index * 2 + 1] },
      uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uCurlStrength: { value: 0 },
      uPolarityPositive: { value: 0 },
      uLayerOpacity: { value: 1 },
      uRevealProgress: { value: 1 },
      uRevealSoftness: { value: 0 },
      uRevealDirection: { value: 1 },
      uHoverRevealProgress: { value: 0 },
      uDotPixelSize: { value: 18 },
      uViewportPx: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })), [textures]);
  const geometry = useMemo(() => new THREE.PlaneGeometry(2, 2), []);

  useEffect(() => {
    textures.forEach((texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
    });
    document.documentElement.classList.add("gpu-work-ready");
    return () => document.documentElement.classList.remove("gpu-work-ready");
  }, [textures]);

  useEffect(() => () => {
    materials.forEach((current) => current.dispose());
    geometry.dispose();
  }, [geometry, materials]);

  useFrame((_, frameDelta) => {
    const delta = Math.max(1 / 240, Math.min(frameDelta, 0.1));
    const scroller = getHomeScroller();
    const scrollTop = scroller?.scrollTop ?? 0;
    const lastScroll = previousScroll.current;
    previousScroll.current = scrollTop;
    const speed = lastScroll === null ? 0 : Math.abs(scrollTop - lastScroll) / delta;
    const normalizedVelocity = THREE.MathUtils.clamp(speed / 800, 0, 1);
    const tau = normalizedVelocity > smoothedVelocity.current ? 0.025 : 0.175;
    smoothedVelocity.current += (normalizedVelocity - smoothedVelocity.current) * (1 - Math.exp(-delta / tau));
    const curlStrength = smoothedVelocity.current * 0.06;
    const elements = document.querySelectorAll<HTMLElement>(".about-image-target, .work-image");
    materials.forEach((current, index) => {
      const mesh = meshes.current[index];
      const element = elements[index];
      if (!mesh || !element) return;
      const rect = element.getBoundingClientRect();
      const viewportHeight = Math.max(1, size.height);
      const viewportWidth = Math.max(1, size.width);
      const nearViewport = rect.bottom > -viewportHeight * 0.25 && rect.top < viewportHeight * 1.25;
      const farAway = rect.bottom < -viewportHeight * 2 || rect.top > viewportHeight * 3;
      if (!nearViewport || farAway || rect.width <= 0 || rect.height <= 0) {
        mesh.visible = false;
        revealProgress.current[index] = 0;
        current.uniforms.uPolarityPositive.value = 0;
        return;
      }
      mesh.visible = true;
      const hovered = index > 0 && (element.parentElement?.matches(":hover") ?? false);
      const hoverStep = delta / 0.42;
      hoverProgress.current[index] = hovered
        ? Math.min(1, hoverProgress.current[index] + hoverStep)
        : Math.max(0, hoverProgress.current[index] - hoverStep);
      current.uniforms.uRect.value.set(
        rect.left / viewportWidth,
        1 - (rect.top + rect.height) / viewportHeight,
        rect.width / viewportWidth,
        rect.height / viewportHeight,
      );
      current.uniforms.uCurlStrength.value = curlStrength;
      const intersectsViewport = rect.right > 0
        && rect.left < viewportWidth
        && rect.bottom > 0
        && rect.top < viewportHeight;
      if (!intersectsViewport) {
        revealProgress.current[index] = 0;
      } else if (reducedMotion) {
        revealProgress.current[index] = 1;
      } else {
        revealProgress.current[index] = Math.min(1, revealProgress.current[index] + delta / 0.8);
      }
      current.uniforms.uPolarityPositive.value = reducedMotion
        ? 1
        : easeInOutCubic(revealProgress.current[index]);
      current.uniforms.uHoverRevealProgress.value = 0.5 - 0.5 * Math.cos(Math.PI * hoverProgress.current[index]);
      current.uniforms.uViewportPx.value.set(viewportWidth, viewportHeight);
    });
  });

  return (
    <>
      {materials.map((current, index) => (
        <mesh
          ref={(node) => { meshes.current[index] = node; }}
          geometry={geometry}
          material={current}
          renderOrder={20}
          frustumCulled={false}
          visible={false}
          key={layers[index][0]}
        />
      ))}
    </>
  );
}

useTexture.preload(layers.flatMap(([base, hover]) => [base, hover]));

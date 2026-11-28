import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useSitePointer } from "../lib/siteMotion";

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Reconstructed from the production cursor material. The original expands the
// cursor until this polar stripe field fills the viewport.
const fragmentShader = /* glsl */ `
  precision highp float;

  uniform vec2 iResolution;
  uniform float iTime;
  uniform float uTravel;
  uniform vec3 uStripeColorA;
  uniform vec3 uStripeColorB;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  vec3 rgb2hsv(vec3 c) {
    vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    float e = 1.0e-10;
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
  }

  vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
  }

  void main() {
    vec2 R = iResolution;
    float baseScale = max(1.0, min(R.x, R.y));
    vec2 u = (gl_FragCoord.xy * 2.0 - R) / baseScale;

    const float cellDensity = 100.0;
    vec2 polar = vec2(atan(u.y, u.x) / 3.0, length(u));
    float angleCoord = (6.0 - polar.x) * cellDensity;
    float angleId = floor(angleCoord) + 0.5;
    float angleCell = abs(fract(angleCoord) - 0.5);
    float radialCoord = (6.0 - polar.y) * cellDensity;
    vec2 q = vec2(angleId, radialCoord);

    float travel = smoothstep(0.0, 1.0, uTravel);
    float keepProbability = mix(0.18, 1.0, travel);
    float scrollSpeed = mix(0.7, 3.6, travel);
    float trailLength = mix(2.7, 0.975, travel);
    float raySeq = fract((angleId + 0.5) * 0.61803398875);
    float keepMask = 1.0 - smoothstep(keepProbability - 0.025, keepProbability + 0.025, raySeq);

    float phaseBase = (q.y * 0.02 + q.x * 0.4) * fract(q.x * 0.61);
    vec4 spark = max(
      1.0 - fract(vec4(7.0, 6.0, 4.0, 0.0) * 0.02 + phaseBase + iTime * scrollSpeed) * trailLength,
      0.0
    );
    float channelMix = max(max(spark.r, spark.g), spark.b);
    float edge = max(fwidth(channelMix) * 1.5, 2.0 / max(R.y, 1.0));
    float star = smoothstep(0.12 - edge, 0.12 + edge, channelMix);
    float thinEdge = max(fwidth(angleCell) * 1.5, 0.002);
    float thinMask = 1.0 - smoothstep(0.13 - thinEdge, 0.13 + thinEdge, angleCell);
    star *= thinMask * keepMask;

    float radialBoost = pow(smoothstep(0.1, 1.0, polar.y), 1.25);
    float stripeBlend = hash21(vec2(angleId, 19.713));
    vec3 stripeRgb = mix(uStripeColorA, uStripeColorB, stripeBlend);
    vec3 hsvA = rgb2hsv(max(uStripeColorA, vec3(1e-5)));
    vec3 hsvB = rgb2hsv(max(uStripeColorB, vec3(1e-5)));
    float hueDistance = abs(hsvA.x - hsvB.x);
    hueDistance = min(hueDistance, 1.0 - hueDistance);
    float hueBand = clamp(hueDistance * 1.25 + 0.04, 0.07, 0.24);
    vec3 hsv = rgb2hsv(max(stripeRgb, vec3(1e-5)));
    float idHash = hash21(vec2(angleId, 6.18));
    float idHash2 = hash21(vec2(angleId, 91.7));
    hsv.x = fract(hsv.x + (idHash - 0.5) * hueBand * 2.0 + sin(iTime * scrollSpeed * 0.52 + angleId * 0.29 + idHash * 6.2831853) * hueBand * 0.85);
    hsv.y = clamp(hsv.y * mix(0.96, 1.06, idHash2), 0.0, 1.0);
    hsv.z = clamp(hsv.z * mix(0.97, 1.05, idHash), 0.0, 1.0);

    vec3 color = hsv2rgb(hsv) * mix(0.78, 1.0, smoothstep(0.14, 0.5, channelMix));
    color *= mix(0.0, 6.5, travel * 1.2) * radialBoost * star;
    gl_FragColor = vec4(color, 1.0);
  }
`;

const cursorVertexShader = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vEyeVector;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
    vWorldNormal = normalize(modelMatrix * vec4(normal, 0.0)).xyz;
    vEyeVector = normalize(worldPos.xyz - cameraPosition);
  }
`;

// The same screen-space stripe field is mapped onto the recovered cursor
// geometry while it grows to cover the viewport.
const cursorFragmentShader = /* glsl */ `
  precision highp float;

  uniform vec2 iResolution;
  uniform float iTime;
  uniform float uReveal;
  uniform float uTravel;
  uniform vec3 uAccentColor;
  uniform vec3 uStripeColorA;
  uniform vec3 uStripeColorB;
  varying vec3 vWorldNormal;
  varying vec3 vEyeVector;

  float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

  vec3 rgb2hsv(vec3 c) {
    vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
    vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
    float d = q.x - min(q.w, q.y);
    return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
  }

  vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
  }

  vec3 sampleHyperspace(vec2 fragCoord) {
    vec2 R = iResolution;
    float baseScale = max(1.0, min(R.x, R.y));
    vec2 u = (fragCoord * 2.0 - R) / baseScale;
    float travel = smoothstep(0.0, 1.0, uTravel);
    const float cellDensity = 100.0;
    vec2 polar = vec2(atan(u.y, u.x) / 3.0, length(u));
    float angleCoord = (6.0 - polar.x) * cellDensity;
    float angleId = floor(angleCoord) + 0.5;
    float angleCell = abs(fract(angleCoord) - 0.5);
    float radialCoord = (6.0 - polar.y) * cellDensity;
    vec2 q = vec2(angleId, radialCoord);
    float keepProbability = mix(0.18, 1.0, travel);
    float scrollSpeed = mix(0.7, 3.6, travel);
    float trailLength = mix(2.7, 0.975, travel);
    float raySeq = fract((angleId + 0.5) * 0.61803398875);
    float keepMask = 1.0 - smoothstep(keepProbability - 0.025, keepProbability + 0.025, raySeq);
    float phaseBase = (q.y * 0.02 + q.x * 0.4) * fract(q.x * 0.61);
    vec4 spark = max(1.0 - fract(vec4(7.0, 6.0, 4.0, 0.0) * 0.02 + phaseBase + iTime * scrollSpeed) * trailLength, 0.0);
    float channelMix = max(max(spark.r, spark.g), spark.b);
    float edge = max(fwidth(channelMix) * 1.5, 2.0 / max(R.y, 1.0));
    float star = smoothstep(0.12 - edge, 0.12 + edge, channelMix);
    float thinEdge = max(fwidth(angleCell) * 1.5, 0.002);
    star *= (1.0 - smoothstep(0.13 - thinEdge, 0.13 + thinEdge, angleCell)) * keepMask;
    float stripeBlend = hash21(vec2(angleId, 19.713));
    vec3 stripeRgb = mix(uStripeColorA, uStripeColorB, stripeBlend);
    vec3 hsvA = rgb2hsv(max(uStripeColorA, vec3(1e-5)));
    vec3 hsvB = rgb2hsv(max(uStripeColorB, vec3(1e-5)));
    float hueDistance = abs(hsvA.x - hsvB.x);
    hueDistance = min(hueDistance, 1.0 - hueDistance);
    float hueBand = clamp(hueDistance * 1.25 + 0.04, 0.07, 0.24);
    vec3 hsv = rgb2hsv(max(stripeRgb, vec3(1e-5)));
    float idHash = hash21(vec2(angleId, 6.18));
    hsv.x = fract(hsv.x + (idHash - 0.5) * hueBand * 2.0 + sin(iTime * scrollSpeed * 0.52 + angleId * 0.29 + idHash * 6.2831853) * hueBand * 0.85);
    vec3 color = hsv2rgb(hsv) * mix(0.78, 1.0, smoothstep(0.14, 0.5, channelMix));
    return color * mix(0.0, 6.5, travel * 1.2) * pow(smoothstep(0.1, 1.0, polar.y), 1.25) * star;
  }

  void main() {
    vec3 stripes = sampleHyperspace(gl_FragCoord.xy);
    float reveal = clamp(uReveal, 0.0, 1.0);
    float stripeLuma = dot(stripes, vec3(0.299, 0.587, 0.114));
    vec3 color = mix(uAccentColor, vec3(0.0), smoothstep(0.0, 0.88, reveal));
    float gapMask = (1.0 - smoothstep(0.035, 0.12, stripeLuma)) * reveal;
    color += stripes * reveal + uAccentColor * gapMask * 0.07 * (1.0 - smoothstep(0.68, 0.94, reveal));

    vec3 normal = normalize(vWorldNormal);
    if (!gl_FrontFacing) normal = -normal;
    vec3 eyeDir = normalize(vEyeVector);
    float gloss = mix(1.0, smoothstep(0.1, 0.48, stripeLuma), reveal);
    float fresnel = pow(1.0 - abs(dot(eyeDir, normal)), 6.0);
    color += fresnel * smoothstep(-0.5, 0.5, dot(normal, normalize(vec3(-1.0, 0.3, 1.0)))) * gloss;
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function HyperspacePlane({ travel }: { travel: number }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const { gl, size } = useThree();
  const uniforms = useMemo(() => ({
    iResolution: { value: new THREE.Vector2(1, 1) },
    iTime: { value: 0 },
    uTravel: { value: travel },
    uStripeColorA: { value: new THREE.Color("#009dff") },
    uStripeColorB: { value: new THREE.Color("#64c3ff") },
  }), [travel]);

  useFrame(({ clock }) => {
    if (!material.current) return;
    const pixelRatio = gl.getPixelRatio();
    material.current.uniforms.iResolution.value.set(size.width * pixelRatio, size.height * pixelRatio);
    material.current.uniforms.iTime.value = clock.getElapsedTime() * 0.42;
    material.current.uniforms.uTravel.value = travel;
  });

  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial ref={material} vertexShader={vertexShader} fragmentShader={fragmentShader} uniforms={uniforms} depthTest={false} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

export function HyperspaceVisual({ travel }: { travel: number }) {
  return (
    <div className="hyperspace-visual" aria-hidden="true">
      <Canvas dpr={[1, 2]} gl={{ alpha: false, antialias: false, powerPreference: "high-performance" }}>
        <HyperspacePlane travel={travel} />
      </Canvas>
    </div>
  );
}

function CursorModel() {
  const gltf = useGLTF("/model/cursor.glb");
  const group = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const { camera, gl, size, viewport } = useThree();
  const pointer = useSitePointer();
  const smoothedScale = useRef(0.1);
  const parallax = useRef(new THREE.Vector3());
  const parallaxLook = useRef(new THREE.Vector3());
  const desiredParallax = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);
  const zero = useMemo(() => new THREE.Vector3(), []);
  const model = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(clone);
    const center = bounds.getCenter(new THREE.Vector3());
    const radius = Math.max(bounds.getBoundingSphere(new THREE.Sphere()).radius, 1e-4);
    clone.position.sub(center);
    return { clone, radius };
  }, [gltf.scene]);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: cursorVertexShader,
    fragmentShader: cursorFragmentShader,
    uniforms: {
      iResolution: { value: new THREE.Vector2(1, 1) },
      iTime: { value: 0 },
      uReveal: { value: 0 },
      uTravel: { value: 0 },
      uAccentColor: { value: new THREE.Color("#009dff") },
      uStripeColorA: { value: new THREE.Color("#009dff") },
      uStripeColorB: { value: new THREE.Color("#64c3ff") },
    },
    side: THREE.FrontSide,
    depthWrite: false,
    toneMapped: false,
  }), []);

  useEffect(() => {
    model.clone.traverse((node) => {
      if (node instanceof THREE.Mesh) node.material = material;
    });
  }, [material, model.clone]);

  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const aspect = size.width / Math.max(1, size.height);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(60) / 2) / aspect));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }, [camera, size.height, size.width]);

  useFrame((_, delta) => {
    if (!group.current || !spin.current) return;
    if (size.width >= 1024) {
      desiredParallax.set((0.5 - pointer.uv.x) * 2 * 1.4, (0.5 - pointer.uv.y) * 2 * 1.4 * 0.6, 0);
      desiredLook.set(-desiredParallax.x * 0.12, -desiredParallax.y * 0.12, 0);
      const lag = pointer.inside ? 0.18 : 0.05;
      parallax.current.lerp(pointer.inside ? desiredParallax : zero, lag);
      parallaxLook.current.lerp(pointer.inside ? desiredLook : zero, lag);
      camera.position.x = pointer.inside ? parallax.current.x : 0;
      camera.position.y = pointer.inside ? parallax.current.y : 0;
      camera.lookAt(pointer.inside ? parallaxLook.current : zero);
    } else {
      camera.position.x = 0;
      camera.position.y = 0;
      camera.lookAt(0, 0, 0);
    }
    const pixelRatio = gl.getPixelRatio();
    material.uniforms.iResolution.value.set(size.width * pixelRatio, size.height * pixelRatio);
    const section = document.querySelector<HTMLElement>(".hyper-journey");
    const rect = section?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      group.current.visible = false;
      return;
    }

    const viewportHeight = Math.max(1, size.height);
    const centerY = viewportHeight * 0.5;
    const shrinkEnd = centerY + 120 - rect.height;
    const shrinkStart = Math.min(viewportHeight, shrinkEnd + viewportHeight);
    const beforeShrink = rect.top > shrinkStart;
    const shrinking = rect.top <= shrinkStart && rect.top > shrinkEnd;
    const shrinkT = rect.top <= shrinkEnd
      ? 1
      : rect.top >= shrinkStart
        ? 0
        : 1 - THREE.MathUtils.smoothstep(rect.top, shrinkEnd, shrinkStart);

    const currentViewport = viewport.getCurrentViewport(camera, new THREE.Vector3(0, 0, 0));
    const autoPeakScale = Math.hypot(currentViewport.width, currentViewport.height) * 1.64 / model.radius;
    const expansion = THREE.MathUtils.smoothstep(
      THREE.MathUtils.clamp((centerY - (rect.top + 120)) / viewportHeight, 0, 1),
      0,
      1,
    );
    const expandedScale = THREE.MathUtils.lerp(0.1, autoPeakScale, expansion);
    const targetScale = beforeShrink
      ? expandedScale
      : shrinking
        ? THREE.MathUtils.lerp(expandedScale, 0.1, shrinkT)
        : 0.1;
    smoothedScale.current = THREE.MathUtils.damp(smoothedScale.current, targetScale, 32, delta);
    group.current.scale.setScalar(smoothedScale.current);

    const reveal = THREE.MathUtils.clamp(
      (smoothedScale.current - 0.1) / Math.max(autoPeakScale - 0.1, 1e-6),
      0,
      1,
    );
    const scrollTime = 2 * THREE.MathUtils.clamp(
      (viewportHeight - rect.top) / Math.max(1, viewportHeight + rect.height),
      0,
      1,
    );
    material.uniforms.iTime.value = scrollTime;
    material.uniforms.uReveal.value = reveal;
    material.uniforms.uTravel.value = scrollTime / 2;

    let rotationY = 0;
    if (shrinking) {
      rotationY = Math.PI + THREE.MathUtils.clamp((shrinkT - 0.6) / 0.4, 0, 1) * Math.PI;
    } else if (beforeShrink) {
      rotationY = THREE.MathUtils.clamp(reveal / 0.4, 0, 1) * Math.PI;
    }
    spin.current.rotation.set(0, rotationY, 0);

    const topLimit = rect.top + 120;
    const bottomLimit = rect.bottom - 120;
    const screenY = beforeShrink
      ? Math.max(centerY, topLimit)
      : shrinking
        ? centerY
        : Math.min(centerY, bottomLimit);
    group.current.position.y = (0.5 - screenY / viewportHeight) * currentViewport.height;
    group.current.visible = rect.top < viewportHeight + 480 && rect.bottom > -720 && rect.bottom >= -315;
  });

  return (
    <group ref={group}>
      <group rotation={[0, 0, Math.PI / 4]}>
        <group ref={spin}>
          <group rotation={[0, 0, -Math.PI / 4]}>
            <primitive object={model.clone} />
          </group>
        </group>
      </group>
    </group>
  );
}

export function HyperCursorVisual({ progress, travel }: { progress: number; travel: number }) {
  void progress;
  void travel;
  return (
    <div className="manifesto-cursor-3d" aria-hidden="true">
      <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 32], fov: 40 }} gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}>
        <CursorModel />
      </Canvas>
    </div>
  );
}

useGLTF.preload("/model/cursor.glb");

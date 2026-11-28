import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// This combines the recovered radial mask with the production MaskedDots
// post-effect. Sampling the radial alpha at the center of every 16px cell is
// what makes the transition read as a clean field of expanding/shrinking dots.
const fragmentShader = /* glsl */ `
  precision highp float;

  uniform vec2 uResolution;
  uniform float uPixelSize;
  uniform float uFeather;
  uniform float uAspect;
  uniform float uHoleRadius;
  uniform float uProgress;
  uniform vec3 uOverlayColor;

  varying vec2 vUv;

  float radialMaskAlpha(vec2 uv) {
    vec2 p = uv * 2.0 - 1.0;
    if (uAspect > 1.0) {
      p.x *= uAspect;
    } else {
      p.y /= max(uAspect, 0.0001);
    }

    float d = length(p);
    float edge = max(uFeather, uHoleRadius * 0.12);
    float alphaHole = smoothstep(uHoleRadius, uHoleRadius + edge, d);
    float fillMix = smoothstep(0.92, 1.0, uProgress);
    return mix(alphaHole, 1.0, fillMix);
  }

  void main() {
    vec2 normalizedPixelSize = vec2(uPixelSize) / uResolution;
    vec2 cellId = floor(vUv / normalizedPixelSize);
    vec2 uvCellCenter = (cellId + vec2(0.5)) * normalizedPixelSize;
    float cellAlpha = clamp(radialMaskAlpha(uvCellCenter), 0.0, 1.0);

    vec2 cellUv = fract(vUv / normalizedPixelSize);
    float radius = 0.8 * cellAlpha;
    float distanceFromCenter = distance(cellUv, vec2(0.5));
    float aa = fwidth(distanceFromCenter) * 1.5;
    float dotMask = 1.0 - smoothstep(radius - aa, radius, distanceFromCenter);

    gl_FragColor = vec4(uOverlayColor * dotMask, dotMask);
    #include <colorspace_fragment>
  }
`;

type ScreenTransitionProps = {
  open: boolean;
  dark: boolean;
  initialProgress?: number;
  onComplete?: (open: boolean) => void;
  className?: string;
};

export function ScreenTransition({
  open,
  dark,
  initialProgress = 0,
  onComplete,
  className = "",
}: ScreenTransitionProps) {
  return (
    <div className={`screen-transition ${className}`.trim()} aria-hidden="true">
      <Canvas
        dpr={[1, 2]}
        frameloop="always"
        gl={{
          alpha: true,
          antialias: false,
          premultipliedAlpha: true,
          depth: false,
          stencil: false,
          powerPreference: "high-performance",
          preserveDrawingBuffer: false,
        }}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      >
        <DotMask
          open={open}
          dark={dark}
          initialProgress={initialProgress}
          onComplete={onComplete}
        />
      </Canvas>
    </div>
  );
}

function DotMask({
  open,
  dark,
  initialProgress,
  onComplete,
}: Omit<ScreenTransitionProps, "className"> & { initialProgress: number }) {
  const { gl, size } = useThree();
  const material = useRef<THREE.ShaderMaterial>(null);
  const progress = useRef(THREE.MathUtils.clamp(initialProgress, 0, 1));
  const startProgress = useRef(progress.current);
  const targetProgress = useRef(progress.current);
  const startTime = useRef<number | null>(null);
  const completed = useRef(true);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const uniforms = useMemo(() => ({
    uResolution: { value: new THREE.Vector2(1, 1) },
    uPixelSize: { value: 16 },
    uFeather: { value: 0.8 },
    uAspect: { value: 1 },
    uHoleRadius: { value: 0 },
    uProgress: { value: progress.current },
    uOverlayColor: { value: new THREE.Color(dark ? "#191b1b" : "#efede7") },
  }), []); // Uniform objects remain stable; values are updated per frame.

  useLayoutEffect(() => {
    const target = open ? 1 : 0;
    if (Math.abs(target - progress.current) < 0.0001) return;
    startProgress.current = progress.current;
    targetProgress.current = target;
    startTime.current = null;
    completed.current = false;
  }, [open]);

  useFrame(({ clock }) => {
    const currentMaterial = material.current;
    if (!currentMaterial) return;

    const pixelRatio = gl.getPixelRatio();
    const aspect = size.width / Math.max(1, size.height);
    const coverRadius = Math.sqrt(Math.max(aspect, 1 / aspect) ** 2 + 1);
    // R3F normalizes ShaderMaterial props during attachment, so always write to
    // the live material uniforms instead of assuming the input object identity
    // is preserved. The latter left the GPU stuck at the initial full-cover
    // values even though the animation ref itself was advancing.
    const liveUniforms = currentMaterial.uniforms;
    liveUniforms.uResolution.value.set(size.width * pixelRatio, size.height * pixelRatio);
    liveUniforms.uPixelSize.value = 16 * pixelRatio;
    liveUniforms.uAspect.value = aspect;
    liveUniforms.uOverlayColor.value.set(dark ? "#191b1b" : "#efede7");

    if (!completed.current) {
      const elapsed = clock.getElapsedTime();
      if (startTime.current === null) startTime.current = elapsed;
      const linear = THREE.MathUtils.clamp((elapsed - startTime.current) / 0.8, 0, 1);
      const eased = customCubic(linear);
      progress.current = THREE.MathUtils.lerp(startProgress.current, targetProgress.current, eased);
      if (linear >= 1 - 1e-6) {
        progress.current = targetProgress.current;
        completed.current = true;
        onCompleteRef.current?.(open);
      }
    }

    liveUniforms.uProgress.value = progress.current;
    liveUniforms.uHoleRadius.value = THREE.MathUtils.lerp(coverRadius, 0, progress.current);
  });

  return (
    <mesh renderOrder={2000} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        transparent
        premultipliedAlpha
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </mesh>
  );
}

// Exact cubic-bezier(0.66, 0, 0.01, 1) inversion recovered from module 29090.
function customCubic(value: number) {
  if (value <= 0) return 0;
  if (value >= 1) return 1;

  const sample = (time: number) => ((2.95 * time - 3.93) * time + 1.98) * time;
  const derivative = (time: number) => (8.85 * time - 7.86) * time + 1.98;
  let time = value;
  for (let index = 0; index < 8; index += 1) {
    const difference = sample(time) - value;
    if (Math.abs(difference) < 1e-7) break;
    const slope = derivative(time);
    if (Math.abs(slope) < 1e-7) break;
    time -= difference / slope;
  }

  if (Math.abs(sample(time) - value) >= 1e-7) {
    let low = 0;
    let high = 1;
    time = value;
    for (let index = 0; index < 20; index += 1) {
      const sampled = sample(time);
      if (Math.abs(sampled - value) < 1e-7) break;
      if (value > sampled) low = time;
      else high = time;
      time = (low + high) / 2;
    }
  }

  return (-2 * time + 3) * time * time;
}

import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { FALLINGWATER_CAMERA_STOPS, SEASON_MOODS } from '../domain/episodesCatalog'
import type {
  CameraStopId,
  EvaluatedShapeMesh,
  FloorFilterId,
  ParsedArchitecturalScene,
  ParsedLevelInfo,
  ParsedWall,
  ParsedZoneSlab,
  SeasonMoodId,
  VisualStyleMode,
} from '../domain/types'

export interface FallingwaterCanvas3DProps {
  scene: ParsedArchitecturalScene
  season: SeasonMoodId
  visualStyle: VisualStyleMode
  floorFilter: FloorFilterId
  explodeFactor: number
  cameraStop: CameraStopId
  autoOrbit?: boolean
}

const LEVEL_RANK: Record<ParsedLevelInfo['code'], number> = {
  L0: 0,
  L1: 1,
  L2: 2,
  L3: 3,
  ROOF: 4,
}

function isLevelVisible(code: ParsedLevelInfo['code'], filter: FloorFilterId): boolean {
  if (filter === 'all') return true
  const maxRank = LEVEL_RANK[filter]
  return LEVEL_RANK[code] <= maxRank
}

function levelExplodeOffset(code: ParsedLevelInfo['code'], explodeFactor: number): number {
  return LEVEL_RANK[code] * explodeFactor * 3.2
}

function CameraController({
  cameraStop,
  explodeFactor,
  controlsRef,
}: {
  cameraStop: CameraStopId
  explodeFactor: number
  controlsRef: React.RefObject<OrbitControlsImpl | null>
}) {
  const { camera } = useThree()
  const stop = FALLINGWATER_CAMERA_STOPS[cameraStop]
  const desiredPos = useRef(new THREE.Vector3(...stop.position))
  const desiredTarget = useRef(new THREE.Vector3(...stop.target))
  const activeTransition = useRef(true)

  useEffect(() => {
    const s = FALLINGWATER_CAMERA_STOPS[cameraStop]
    const pullBack = 1 + explodeFactor * 0.45
    desiredPos.current.set(
      s.position[0] * pullBack,
      s.position[1] + explodeFactor * 6.5,
      s.position[2] * pullBack
    )
    desiredTarget.current.set(s.target[0], s.target[1] + explodeFactor * 3.4, s.target[2])
    activeTransition.current = true
  }, [cameraStop, explodeFactor])

  useFrame((_, delta) => {
    if (!activeTransition.current) return
    const alpha = 1 - Math.exp(-delta * 4.2)
    camera.position.lerp(desiredPos.current, alpha)
    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget.current, alpha)
      controlsRef.current.update()
    }
    if (camera.position.distanceTo(desiredPos.current) < 0.08) {
      activeTransition.current = false
    }
  })

  return null
}

function CantileverZoneTray({
  slab,
  whitebox,
  snowActive,
}: {
  slab: ParsedZoneSlab
  whitebox: boolean
  snowActive: boolean
}) {
  const { floorGeo, trayGeo, snowGeo } = useMemo(() => {
    const shape = new THREE.Shape()
    slab.polygon.forEach(([x, z], idx) => {
      if (idx === 0) shape.moveTo(x, -z)
      else shape.lineTo(x, -z)
    })
    shape.closePath()

    for (const hole of slab.holes) {
      const holePath = new THREE.Path()
      hole.forEach(([hx, hz], idx) => {
        if (idx === 0) holePath.moveTo(hx, -hz)
        else holePath.lineTo(hx, -hz)
      })
      holePath.closePath()
      shape.holes.push(holePath)
    }

    const fGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: false,
    })
    fGeo.rotateX(-Math.PI / 2)

    const isCantileverLevel = slab.levelCode !== 'L0'
    const tGeo = isCantileverLevel
      ? new THREE.ExtrudeGeometry(shape, {
          depth: 0.36,
          bevelEnabled: true,
          bevelThickness: 0.03,
          bevelSize: 0.03,
          bevelSegments: 2,
        })
      : null
    if (tGeo) tGeo.rotateX(-Math.PI / 2)

    const sGeo =
      snowActive && slab.isOutdoor && slab.levelCode !== 'L0'
        ? new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false })
        : null
    if (sGeo) sGeo.rotateX(-Math.PI / 2)

    return { floorGeo: fGeo, trayGeo: tGeo, snowGeo: sGeo }
  }, [slab, snowActive])

  return (
    <group position={[0, slab.elevationY, 0]}>
      <mesh geometry={floorGeo} position={[0, 0.005, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          color={whitebox ? '#e7e5e4' : slab.color}
          roughness={whitebox ? 0.85 : slab.isOutdoor ? 0.65 : 0.38}
          metalness={0.04}
        />
      </mesh>
      {trayGeo && (
        <mesh geometry={trayGeo} position={[0, -0.36, 0]} castShadow receiveShadow>
          <meshStandardMaterial
            color={whitebox ? '#f5f5f4' : '#ead9bf'}
            roughness={0.58}
            metalness={0.03}
          />
        </mesh>
      )}
      {snowGeo && !whitebox && (
        <mesh geometry={snowGeo} position={[0, 0.065, 0]} receiveShadow>
          <meshStandardMaterial color="#f8fafc" roughness={0.9} />
        </mesh>
      )}
    </group>
  )
}

function ArchitecturalWallMesh({
  wall,
  whitebox,
  duskGlow,
  snowActive,
}: {
  wall: ParsedWall
  whitebox: boolean
  duskGlow: boolean
  snowActive: boolean
}) {
  const dx = wall.end[0] - wall.start[0]
  const dz = wall.end[1] - wall.start[1]
  const wallLen = Math.hypot(dx, dz)
  if (wallLen < 0.05) return null
  const angle = -Math.atan2(dz, dx)
  const cx = (wall.start[0] + wall.end[0]) / 2
  const cz = (wall.start[1] + wall.end[1]) / 2

  const sortedOps = [...wall.openings].sort((a, b) => a.alongM - b.alongM)
  const solidSpans: Array<{ x0: number; x1: number }> = []
  let cursor = 0
  for (const op of sortedOps) {
    const left = Math.max(0, op.alongM - op.width / 2)
    const right = Math.min(wallLen, op.alongM + op.width / 2)
    if (left > cursor + 0.03) {
      solidSpans.push({ x0: cursor, x1: left })
    }
    cursor = Math.max(cursor, right)
  }
  if (cursor < wallLen - 0.03) {
    solidSpans.push({ x0: cursor, x1: wallLen })
  }

  const wallMatColor = whitebox ? '#f5f5f4' : wall.color
  const wallRoughness = whitebox ? 0.85 : wall.isSandstone ? 0.88 : 0.56
  const isLowParapet = wall.height <= 1.25

  return (
    <group position={[cx, wall.elevationY, cz]} rotation={[0, angle, 0]}>
      {sortedOps.length === 0 ? (
        <mesh position={[0, wall.height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[wallLen, wall.height, wall.thickness]} />
          <meshStandardMaterial color={wallMatColor} roughness={wallRoughness} />
        </mesh>
      ) : (
        <>
          {solidSpans.map((sp, i) => {
            const w = sp.x1 - sp.x0
            const lx = (sp.x0 + sp.x1) / 2 - wallLen / 2
            return (
              <mesh key={`sp_${i}`} position={[lx, wall.height / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[w, wall.height, wall.thickness]} />
                <meshStandardMaterial color={wallMatColor} roughness={wallRoughness} />
              </mesh>
            )
          })}
          {sortedOps.map((op) => {
            const lx = op.alongM - wallLen / 2
            const sillH = op.sillHeight
            const headBottom = op.sillHeight + op.height
            const headH = Math.max(0, wall.height - headBottom)
            const touchesLeftCorner = op.alongM - op.width / 2 <= 0.08
            const touchesRightCorner = op.alongM + op.width / 2 >= wallLen - 0.08
            const frameColor = whitebox ? '#cbd5e1' : '#9b2c2c'

            return (
              <group key={op.id}>
                {sillH > 0.03 && (
                  <mesh position={[lx, sillH / 2, 0]} castShadow receiveShadow>
                    <boxGeometry args={[op.width, sillH, wall.thickness]} />
                    <meshStandardMaterial color={wallMatColor} roughness={wallRoughness} />
                  </mesh>
                )}
                {headH > 0.03 && (
                  <mesh position={[lx, headBottom + headH / 2, 0]} castShadow receiveShadow>
                    <boxGeometry args={[op.width, headH, wall.thickness]} />
                    <meshStandardMaterial color={wallMatColor} roughness={wallRoughness} />
                  </mesh>
                )}
                <mesh position={[lx, sillH + op.height / 2, 0]}>
                  <boxGeometry args={[op.width, op.height, 0.04]} />
                  <meshPhysicalMaterial
                    color={whitebox ? '#e2e8f0' : duskGlow ? '#fde68a' : '#bae6fd'}
                    emissive={whitebox ? '#000000' : duskGlow ? '#f59e0b' : '#38bdf8'}
                    emissiveIntensity={whitebox ? 0 : duskGlow ? 0.85 : 0.14}
                    transparent
                    opacity={whitebox ? 0.42 : duskGlow ? 0.78 : 0.46}
                    roughness={0.08}
                    metalness={0.1}
                  />
                </mesh>
                {[0.33, 0.67].map((r, idx) => (
                  <mesh
                    key={`mullion_${idx}`}
                    position={[lx, sillH + op.height * r, 0]}
                  >
                    <boxGeometry args={[op.width, 0.035, 0.07]} />
                    <meshStandardMaterial color={frameColor} metalness={0.35} roughness={0.4} />
                  </mesh>
                ))}
                {!touchesLeftCorner && (
                  <mesh position={[lx - op.width / 2 + 0.02, sillH + op.height / 2, 0]}>
                    <boxGeometry args={[0.04, op.height, 0.075]} />
                    <meshStandardMaterial color={frameColor} metalness={0.35} roughness={0.4} />
                  </mesh>
                )}
                {!touchesRightCorner && (
                  <mesh position={[lx + op.width / 2 - 0.02, sillH + op.height / 2, 0]}>
                    <boxGeometry args={[0.04, op.height, 0.075]} />
                    <meshStandardMaterial color={frameColor} metalness={0.35} roughness={0.4} />
                  </mesh>
                )}
              </group>
            )
          })}
        </>
      )}

      {isLowParapet && (
        <RoundedBox
          args={[wallLen + 0.04, 0.09, wall.thickness + 0.06]}
          radius={0.035}
          smoothness={2}
          position={[0, wall.height + 0.02, 0]}
          castShadow
        >
          <meshStandardMaterial
            color={whitebox ? '#f5f5f4' : snowActive ? '#f8fafc' : '#efe1c9'}
            roughness={0.55}
          />
        </RoundedBox>
      )}
    </group>
  )
}

function ProceduralItemMesh({
  mesh,
  whitebox,
  waterColor,
}: {
  mesh: EvaluatedShapeMesh
  whitebox: boolean
  waterColor: string
}) {
  const pulseRef = useRef<THREE.MeshStandardMaterial | null>(null)
  const isWaterfallSheet = mesh.slotId === 'waterfall_foam'
  const isStreamWater = mesh.slotId === 'stream_water'
  const isEmber = mesh.slotId === 'ember'

  useFrame(({ clock }) => {
    if (!pulseRef.current || whitebox) return
    const t = clock.getElapsedTime()
    if (isWaterfallSheet) {
      pulseRef.current.emissiveIntensity = 0.24 + Math.sin(t * 5.5 + mesh.position[0]) * 0.12
    } else if (isEmber) {
      pulseRef.current.emissiveIntensity = 1.6 + Math.sin(t * 7.0) * 0.45
    }
  })

  const resolvedColor = whitebox
    ? '#f5f5f4'
    : isStreamWater
      ? waterColor
      : mesh.color

  const mat = (
    <meshStandardMaterial
      ref={pulseRef}
      color={resolvedColor}
      emissive={
        whitebox
          ? '#000000'
          : isWaterfallSheet
            ? '#bae6fd'
            : isEmber
              ? '#ea580c'
              : '#000000'
      }
      emissiveIntensity={whitebox ? 0 : isWaterfallSheet ? 0.25 : isEmber ? 1.6 : 0}
      roughness={
        whitebox ? 0.85 : isStreamWater || isWaterfallSheet ? 0.14 : mesh.finish === 'wood' ? 0.48 : 0.65
      }
      metalness={whitebox ? 0.02 : mesh.finish === 'metal' ? 0.55 : isStreamWater ? 0.18 : 0.04}
      transparent={!whitebox && (isStreamWater || isWaterfallSheet)}
      opacity={!whitebox && isStreamWater ? 0.86 : !whitebox && isWaterfallSheet ? 0.9 : 1}
    />
  )

  if (mesh.primitive === 'roundedBox') {
    return (
      <RoundedBox
        args={mesh.size}
        radius={0.05}
        smoothness={2}
        position={mesh.position}
        castShadow
        receiveShadow
      >
        {mat}
      </RoundedBox>
    )
  }

  if (mesh.primitive === 'cylinder') {
    const r = mesh.size[0] / 2
    return (
      <mesh position={mesh.position} castShadow receiveShadow>
        <cylinderGeometry args={[r, r, mesh.size[1], 18]} />
        {mat}
      </mesh>
    )
  }

  if (mesh.primitive === 'ellipsoid') {
    return (
      <mesh
        position={mesh.position}
        scale={[mesh.size[0] / 2, mesh.size[1] / 2, mesh.size[2] / 2]}
        castShadow
      >
        <sphereGeometry args={[1, 18, 18]} />
        {mat}
      </mesh>
    )
  }

  return (
    <mesh position={mesh.position} castShadow receiveShadow>
      <boxGeometry args={mesh.size} />
      {mat}
    </mesh>
  )
}

function AnimatedWaterfallParticles({ whitebox }: { whitebox: boolean }) {
  const groupRef = useRef<THREE.Group | null>(null)
  const drops = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        x: -3.2 + (i % 7) * 1.12 + ((i * 17) % 5) * 0.07,
        phase: (i * 0.37) % 1,
        speed: 0.72 + (i % 4) * 0.14,
        w: 0.28 + (i % 3) * 0.12,
      })),
    []
  )

  useFrame(({ clock }) => {
    if (!groupRef.current) return
    const t = clock.getElapsedTime()
    groupRef.current.children.forEach((child, idx) => {
      const spec = drops[idx]
      if (!spec) return
      const p = (spec.phase + t * spec.speed) % 1
      child.position.set(spec.x, -1.05 - p * 2.25, -2.42 - p * 0.22)
      const s = 0.65 + Math.sin(p * Math.PI) * 0.55
      child.scale.set(1, s, 1)
    })
  })

  return (
    <group ref={groupRef}>
      {drops.map((d, i) => (
        <mesh key={i} position={[d.x, -2.0, -2.5]}>
          <boxGeometry args={[d.w, 0.55, 0.12]} />
          <meshStandardMaterial
            color={whitebox ? '#cbd5e1' : '#f0f9ff'}
            emissive={whitebox ? '#000000' : '#bae6fd'}
            emissiveIntensity={whitebox ? 0 : 0.35}
            transparent
            opacity={whitebox ? 0.45 : 0.78}
            roughness={0.15}
          />
        </mesh>
      ))}
    </group>
  )
}

function BearRunForestContext({
  foliagePalette,
  whitebox,
  snowActive,
}: {
  foliagePalette: [string, string, string]
  whitebox: boolean
  snowActive: boolean
}) {
  const trees = useMemo(
    () => [
      { pos: [-15.5, -3.4, -1.5] as [number, number, number], h: 9.2, r: 3.1, cIdx: 0 },
      { pos: [-16.8, -3.4, 5.2] as [number, number, number], h: 10.6, r: 3.5, cIdx: 1 },
      { pos: [-11.8, 0.2, 11.6] as [number, number, number], h: 9.8, r: 3.3, cIdx: 2 },
      { pos: [15.2, -3.4, -2.2] as [number, number, number], h: 9.0, r: 3.0, cIdx: 1 },
      { pos: [16.4, -3.4, 4.8] as [number, number, number], h: 10.2, r: 3.4, cIdx: 0 },
      { pos: [12.2, 0.2, 11.8] as [number, number, number], h: 9.4, r: 3.0, cIdx: 2 },
      { pos: [-5.8, 1.0, 13.8] as [number, number, number], h: 11.2, r: 3.8, cIdx: 0 },
      { pos: [2.4, 1.0, 14.2] as [number, number, number], h: 10.8, r: 3.6, cIdx: 1 },
    ],
    []
  )

  return (
    <group>
      <mesh position={[0, 1.6, 14.2]} receiveShadow castShadow>
        <boxGeometry args={[42, 10.2, 9.5]} />
        <meshStandardMaterial
          color={whitebox ? '#e2e8f0' : snowActive ? '#cbd5e1' : '#574c41'}
          roughness={0.92}
        />
      </mesh>
      <RoundedBox
        args={[7.5, 2.2, 14]}
        radius={0.4}
        smoothness={2}
        position={[-16.2, -2.3, 3.5]}
        receiveShadow
      >
        <meshStandardMaterial
          color={whitebox ? '#e2e8f0' : snowActive ? '#d1d5db' : '#52473c'}
          roughness={0.92}
        />
      </RoundedBox>
      <RoundedBox
        args={[7.5, 2.2, 14]}
        radius={0.4}
        smoothness={2}
        position={[16.2, -2.3, 3.5]}
        receiveShadow
      >
        <meshStandardMaterial
          color={whitebox ? '#e2e8f0' : snowActive ? '#d1d5db' : '#52473c'}
          roughness={0.92}
        />
      </RoundedBox>

      {trees.map((t, idx) => (
        <group key={idx} position={t.pos}>
          <mesh position={[0, t.h * 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.28, t.h * 0.7, 10]} />
            <meshStandardMaterial color={whitebox ? '#cbd5e1' : '#3f2e21'} roughness={0.9} />
          </mesh>
          <mesh position={[0, t.h * 0.72, 0]} castShadow>
            <dodecahedronGeometry args={[t.r, 1]} />
            <meshStandardMaterial
              color={whitebox ? '#f1f5f9' : foliagePalette[t.cIdx]}
              roughness={0.82}
              transparent={whitebox}
              opacity={whitebox ? 0.45 : 1}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function FallingwaterCanvas3D({
  scene,
  season,
  visualStyle,
  floorFilter,
  explodeFactor,
  cameraStop,
  autoOrbit = false,
}: FallingwaterCanvas3DProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const mood = SEASON_MOODS[season]
  const whitebox = visualStyle === 'whitebox'
  const duskGlow = !whitebox && (season === 'dusk' || season === 'winter')

  const bgHex = whitebox ? '#f5f5f4' : mood.skyBg
  const fogHex = whitebox ? '#e7e5e4' : mood.fogColor

  return (
    <div className="relative h-full w-full overflow-hidden isolate">
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ preserveDrawingBuffer: true, antialias: true }}
        camera={{ position: [-14.2, 0.8, -16.2], fov: 42, near: 0.2, far: 220 }}
      >
        <color attach="background" args={[bgHex]} />
        <fog attach="fog" args={[fogHex, 26, 82]} />

        <ambientLight intensity={whitebox ? 0.95 : mood.ambientIntensity} />
        <directionalLight
          position={whitebox ? [20, 32, -18] : mood.sunPosition}
          intensity={whitebox ? 1.35 : mood.sunIntensity}
          color={whitebox ? '#ffffff' : mood.sunColor}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={1}
          shadow-camera-far={90}
          shadow-camera-left={-24}
          shadow-camera-right={24}
          shadow-camera-top={24}
          shadow-camera-bottom={-24}
        />

        {!whitebox && (
          <>
            <pointLight
              position={[0.2, 1.8 + levelExplodeOffset('L1', explodeFactor), -1.2]}
              intensity={mood.interiorGlowIntensity * 8}
              distance={15}
              color="#ffb259"
            />
            <pointLight
              position={[0.4, 4.5 + levelExplodeOffset('L2', explodeFactor), 0.2]}
              intensity={mood.interiorGlowIntensity * 5.5}
              distance={12}
              color="#ffba6b"
            />
            <pointLight
              position={[0, -2.0, -3.5]}
              intensity={2.4}
              distance={14}
              color="#7dd3fc"
            />
          </>
        )}

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -3.48, 0]} receiveShadow>
          <planeGeometry args={[120, 120]} />
          <meshStandardMaterial
            color={whitebox ? '#e7e5e4' : mood.snowActive ? '#334155' : '#1c2526'}
            roughness={0.88}
          />
        </mesh>

        <BearRunForestContext
          foliagePalette={mood.foliagePalette}
          whitebox={whitebox}
          snowActive={!whitebox && mood.snowActive}
        />

        {(['L0', 'L1', 'L2', 'L3', 'ROOF'] as const).map((lvlCode) => {
          if (!isLevelVisible(lvlCode, floorFilter)) return null
          const dy = levelExplodeOffset(lvlCode, explodeFactor)

          return (
            <group key={lvlCode} position={[0, dy, 0]}>
              {scene.slabs
                .filter((s) => s.levelCode === lvlCode)
                .map((slab) => (
                  <CantileverZoneTray
                    key={slab.id}
                    slab={slab}
                    whitebox={whitebox}
                    snowActive={mood.snowActive}
                  />
                ))}

              {scene.walls
                .filter((w) => w.levelCode === lvlCode)
                .map((wall) => (
                  <ArchitecturalWallMesh
                    key={wall.id}
                    wall={wall}
                    whitebox={whitebox}
                    duskGlow={duskGlow}
                    snowActive={mood.snowActive}
                  />
                ))}

              {scene.columns
                .filter((c) => c.levelCode === lvlCode)
                .map((col) => (
                  <mesh
                    key={col.id}
                    position={[col.x, col.elevationY + col.height / 2, col.z]}
                    castShadow
                    receiveShadow
                  >
                    <boxGeometry args={[col.width, col.height, col.depth]} />
                    <meshStandardMaterial
                      color={whitebox ? '#e7e5e4' : col.color}
                      roughness={0.62}
                    />
                  </mesh>
                ))}

              {scene.stairs
                .filter((st) => st.levelCode === lvlCode)
                .map((st) => {
                  const stepCount = Math.max(6, st.steps)
                  const stepRise = st.height / stepCount
                  const stepRun = st.length / stepCount
                  const isStreamHatch = st.levelCode === 'L0'
                  return (
                    <group
                      key={st.id}
                      position={[st.x, st.elevationY, st.z]}
                      rotation={[0, st.rotationRad, 0]}
                    >
                      {Array.from({ length: stepCount }, (_, idx) => {
                        const ty = (idx + 0.5) * stepRise
                        const tz = (idx + 0.5) * stepRun
                        return (
                          <group key={idx}>
                            <mesh position={[0, ty, tz]} castShadow receiveShadow>
                              <boxGeometry args={[st.width, 0.06, stepRun * 1.05]} />
                              <meshStandardMaterial
                                color={whitebox ? '#e7e5e4' : st.treadColor}
                                roughness={0.55}
                              />
                            </mesh>
                            {isStreamHatch && (
                              <>
                                <mesh
                                  position={[
                                    -st.width / 2 + 0.04,
                                    ty + (st.height - ty) / 2,
                                    tz,
                                  ]}
                                >
                                  <cylinderGeometry args={[0.014, 0.014, st.height - ty, 8]} />
                                  <meshStandardMaterial
                                    color={whitebox ? '#94a3b8' : st.railingColor}
                                    metalness={0.5}
                                  />
                                </mesh>
                                <mesh
                                  position={[
                                    st.width / 2 - 0.04,
                                    ty + (st.height - ty) / 2,
                                    tz,
                                  ]}
                                >
                                  <cylinderGeometry args={[0.014, 0.014, st.height - ty, 8]} />
                                  <meshStandardMaterial
                                    color={whitebox ? '#94a3b8' : st.railingColor}
                                    metalness={0.5}
                                  />
                                </mesh>
                              </>
                            )}
                          </group>
                        )
                      })}
                    </group>
                  )
                })}

              {scene.roofs
                .filter((r) => r.levelCode === lvlCode)
                .map((roof) => (
                  <RoundedBox
                    key={roof.id}
                    args={[roof.width + 1.4, roof.thickness, roof.depth + 1.4]}
                    radius={0.05}
                    smoothness={2}
                    position={[roof.centerX, roof.elevationY + roof.thickness / 2, roof.centerZ]}
                    castShadow
                    receiveShadow
                  >
                    <meshStandardMaterial
                      color={
                        whitebox
                          ? '#f5f5f4'
                          : mood.snowActive
                            ? '#f8fafc'
                            : roof.color
                      }
                      roughness={0.58}
                    />
                  </RoundedBox>
                ))}

              {scene.proceduralNodes
                .filter((pn) => pn.levelCode === lvlCode)
                .map((pn) => {
                  const rotOffset = pn.name.includes('Hearth') ? Math.PI : 0
                  return (
                    <group
                      key={pn.id}
                      position={[
                        pn.position[0],
                        pn.elevationY + pn.position[1],
                        pn.position[2],
                      ]}
                      rotation={[0, pn.rotationY + rotOffset, 0]}
                    >
                      {pn.meshes.map((m) => (
                        <ProceduralItemMesh
                          key={m.key}
                          mesh={m}
                          whitebox={whitebox}
                          waterColor={mood.waterColor}
                        />
                      ))}
                    </group>
                  )
                })}

              {lvlCode === 'L0' && <AnimatedWaterfallParticles whitebox={whitebox} />}
            </group>
          )
        })}

        <CameraController
          cameraStop={cameraStop}
          explodeFactor={explodeFactor}
          controlsRef={controlsRef}
        />
        <OrbitControls
          ref={controlsRef}
          makeDefault
          autoRotate={autoOrbit}
          autoRotateSpeed={0.55}
          maxPolarAngle={Math.PI / 2 + 0.08}
          minDistance={4}
          maxDistance={68}
        />
      </Canvas>
    </div>
  )
}

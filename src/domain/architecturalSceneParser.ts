import type {
  EvaluatedShapeMesh,
  ParsedArchitecturalScene,
  ParsedColumnNode,
  ParsedLevelInfo,
  ParsedOpening,
  ParsedProceduralNode,
  ParsedRoofBox,
  ParsedStairNode,
  ParsedWall,
  ParsedZoneSlab,
} from './types'

type ExprValue = number | string | { op: string; args: ExprValue[] }

function evalExpr(expr: ExprValue, env: Record<string, number>): number {
  if (typeof expr === 'number') return expr
  if (typeof expr === 'string') return env[expr] ?? 0
  const vals = (expr.args ?? []).map((a) => evalExpr(a, env))
  switch (expr.op) {
    case 'add':
      return vals.reduce((acc, v) => acc + v, 0)
    case 'sub':
      return vals.length === 1 ? -vals[0] : (vals[0] ?? 0) - (vals[1] ?? 0)
    case 'mul':
      return vals.reduce((acc, v) => acc * v, 1)
    case 'div':
      return vals[1] ? (vals[0] ?? 0) / vals[1] : 0
    case 'mod':
      return vals[1] ? (((vals[0] ?? 0) % vals[1]) + vals[1]) % vals[1] : 0
    case 'floor':
      return Math.floor(vals[0] ?? 0)
    case 'min':
      return Math.min(...vals)
    case 'max':
      return Math.max(...vals)
    default:
      return 0
  }
}

function evaluateRecipeMeshes(
  recipe: Record<string, unknown>,
  overrideParams: Record<string, number>
): EvaluatedShapeMesh[] {
  const paramsList = Array.isArray(recipe.parameters) ? recipe.parameters : []
  const baseEnv: Record<string, number> = {}
  for (const p of paramsList) {
    if (p && typeof p === 'object' && 'id' in p && 'default' in p) {
      const id = String((p as { id: unknown }).id)
      const def = Number((p as { default: unknown }).default)
      baseEnv[id] = overrideParams[id] ?? def
    }
  }

  const slotMap = new Map<string, { color: string; finish?: string }>()
  const slotsList = Array.isArray(recipe.slots) ? recipe.slots : []
  for (const s of slotsList) {
    if (s && typeof s === 'object' && 'id' in s) {
      const rec = s as { id: string; color?: string; finish?: string }
      slotMap.set(rec.id, { color: rec.color ?? '#d6cbb8', finish: rec.finish })
    }
  }

  const meshes: EvaluatedShapeMesh[] = []
  const parts = Array.isArray(recipe.parts) ? recipe.parts : []
  for (const part of parts) {
    if (!part || typeof part !== 'object') continue
    const partObj = part as {
      id: string
      count?: ExprValue
      shapes?: Array<Record<string, unknown>>
    }
    const count = Math.max(0, Math.min(64, Math.round(evalExpr(partObj.count ?? 1, baseEnv))))
    const shapes = Array.isArray(partObj.shapes) ? partObj.shapes : []
    for (let idx = 0; idx < count; idx++) {
      const env = { ...baseEnv, index: idx }
      for (const shape of shapes) {
        const primRaw = String(shape.primitive ?? 'box')
        const primitive: EvaluatedShapeMesh['primitive'] =
          primRaw === 'roundedBox' || primRaw === 'cylinder' || primRaw === 'ellipsoid'
            ? primRaw
            : 'box'
        const slotId = String(shape.slot ?? '')
        const slotInfo = slotMap.get(slotId) ?? { color: '#d6cbb8' }
        const sizeArr = Array.isArray(shape.size) ? (shape.size as ExprValue[]) : [1, 1, 1]
        const posArr = Array.isArray(shape.position) ? (shape.position as ExprValue[]) : [0, 0, 0]

        meshes.push({
          key: `${partObj.id}_${idx}_${String(shape.id ?? 'shape')}`,
          primitive,
          slotId,
          color: slotInfo.color,
          finish: slotInfo.finish,
          size: [
            evalExpr(sizeArr[0] ?? 1, env),
            evalExpr(sizeArr[1] ?? 1, env),
            evalExpr(sizeArr[2] ?? 1, env),
          ],
          position: [
            evalExpr(posArr[0] ?? 0, env),
            evalExpr(posArr[1] ?? 0, env),
            evalExpr(posArr[2] ?? 0, env),
          ],
        })
      }
    }
  }

  return meshes
}

function resolveLevelCode(name: string, floorIndex: number): ParsedLevelInfo['code'] {
  if (name.startsWith('L0')) return 'L0'
  if (name.startsWith('L1')) return 'L1'
  if (name.startsWith('L2')) return 'L2'
  if (name.startsWith('L3')) return 'L3'
  if (name.toLowerCase().includes('roof')) return 'ROOF'
  if (floorIndex < 0) return 'L0'
  if (floorIndex === 0) return 'L1'
  if (floorIndex === 1) return 'L2'
  if (floorIndex === 2) return 'L3'
  return 'ROOF'
}

const LEVEL_ELEVATION_MAP: Record<ParsedLevelInfo['code'], { y: number; h: number }> = {
  L0: { y: -3.4, h: 3.4 },
  L1: { y: 0.0, h: 3.0 },
  L2: { y: 3.0, h: 2.85 },
  L3: { y: 5.85, h: 2.75 },
  ROOF: { y: 8.6, h: 0.35 },
}

export function parseArchitecturalScene(raw: unknown): ParsedArchitecturalScene {
  const root = (raw && typeof raw === 'object' ? raw : {}) as {
    nodes?: Record<string, Record<string, unknown>>
  }
  const nodes = root.nodes ?? {}
  const allNodes = Object.values(nodes)

  const levelById = new Map<string, ParsedLevelInfo>()
  const levels: ParsedLevelInfo[] = []

  let rawLevelIdx = 0
  for (const node of allNodes) {
    if (node.type === 'level') {
      const name = String(node.name ?? `Level ${rawLevelIdx}`)
      const floorIndex = typeof node.floorIndex === 'number' ? node.floorIndex : rawLevelIdx - 1
      const code = resolveLevelCode(name, floorIndex)
      const defaults = LEVEL_ELEVATION_MAP[code]
      const info: ParsedLevelInfo = {
        id: String(node.id),
        code,
        name,
        floorIndex,
        elevationY: defaults.y,
        heightM: typeof node.height === 'number' ? node.height : defaults.h,
      }
      levelById.set(info.id, info)
      levels.push(info)
      rawLevelIdx++
    }
  }

  function findNodeLevel(node: Record<string, unknown>): ParsedLevelInfo {
    let cur: Record<string, unknown> | undefined = node
    for (let depth = 0; depth < 6 && cur; depth++) {
      const pid: string = String(cur.levelId ?? cur.parentId ?? '')
      const hit = levelById.get(pid)
      if (hit) return hit
      cur = nodes[pid]
    }
    return {
      id: 'fallback-l1',
      code: 'L1',
      name: 'L1',
      floorIndex: 0,
      elevationY: 0,
      heightM: 3.0,
    }
  }

  const openingsByWall = new Map<string, ParsedOpening[]>()
  for (const node of allNodes) {
    if (node.type === 'window' || node.type === 'door') {
      const wallId = String(node.wallId ?? node.parentId ?? '')
      const pos = Array.isArray(node.position) ? node.position : [1, 1.2, 0]
      const width = Number(node.width ?? 1.2)
      const height = Number(node.height ?? (node.type === 'door' ? 2.15 : 1.8))
      const centerY = Number(pos[1] ?? (node.type === 'door' ? height / 2 : 1.5))
      const sillHeight =
        node.type === 'door' ? 0 : Math.max(0.05, Number(node.sillHeight ?? centerY - height / 2))
      const list = openingsByWall.get(wallId) ?? []
      list.push({
        id: String(node.id),
        kind: node.type === 'door' ? 'door' : 'window',
        alongM: Number(pos[0] ?? 0),
        width,
        height,
        sillHeight,
        color: '#9b2c2c',
      })
      openingsByWall.set(wallId, list)
    }
  }

function isPointInsidePolygon(px: number, pz: number, polygon: Array<[number, number]>): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i]
    const [xj, zj] = polygon[j]
    const intersects = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

  const floorOpeningsByLevel = new Map<ParsedLevelInfo['code'], Array<Array<[number, number]>>>()
  for (const node of allNodes) {
    if (node.type === 'floor-opening' && node.drawnOn === 'floor' && node.source === 'stair') {
      const lvl = findNodeLevel(node)
      const poly = Array.isArray(node.polygon)
        ? (node.polygon as Array<[number, number]>)
        : null
      if (poly && poly.length >= 3) {
        const list = floorOpeningsByLevel.get(lvl.code) ?? []
        list.push(poly.map(([x, z]) => [Number(x), Number(z)]))
        floorOpeningsByLevel.set(lvl.code, list)
      }
    }
  }

  const walls: ParsedWall[] = []
  const slabs: ParsedZoneSlab[] = []
  const columns: ParsedColumnNode[] = []
  const stairs: ParsedStairNode[] = []
  const roofs: ParsedRoofBox[] = []
  const proceduralNodes: ParsedProceduralNode[] = []

  for (const node of allNodes) {
    const type = String(node.type ?? '')
    if (type === 'wall') {
      const lvl = findNodeLevel(node)
      const start = Array.isArray(node.start) ? node.start : [0, 0]
      const end = Array.isArray(node.end) ? node.end : [1, 0]
      const thickness = Number(node.thickness ?? 0.24)
      const startZ = Number(start[1] ?? 0)
      const endZ = Number(end[1] ?? 0)
      const isSandstone = thickness >= 0.35 || (startZ >= 1.95 && endZ >= 1.95 && lvl.code !== 'L0')
      const resolvedHeight =
        typeof node.height === 'number'
          ? node.height
          : isSandstone && lvl.code === 'L3'
            ? 3.45
            : lvl.heightM
      const id = String(node.id)
      walls.push({
        id,
        levelCode: lvl.code,
        elevationY: lvl.elevationY,
        start: [Number(start[0]), Number(start[1])],
        end: [Number(end[0]), Number(end[1])],
        height: resolvedHeight,
        thickness,
        color: isSandstone ? '#857360' : '#ead9bf',
        isSandstone,
        openings: openingsByWall.get(id) ?? [],
      })
    } else if (type === 'zone') {
      const lvl = findNodeLevel(node)
      const poly = Array.isArray(node.polygon) ? (node.polygon as Array<[number, number]>) : []
      if (poly.length < 3) continue
      const name = String(node.name ?? 'Zone')
      const lower = name.toLowerCase()
      const isOutdoor =
        lower.includes('terrace') ||
        lower.includes('balcony') ||
        lower.includes('bridge') ||
        lower.includes('gorge')
      const floorObj = node.floor as
        | { finish?: { properties?: { color?: string } } }
        | undefined
      const finishColor = floorObj?.finish?.properties?.color
      const normalizedPoly: Array<[number, number]> = poly.map(([x, z]) => [Number(x), Number(z)])
      const candidateOpenings = floorOpeningsByLevel.get(lvl.code) ?? []
      const holes = candidateOpenings.filter((holePoly) => {
        const cx = holePoly.reduce((s, p) => s + p[0], 0) / holePoly.length
        const cz = holePoly.reduce((s, p) => s + p[1], 0) / holePoly.length
        return isPointInsidePolygon(cx, cz, normalizedPoly)
      })
      slabs.push({
        id: String(node.id),
        name,
        levelCode: lvl.code,
        elevationY: lvl.elevationY,
        polygon: poly.map(([x, z]) => [Number(x), Number(z)]),
        holes,
        color: finishColor ?? (isOutdoor ? '#cbb99e' : '#73695e'),
        isOutdoor,
      })
    } else if (type === 'column') {
      const lvl = findNodeLevel(node)
      const pos = Array.isArray(node.position) ? node.position : [0, 0, 0]
      columns.push({
        id: String(node.id),
        levelCode: lvl.code,
        elevationY: lvl.elevationY,
        x: Number(pos[0] ?? 0),
        z: Number(pos[2] ?? 0),
        width: Number(node.width ?? 0.42),
        depth: Number(node.depth ?? 1.5),
        height: Number(node.height ?? 3.4),
        color: '#dfd0b6',
      })
    } else if (type === 'stair') {
      const lvl = findNodeLevel(node)
      const pos = Array.isArray(node.position) ? node.position : [0, 0, 0]
      const rotDegOrRad = Number(node.rotation ?? 0)
      const rotationRad = Math.abs(rotDegOrRad) > Math.PI * 2 ? (rotDegOrRad * Math.PI) / 180 : rotDegOrRad
      stairs.push({
        id: String(node.id),
        name: String(node.name ?? 'Staircase'),
        levelCode: lvl.code,
        elevationY: lvl.elevationY,
        x: Number(pos[0] ?? 0),
        z: Number(pos[2] ?? 0),
        rotationRad,
        width: Number(node.width ?? 1.05),
        length: Number(node.length ?? (lvl.code === 'L0' ? 4.4 : 2.9)),
        height: Number(node.height ?? lvl.heightM),
        steps: Number(node.steps ?? (lvl.code === 'L0' ? 18 : 15)),
        treadColor: '#d8c7ab',
        railingColor: '#9b2c2c',
      })
    } else if (type === 'roof-segment') {
      const parentRoof = nodes[String(node.parentId ?? '')]
      const pPos = Array.isArray(parentRoof?.position) ? parentRoof.position : [0, 0, 0]
      const lPos = Array.isArray(node.position) ? node.position : [0, 0, 0]
      roofs.push({
        id: String(node.id),
        levelCode: 'ROOF',
        elevationY: LEVEL_ELEVATION_MAP.ROOF.y,
        centerX: Number(pPos[0] ?? 0) + Number(lPos[0] ?? 0),
        centerZ: Number(pPos[2] ?? 0) + Number(lPos[2] ?? 0),
        width: Number(node.width ?? 6.8),
        depth: Number(node.depth ?? 8.4),
        thickness: 0.34,
        color: '#ead9bf',
      })
    } else if (type === 'procedural-item') {
      const lvl = findNodeLevel(node)
      const pos = Array.isArray(node.position) ? node.position : [0, 0, 0]
      const rot = Array.isArray(node.rotation) ? node.rotation : [0, 0, 0]
      const params =
        node.parameters && typeof node.parameters === 'object'
          ? (node.parameters as Record<string, number>)
          : {}
      const recipe =
        node.recipe && typeof node.recipe === 'object'
          ? (node.recipe as Record<string, unknown>)
          : {}
      proceduralNodes.push({
        id: String(node.id),
        name: String(node.name ?? 'Procedural Element'),
        levelCode: lvl.code,
        elevationY: lvl.elevationY,
        position: [Number(pos[0] ?? 0), Number(pos[1] ?? 0), Number(pos[2] ?? 0)],
        rotationY: Number(rot[1] ?? 0),
        meshes: evaluateRecipeMeshes(recipe, params),
      })
    }
  }

  levels.sort((a, b) => a.elevationY - b.elevationY)

  return {
    nodeCount: allNodes.length,
    levels,
    walls,
    slabs,
    columns,
    stairs,
    roofs,
    proceduralNodes,
  }
}

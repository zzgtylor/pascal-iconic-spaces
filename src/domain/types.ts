export type SeasonMoodId = 'autumn' | 'dusk' | 'spring' | 'winter'

export type VisualStyleMode = 'whitebox' | 'architectural'

export type FloorFilterId = 'all' | 'L0' | 'L1' | 'L2' | 'L3'

export type CameraStopId =
  | 'waterfallHero'
  | 'southCantilever'
  | 'greatRoomHearth'
  | 'miteredCorner'
  | 'suspendedStairs'
  | 'bridgeAerial'

export type AppLang = 'zh' | 'en'

export interface EpisodeSummary {
  id: string
  epCode: string
  status: 'live' | 'upcoming'
  categoryZh: string
  categoryEn: string
  titleZh: string
  titleEn: string
  creatorAndYearZh: string
  creatorAndYearEn: string
  locationZh: string
  locationEn: string
  hookZh: string
  hookEn: string
  keyMetrics: string[]
}

export interface CameraStopSpec {
  id: CameraStopId
  stepCode: string
  titleZh: string
  titleEn: string
  captionZh: string
  captionEn: string
  archHighlight: string
  position: [number, number, number]
  target: [number, number, number]
  recommendedFloorFilter?: FloorFilterId
}

export interface AiRenderAsset {
  id: string
  season: SeasonMoodId
  titleZh: string
  titleEn: string
  subtitleZh: string
  subtitleEn: string
  cameraStop: CameraStopId
  imageUrl: string
  badge: string
}

export interface ParsedLevelInfo {
  id: string
  code: 'L0' | 'L1' | 'L2' | 'L3' | 'ROOF'
  name: string
  floorIndex: number
  elevationY: number
  heightM: number
}

export interface ParsedOpening {
  id: string
  kind: 'window' | 'door'
  alongM: number
  width: number
  height: number
  sillHeight: number
  color: string
}

export interface ParsedWall {
  id: string
  levelCode: ParsedLevelInfo['code']
  elevationY: number
  start: [number, number]
  end: [number, number]
  height: number
  thickness: number
  color: string
  isSandstone: boolean
  openings: ParsedOpening[]
}

export interface ParsedZoneSlab {
  id: string
  name: string
  levelCode: ParsedLevelInfo['code']
  elevationY: number
  polygon: Array<[number, number]>
  holes: Array<Array<[number, number]>>
  color: string
  isOutdoor: boolean
}

export interface ParsedColumnNode {
  id: string
  levelCode: ParsedLevelInfo['code']
  elevationY: number
  x: number
  z: number
  width: number
  depth: number
  height: number
  color: string
}

export interface ParsedStairNode {
  id: string
  name: string
  levelCode: ParsedLevelInfo['code']
  elevationY: number
  x: number
  z: number
  rotationRad: number
  width: number
  length: number
  height: number
  steps: number
  treadColor: string
  railingColor: string
}

export interface ParsedRoofBox {
  id: string
  levelCode: ParsedLevelInfo['code']
  elevationY: number
  centerX: number
  centerZ: number
  width: number
  depth: number
  thickness: number
  color: string
}

export interface EvaluatedShapeMesh {
  key: string
  primitive: 'box' | 'roundedBox' | 'cylinder' | 'ellipsoid'
  position: [number, number, number]
  size: [number, number, number]
  color: string
  finish?: string
  slotId: string
}

export interface ParsedProceduralNode {
  id: string
  name: string
  levelCode: ParsedLevelInfo['code']
  elevationY: number
  position: [number, number, number]
  rotationY: number
  meshes: EvaluatedShapeMesh[]
}

export interface ParsedArchitecturalScene {
  nodeCount: number
  levels: ParsedLevelInfo[]
  walls: ParsedWall[]
  slabs: ParsedZoneSlab[]
  columns: ParsedColumnNode[]
  stairs: ParsedStairNode[]
  roofs: ParsedRoofBox[]
  proceduralNodes: ParsedProceduralNode[]
}

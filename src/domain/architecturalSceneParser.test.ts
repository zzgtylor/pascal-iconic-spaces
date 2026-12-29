import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseArchitecturalScene } from './architecturalSceneParser'
import {
  AUTHOR_CONTACTS,
  CAMERA_STOP_ORDER,
  EPISODES_CATALOG,
  FALLINGWATER_AI_RENDERS,
  FALLINGWATER_CAMERA_STOPS,
  SEASON_MOODS,
} from './episodesCatalog'

describe('Iconic Architecture & Cinema Spaces · EP01 Fallingwater Domain', () => {
  it('parses the 127-node multi-level Fallingwater Pascal MCP scene graph cleanly', () => {
    const raw = JSON.parse(
      fs.readFileSync(
        path.resolve(__dirname, '../../public/episodes/ep01-fallingwater/scene-build.json'),
        'utf8'
      )
    )
    const parsed = parseArchitecturalScene(raw)

    expect(parsed.nodeCount).toBeGreaterThanOrEqual(120)
    expect(parsed.levels.map((l) => l.code)).toContain('L0')
    expect(parsed.levels.map((l) => l.code)).toContain('L1')
    expect(parsed.levels.map((l) => l.code)).toContain('L2')
    expect(parsed.levels.map((l) => l.code)).toContain('L3')

    expect(parsed.walls.length).toBeGreaterThanOrEqual(20)
    expect(parsed.columns).toHaveLength(4)
    expect(parsed.stairs).toHaveLength(3)
    expect(parsed.slabs.length).toBeGreaterThanOrEqual(10)
    expect(parsed.proceduralNodes).toHaveLength(8)

    const totalOpenings = parsed.walls.reduce((sum, w) => sum + w.openings.length, 0)
    expect(totalOpenings).toBeGreaterThanOrEqual(20)

    const greatRoomSlab = parsed.slabs.find((s) => s.name.includes('Great Room'))
    expect(greatRoomSlab?.holes).toHaveLength(1)

    const waterfallNode = parsed.proceduralNodes.find((n) => n.name.includes('Waterfall'))
    expect(waterfallNode?.meshes.length).toBeGreaterThanOrEqual(10)
  })

  it('defines a complete 10-episode viral architecture and cinema spaces catalog with EP01 live', () => {
    expect(EPISODES_CATALOG).toHaveLength(10)
    expect(EPISODES_CATALOG[0].id).toBe('ep01-fallingwater')
    expect(EPISODES_CATALOG[0].status).toBe('live')
    expect(EPISODES_CATALOG.map((e) => e.epCode)).toEqual([
      'EP.01',
      'EP.02',
      'EP.03',
      'EP.04',
      'EP.05',
      'EP.06',
      'EP.07',
      'EP.08',
      'EP.09',
      'EP.10',
    ])
  })

  it('wires all 6 Fallingwater camera stops, 4 seasonal moods, 4 AI render slots, and author contacts', () => {
    expect(CAMERA_STOP_ORDER).toHaveLength(6)
    for (const stopId of CAMERA_STOP_ORDER) {
      expect(FALLINGWATER_CAMERA_STOPS[stopId].position).toHaveLength(3)
      expect(FALLINGWATER_CAMERA_STOPS[stopId].target).toHaveLength(3)
    }
    expect(Object.keys(SEASON_MOODS)).toEqual(['autumn', 'dusk', 'spring', 'winter'])
    expect(FALLINGWATER_AI_RENDERS).toHaveLength(4)
    expect(AUTHOR_CONTACTS.email).toBe('fiee973939@gmail.com')
    expect(AUTHOR_CONTACTS.xHandle).toBe('@ZzgTylor')
    expect(AUTHOR_CONTACTS.whatsappUrl).toContain('16468015872')
  })
})

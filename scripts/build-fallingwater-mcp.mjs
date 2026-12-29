import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUT_DIR = path.join(ROOT, 'public', 'episodes', 'ep01-fallingwater')

function createMcpClient() {
  const proc = spawn('npx', ['-y', '@pascal-app/cli', 'mcp', 'connect'], {
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  let nextId = 1
  let buffer = ''
  const pending = new Map()

  proc.stdout.on('data', (chunk) => {
    buffer += chunk.toString('utf8')
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.trim()) continue
      let msg
      try {
        msg = JSON.parse(line)
      } catch {
        continue
      }
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id)
        pending.delete(msg.id)
        if (msg.error) reject(new Error(JSON.stringify(msg.error)))
        else resolve(msg.result)
      }
    }
  })

  function request(method, params = {}) {
    const id = nextId++
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject })
      proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
    })
  }

  function notify(method, params = {}) {
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n')
  }

  async function callTool(name, args = {}) {
    const res = await request('tools/call', { name, arguments: args })
    const textBlock = res?.content?.find((c) => c.type === 'text')
    let parsed = res?.structuredContent ?? null
    if (!parsed && textBlock?.text) {
      try {
        parsed = JSON.parse(textBlock.text)
      } catch {
        parsed = { rawText: textBlock.text }
      }
    }
    if (res?.isError) {
      throw new Error(`MCP tool ${name} failed: ${textBlock?.text ?? JSON.stringify(res)}`)
    }
    return parsed
  }

  return {
    async init() {
      await request('initialize', {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'pascal-fallingwater-mcp-builder', version: '1.0.0' },
      })
      notify('notifications/initialized')
    },
    callTool,
    close() {
      proc.kill()
    },
  }
}

const bearRunWaterfallLedgeDesign = {
  version: 1,
  name: 'Bear Run Sandstone Waterfall Ledge & Plunge Pool',
  description: 'Layered Pottsville sandstone rock shelves with Bear Run stream channel, 3.4m plunging waterfall curtain, and foamy plunge basin.',
  classification: {
    category: 'outdoor',
    functionTags: ['landscape'],
    tags: ['fallingwater', 'waterfall', 'sandstone'],
  },
  parameters: [
    { id: 'span_x', label: 'Gorge Span', default: 18.0, min: 14.0, max: 22.0, step: 0.5, unit: 'm', axis: 'x' },
    { id: 'drop_h', label: 'Waterfall Drop', default: 2.35, min: 1.8, max: 3.2, step: 0.05, unit: 'm', axis: 'y' },
  ],
  slots: [
    { id: 'sandstone', label: 'Pottsville Sandstone Ledge', color: '#7c6d5c' },
    { id: 'wet_rock', label: 'Wet Gorge Bedrock', color: '#4c463f' },
    { id: 'stream_water', label: 'Bear Run Stream Water', color: '#2b6a7c', finish: 'glass' },
    { id: 'waterfall_foam', label: 'Cascading Whitewater Foam', color: '#e6f4f8', finish: 'glass' },
  ],
  parts: [
    {
      id: 'lower_pool_basin',
      label: 'Lower Plunge Basin Water',
      count: 1,
      shapes: [
        { id: 'basin_water', primitive: 'roundedBox', slot: 'stream_water', size: ['span_x', 0.28, 8.6], position: [0, 0.14, -3.2] },
      ],
    },
    {
      id: 'upper_rock_shelf',
      label: 'Upper Waterfall Rock Ledge',
      count: 1,
      shapes: [
        { id: 'upper_ledge', primitive: 'roundedBox', slot: 'sandstone', size: ['span_x', 'drop_h', 6.4], position: [0, { op: 'div', args: ['drop_h', 2] }, 4.2] },
        { id: 'wet_apron', primitive: 'roundedBox', slot: 'wet_rock', size: [15.4, 0.56, 2.2], position: [-0.4, 0.28, 0.6] },
        { id: 'upper_stream', primitive: 'roundedBox', slot: 'stream_water', size: [11.6, 0.18, 5.8], position: [0.4, { op: 'add', args: ['drop_h', 0.08] }, 4.3] },
      ],
    },
    {
      id: 'falling_water_curtain',
      label: 'Cascading Waterfall Sheets',
      count: 4,
      shapes: [
        {
          id: 'water_sheet',
          primitive: 'roundedBox',
          slot: 'waterfall_foam',
          size: [1.85, 'drop_h', 0.36],
          position: [
            { op: 'add', args: [-3.1, { op: 'mul', args: ['index', 2.25] }] },
            { op: 'div', args: ['drop_h', 2] },
            1.02,
          ],
        },
      ],
    },
    {
      id: 'foam_crest',
      label: 'Plunge Pool Whitewater Crest',
      count: 1,
      shapes: [
        { id: 'foam_bar', primitive: 'roundedBox', slot: 'waterfall_foam', size: [9.8, 0.24, 1.35], position: [0.3, 0.26, 0.55] },
      ],
    },
    {
      id: 'gorge_boulders',
      label: 'Downstream Sandstone Boulders',
      count: 5,
      shapes: [
        {
          id: 'boulder_block',
          primitive: 'roundedBox',
          slot: 'sandstone',
          size: [2.4, 0.84, 1.9],
          position: [
            { op: 'add', args: [-6.8, { op: 'mul', args: ['index', 3.4] }] },
            0.42,
            -5.6,
          ],
        },
      ],
    },
  ],
  constraints: [],
}

const hearthBoulderAndKettleDesign = {
  version: 1,
  name: 'Protruding Bear Run Hearth Boulder & Swinging Red Kettle',
  description: 'Natural sandstone ledge rising directly through the flagstone living room floor beside Wrights spherical Cherokee-red cast-iron kettle.',
  classification: {
    category: 'furniture',
    functionTags: ['fireplace'],
    tags: ['fallingwater', 'hearth', 'boulder'],
  },
  parameters: [
    { id: 'width', label: 'Boulder Width', default: 2.6, min: 2.0, max: 3.4, step: 0.1, unit: 'm', axis: 'x' },
  ],
  slots: [
    { id: 'boulder', label: 'Natural Hearth Sandstone', color: '#786958' },
    { id: 'masonry', label: 'Roman-Course Stone Surround', color: '#8b7b68' },
    { id: 'cherokee_red', label: 'Cherokee Red Kettle', color: '#9b2c2c', finish: 'metal' },
    { id: 'ember', label: 'Warm Hearth Fire', color: '#f97316', finish: 'glass' },
  ],
  parts: [
    {
      id: 'protruding_boulder',
      label: 'Living Room Protruding Bedrock',
      count: 1,
      shapes: [
        { id: 'bedrock_base', primitive: 'roundedBox', slot: 'boulder', size: ['width', 0.34, 1.75], position: [0, 0.17, 0.35] },
        { id: 'bedrock_crest', primitive: 'roundedBox', slot: 'boulder', size: [1.85, 0.46, 1.15], position: [-0.15, 0.23, 0.2] },
      ],
    },
    {
      id: 'fireplace_hood',
      label: 'Sandstone Hearth Niche',
      count: 1,
      shapes: [
        { id: 'stone_back', primitive: 'box', slot: 'masonry', size: [2.8, 2.5, 0.65], position: [0, 1.25, -0.62] },
        { id: 'fire_glow', primitive: 'ellipsoid', slot: 'ember', size: [0.68, 0.28, 0.45], position: [-0.1, 0.48, -0.15] },
      ],
    },
    {
      id: 'swinging_kettle',
      label: 'Spherical Cherokee Red Kettle',
      count: 1,
      shapes: [
        { id: 'kettle_arm', primitive: 'cylinder', slot: 'cherokee_red', size: [0.08, 0.95, 0.08], position: [0.72, 0.92, -0.22] },
        { id: 'kettle_sphere', primitive: 'ellipsoid', slot: 'cherokee_red', size: [0.54, 0.5, 0.54], position: [0.58, 0.86, -0.12] },
      ],
    },
  ],
  constraints: [],
}

const wrightBuiltInBanquetteDesign = {
  version: 1,
  name: 'Wright Built-In Walnut Cantilever Banquette',
  description: 'Low-profile built-in American black walnut horizontal slat sofa with warm ochre wool cushions designed by Frank Lloyd Wright.',
  classification: {
    category: 'furniture',
    functionTags: ['seating'],
    tags: ['fallingwater', 'wright', 'banquette'],
  },
  parameters: [
    { id: 'len', label: 'Banquette Length', default: 4.2, min: 2.4, max: 5.6, step: 0.2, unit: 'm', axis: 'x' },
  ],
  slots: [
    { id: 'walnut', label: 'American Black Walnut', color: '#5c3d28', finish: 'wood' },
    { id: 'cushion', label: 'Warm Ochre Wool Cushion', color: '#c89d54' },
    { id: 'accent_pillow', label: 'Cherokee Red Cushion', color: '#9b2c2c' },
  ],
  parts: [
    {
      id: 'deck_and_back',
      label: 'Cantilevered Walnut Deck',
      count: 1,
      shapes: [
        { id: 'plinth_base', primitive: 'box', slot: 'walnut', size: [{ op: 'sub', args: ['len', 0.4] }, 0.22, 0.56], position: [0, 0.11, -0.1] },
        { id: 'seat_deck', primitive: 'box', slot: 'walnut', size: ['len', 0.12, 0.86], position: [0, 0.28, 0] },
        { id: 'back_rail', primitive: 'box', slot: 'walnut', size: ['len', 0.42, 0.12], position: [0, 0.54, -0.37] },
      ],
    },
    {
      id: 'seat_cushions',
      label: 'Segmented Wool Cushions',
      count: 3,
      shapes: [
        {
          id: 'wool_pad',
          primitive: 'roundedBox',
          slot: 'cushion',
          size: [1.28, 0.14, 0.76],
          position: [
            { op: 'add', args: [-1.32, { op: 'mul', args: ['index', 1.32] }] },
            0.41,
            0.03,
          ],
        },
      ],
    },
    {
      id: 'accent_pillows',
      label: 'Cherokee Red Throw Pillows',
      count: 2,
      shapes: [
        {
          id: 'throw_pillow',
          primitive: 'roundedBox',
          slot: 'accent_pillow',
          size: [0.46, 0.3, 0.16],
          position: [
            { op: 'add', args: [-1.2, { op: 'mul', args: ['index', 2.4] }] },
            0.61,
            -0.23,
          ],
        },
      ],
    },
  ],
  constraints: [],
}

const concreteTrellisCanopyDesign = {
  version: 1,
  name: 'Fallingwater Perforated Concrete Trellis Canopy',
  description: 'Buff-ochre cantilevered reinforced concrete pergola fins filtering forest sunlight onto the terrace.',
  classification: {
    category: 'outdoor',
    functionTags: ['pergola'],
    tags: ['fallingwater', 'cantilever', 'trellis'],
  },
  parameters: [
    { id: 'span', label: 'Trellis Span', default: 4.4, min: 3.0, max: 6.0, step: 0.2, unit: 'm', axis: 'x' },
    { id: 'clear_h', label: 'Canopy Clearance', default: 2.55, min: 2.2, max: 3.0, step: 0.05, unit: 'm', axis: 'y' },
  ],
  slots: [
    { id: 'ochre_concrete', label: 'Buff Ochre Concrete', color: '#eadac0' },
    { id: 'support_pier', label: 'Sandstone Anchor Post', color: '#857462' },
  ],
  parts: [
    {
      id: 'anchor_posts',
      label: 'Rear Anchor Posts',
      count: 2,
      shapes: [
        {
          id: 'rear_post',
          primitive: 'box',
          slot: 'support_pier',
          size: [0.26, 'clear_h', 0.26],
          position: [
            { op: 'add', args: [-1.8, { op: 'mul', args: ['index', 3.6] }] },
            { op: 'div', args: ['clear_h', 2] },
            -1.3,
          ],
        },
      ],
    },
    {
      id: 'cantilever_ribs',
      label: 'Perforated Concrete Trellis Ribs',
      count: 2,
      shapes: [
        {
          id: 'outer_rib',
          primitive: 'box',
          slot: 'ochre_concrete',
          size: [0.22, 0.24, 2.86],
          position: [
            { op: 'add', args: [-1.8, { op: 'mul', args: ['index', 3.6] }] },
            { op: 'add', args: ['clear_h', 0.12] },
            0,
          ],
        },
      ],
    },
    {
      id: 'cross_beams',
      label: 'Front and Rear Tie Beams',
      count: 1,
      shapes: [
        {
          id: 'rear_beam',
          primitive: 'box',
          slot: 'ochre_concrete',
          size: ['span', 0.26, 0.26],
          position: [0, { op: 'add', args: ['clear_h', 0.12] }, -1.3],
        },
        {
          id: 'front_beam',
          primitive: 'box',
          slot: 'ochre_concrete',
          size: ['span', 0.26, 0.24],
          position: [0, { op: 'add', args: ['clear_h', 0.12] }, 1.35],
        },
      ],
    },
    {
      id: 'middle_fins',
      label: 'Interior Pergola Fins',
      count: 4,
      shapes: [
        {
          id: 'fin_beam',
          primitive: 'box',
          slot: 'ochre_concrete',
          size: [0.16, 0.22, 2.85],
          position: [
            { op: 'add', args: [-1.08, { op: 'mul', args: ['index', 0.72] }] },
            { op: 'add', args: ['clear_h', 0.12] },
            0.02,
          ],
        },
      ],
    },
  ],
  constraints: [],
}

const wrightWalnutTableSetDesign = {
  version: 1,
  name: 'Wright Built-In Walnut Table & Slat Ottoman Set',
  description: 'Low horizontal American black walnut table flanked by two cantilevered walnut slat ottomans with ochre wool pads.',
  classification: {
    category: 'furniture',
    functionTags: ['table'],
    tags: ['fallingwater', 'wright', 'table'],
  },
  parameters: [
    { id: 'table_len', label: 'Table Length', default: 2.1, min: 1.4, max: 2.8, step: 0.1, unit: 'm', axis: 'x' },
  ],
  slots: [
    { id: 'walnut', label: 'American Black Walnut', color: '#5c3d28', finish: 'wood' },
    { id: 'cushion', label: 'Ochre Wool Pad', color: '#c89d54' },
  ],
  parts: [
    {
      id: 'table_body',
      label: 'Cantilevered Walnut Slab Table',
      count: 1,
      shapes: [
        { id: 'pedestal', primitive: 'box', slot: 'walnut', size: [1.1, 0.42, 0.56], position: [0, 0.21, 0] },
        { id: 'tabletop', primitive: 'box', slot: 'walnut', size: ['table_len', 0.08, 0.96], position: [0, 0.46, 0] },
      ],
    },
    {
      id: 'hassock_stools',
      label: 'Wright Square Walnut Hassocks',
      count: 2,
      shapes: [
        {
          id: 'stool_base',
          primitive: 'box',
          slot: 'walnut',
          size: [0.56, 0.26, 0.56],
          position: [
            { op: 'add', args: [-0.65, { op: 'mul', args: ['index', 1.3] }] },
            0.13,
            0.86,
          ],
        },
        {
          id: 'stool_pad',
          primitive: 'roundedBox',
          slot: 'cushion',
          size: [0.54, 0.1, 0.54],
          position: [
            { op: 'add', args: [-0.65, { op: 'mul', args: ['index', 1.3] }] },
            0.31,
            0.86,
          ],
        },
      ],
    },
  ],
  constraints: [],
}

const wrightMasterBedDesign = {
  version: 1,
  name: 'Wright Built-In Walnut Platform Bed',
  description: 'Built-in walnut platform bed with integrated horizontal headboard shelf, ivory linen mattress, and Cherokee-red throw blanket.',
  classification: {
    category: 'furniture',
    functionTags: ['bed'],
    tags: ['fallingwater', 'wright', 'bedroom'],
  },
  parameters: [
    { id: 'bed_w', label: 'Bed Width', default: 2.1, min: 1.6, max: 2.4, step: 0.1, unit: 'm', axis: 'x' },
  ],
  slots: [
    { id: 'walnut', label: 'American Black Walnut', color: '#5c3d28', finish: 'wood' },
    { id: 'linen', label: 'Ivory Wool Linen', color: '#efe6d5' },
    { id: 'cherokee_red', label: 'Cherokee Red Blanket', color: '#9b2c2c' },
  ],
  parts: [
    {
      id: 'platform_and_headboard',
      label: 'Walnut Platform & Extended Shelf Headboard',
      count: 1,
      shapes: [
        { id: 'plinth', primitive: 'box', slot: 'walnut', size: ['bed_w', 0.26, 2.24], position: [0, 0.13, 0] },
        { id: 'headboard', primitive: 'box', slot: 'walnut', size: [{ op: 'add', args: ['bed_w', 0.8] }, 0.88, 0.16], position: [0, 0.44, 1.12] },
        { id: 'mattress', primitive: 'roundedBox', slot: 'linen', size: [1.86, 0.24, 2.02], position: [0, 0.38, -0.02] },
        { id: 'foot_blanket', primitive: 'roundedBox', slot: 'cherokee_red', size: [1.88, 0.08, 0.72], position: [0, 0.52, -0.64] },
      ],
    },
    {
      id: 'pillows',
      label: 'Twin Head Pillows',
      count: 2,
      shapes: [
        {
          id: 'pillow',
          primitive: 'roundedBox',
          slot: 'linen',
          size: [0.72, 0.14, 0.42],
          position: [
            { op: 'add', args: [-0.46, { op: 'mul', args: ['index', 0.92] }] },
            0.55,
            0.72,
          ],
        },
      ],
    },
  ],
  constraints: [],
}

async function main() {
  spawnSync('npx', ['-y', '@pascal-app/cli', 'stop'], { stdio: 'ignore' })
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const client = createMcpClient()
  const toolLog = []

  async function run(tool, args = {}) {
    const t0 = Date.now()
    console.log(`[MCP · call] -> ${tool}`)
    const out = await client.callTool(tool, args)
    toolLog.push({ tool, durationMs: Date.now() - t0 })
    return out
  }

  try {
    await client.init()
    console.log('[MCP · EP01] Connected to Pascal MCP server')

    await run('create_project', {
      name: 'Iconic Spaces EP01 · Frank Lloyd Wright Fallingwater (1935)',
    })
    await run('clear_scene', {
      reason: 'Reset scene for Fallingwater EP01 clean build',
    })

    const initLevels = await run('list_levels', {})
    const level1 = initLevels?.levels?.find((l) => l.isGroundLevel || l.floorIndex === 0) ?? initLevels?.levels?.[0]
    if (!level1?.id) throw new Error('Unable to resolve initial ground level')
    const level1Id = level1.id

    const l0Res = await run('add_level', {
      position: 'below',
      name: 'L0 · Bear Run Waterfall & Bolster Piers',
      height: 3.4,
    })
    const l2Res = await run('add_level', {
      position: 'above',
      name: 'L2 · Master Suite & South Cross-Axis Cantilever',
      height: 2.85,
    })
    const l3Res = await run('add_level', {
      position: 'above',
      name: 'L3 · Study Gallery & Sandstone Chimney Tower',
      height: 2.75,
    })

    const allLevels = await run('list_levels', {})
    const level0Id = l0Res?.levelId ?? l0Res?.id ?? allLevels.levels.find((l) => l.floorIndex < 0)?.id
    const level2Id = l2Res?.levelId ?? l2Res?.id ?? allLevels.levels.find((l) => String(l.name).includes('L2'))?.id
    const level3Id = l3Res?.levelId ?? l3Res?.id ?? allLevels.levels.find((l) => String(l.name).includes('L3'))?.id

    const initialScene = await run('get_scene', {})
    const siteEntry = Object.values(initialScene?.nodes ?? {}).find((n) => n?.type === 'site')
    const patchOps = [
      {
        op: 'update',
        id: level1Id,
        data: { name: 'L1 · Great Room, Boulder Hearth & East-West Cantilevers', height: 3.0 },
      },
    ]
    if (siteEntry?.id) {
      patchOps.push({
        op: 'update',
        id: siteEntry.id,
        data: {
          polygon: {
            type: 'polygon',
            points: [
              [-24, -20],
              [24, -20],
              [24, 20],
              [-24, 20],
            ],
          },
        },
      })
    }
    await run('apply_patch', { patches: patchOps })

    await run('design_brief', {
      source: 'open',
      axes: {
        action: { kind: 'open', design: 'Recreate Frank Lloyd Wrights 1935 Fallingwater house cantilevered over Bear Run waterfall' },
        size: { kind: 'open', design: 'Four-level 22m by 24m organic architecture house anchored into cliffside sandstone above a 3.4m waterfall' },
        form: {
          kind: 'open',
          design: 'Orthogonal cross-axis cantilevered reinforced concrete terraces anchored to a vertical Pottsville sandstone core',
          massing: { plan: 't', volumes: 3, heights: 'several' },
        },
        facade: {
          kind: 'open',
          design: 'Smooth buff-ochre cantilevered concrete parapets contrasted with quarry-cut sandstone and Cherokee-red steel glazing',
          treatment: { cladding: ['stone', 'render'], bands: ['base', 'cornice'], elements: ['balconies', 'curtain-wall'], rhythm: 'free' },
        },
        pieces: { kind: 'open', design: 'Bear Run waterfall ledge, protruding living room hearth boulder with swinging red kettle, built-in walnut banquettes, and trellis canopy' },
        openings: { kind: 'open', design: 'Mullion-free mitered corner glass windows, Cherokee-red horizontal steel ribbon casements, and living-room stream hatch opening' },
        style: { kind: 'open', design: 'Frank Lloyd Wright 1935 organic modern residential masterpiece in Bear Run, Pennsylvania' },
        materials: { kind: 'open', design: 'Buff desert-ochre concrete, Pottsville sandstone masonry, Cherokee-red painted steel, waxed flagstone, and black walnut' },
        dressing: { kind: 'open', design: 'Built-in walnut seating, warm ochre wool cushions, spherical hearth kettle, dining table, and cantilevered pergola beams' },
      },
      vision: 'Iconic 1935 Fallingwater house by Frank Lloyd Wright featuring three cross-axis buff-ochre cantilevered concrete terraces hovering directly above the cascading Bear Run waterfall, anchored by a vertical Pottsville sandstone fireplace tower with mullion-free mitered corner glass windows and suspended stream stairs.',
      beyond: {
        textiles: ['Warm ochre wool cushions and Cherokee-red accent pillows on built-in walnut banquettes'],
        light: ['Warm 2700K indirect cove lighting along cantilevered concrete soffits and hearth glow'],
        windows: ['Mullion-free mitered corner glass windows where glass meets glass without corner posts'],
        walls: ['Rough-dressed Pottsville sandstone core walls paired with smooth buff-ochre rounded concrete parapets'],
        floor: ['Waxed Pennsylvania flagstone slabs extending seamlessly from the Great Room onto the outdoor terraces'],
        plants: { none: 'Surrounded by Bear Run sandstone gorge ledges and cascading mountain stream water' },
        objects: ['Protruding Bear Run hearth boulder with spherical red kettle', 'Cascading Bear Run waterfall ledge and plunge pool'],
        smallFurniture: ['Built-in walnut banquettes, dining set, and upstairs master bed'],
      },
      rooms: [
        {
          name: 'Fallingwater Great Room & Boulder Hearth',
          use: 'living',
          distinct: 'Main cantilevered living space wrapped in Cherokee-red ribbon glass and mitered corner windows with a natural boulder rising at the hearth and a floor hatch stair to the stream below',
          finishes: { floor: 'Waxed Pennsylvania flagstone', walls: 'Pottsville sandstone and buff-ochre plaster', tiled: true, skirting: false },
          pieces: ['Built-in walnut banquettes', 'Protruding hearth boulder & kettle', 'Dining table'],
        },
        {
          name: 'Master Bedroom Suite',
          use: 'bedroom',
          distinct: 'Second-floor suite opening onto the dramatic cross-axis South cantilever terrace hovering directly over the waterfall',
          finishes: { floor: 'Waxed flagstone', walls: 'Pottsville sandstone and warm ochre plaster', tiled: true, skirting: false },
          pieces: ['Double bed', 'Lounge chair'],
        },
      ],
    })

    for (const design of [
      bearRunWaterfallLedgeDesign,
      hearthBoulderAndKettleDesign,
      wrightBuiltInBanquetteDesign,
      concreteTrellisCanopyDesign,
      wrightWalnutTableSetDesign,
      wrightMasterBedDesign,
    ]) {
      const v = await run('validate_design', { design })
      if (!v?.valid) {
        throw new Error(`Design "${design.name}" failed validate_design: ${JSON.stringify(v)}`)
      }
      console.log(`[MCP · EP01] Validated "${design.name}" (${v.triangles ?? 'ok'} tris)`)
    }

    const l0Gorge = await run('create_room', {
      levelId: level0Id,
      name: 'Bear Run Waterfall Gorge & Plunge Basin',
      outdoor: true,
      wallHeight: 0.45,
      wallThickness: 0.3,
      polygon: [
        [-12.5, -11.5],
        [12.5, -11.5],
        [12.5, 2.8],
        [-12.5, 2.8],
      ],
    })

    for (const bx of [-3.2, -0.8, 1.6, 4.0]) {
      await run('add_column', {
        level: level0Id,
        x: bx,
        z: -0.4,
        width: 0.42,
        depth: 1.5,
        height: 3.4,
        crossSection: 'rectangular',
        name: `Cantilever Concrete Bolster Pier (X=${bx}m)`,
      })
    }

    await run('create_stair', {
      levelId: level0Id,
      x: 3.2,
      z: -4.2,
      rotation: 0,
      width: 1.1,
      length: 4.9,
      steps: 19,
      name: 'Suspended Bear Run Stream Hatch Staircase',
    })

    await run('place_design', {
      design: bearRunWaterfallLedgeDesign,
      hostId: level0Id,
      position: [0, 0, -3.5],
      rotation: 0,
      name: 'Bear Run Sandstone Waterfall Ledge & Plunge Pool',
    })

    const l1Core = await run('create_room', {
      levelId: level1Id,
      name: 'Pottsville Sandstone Core & Kitchen Wing',
      outdoor: false,
      wallThickness: 0.38,
      polygon: [
        [-5.6, 2.0],
        [4.4, 2.0],
        [4.4, 7.6],
        [-5.6, 7.6],
      ],
      doors: [{ wallIndex: 1, t: 0.5, width: 1.2, height: 2.2 }],
      windows: [
        { wallIndex: 2, t: 0.3, width: 2.2, height: 1.35, sillHeight: 1.05, style: 'horizontal-bands' },
        { wallIndex: 2, t: 0.72, width: 2.2, height: 1.35, sillHeight: 1.05, style: 'horizontal-bands' },
        { wallIndex: 3, t: 0.5, width: 2.0, height: 1.35, sillHeight: 1.05, style: 'horizontal-bands' },
      ],
    })

    const l1GreatRoom = await run('create_room', {
      levelId: level1Id,
      name: 'Fallingwater Great Room & Boulder Hearth',
      outdoor: false,
      wallThickness: 0.24,
      polygon: [
        [-4.8, -5.2],
        [5.6, -5.2],
        [5.6, 2.0],
        [-4.8, 2.0],
      ],
      doors: [
        { wallIndex: 1, t: 0.8, width: 1.15, height: 2.2 },
        { wallIndex: 3, t: 0.2, width: 1.15, height: 2.2 },
      ],
      windows: [
        { wallIndex: 0, t: 0.5, width: 4.2, height: 2.0, sillHeight: 0.6, style: 'horizontal-bands' },
        { wallIndex: 1, t: 0.46, width: 2.0, height: 2.0, sillHeight: 0.6, style: 'horizontal-bands' },
        { wallIndex: 3, t: 0.54, width: 2.0, height: 2.0, sillHeight: 0.6, style: 'horizontal-bands' },
      ],
    })

    await run('add_corner_window', {
      levelId: level1Id,
      corner: [-4.8, -5.2],
      width: 1.55,
      height: 2.0,
      sillHeight: 0.6,
      post: 'none',
    })
    await run('add_corner_window', {
      levelId: level1Id,
      corner: [5.6, -5.2],
      width: 1.55,
      height: 2.0,
      sillHeight: 0.6,
      post: 'none',
    })

    await run('cut_floor_opening', {
      levelId: level1Id,
      rect: { x: 3.2, z: -1.1, width: 1.35, depth: 2.5 },
    })

    const l1WestTerrace = await run('create_room', {
      levelId: level1Id,
      name: 'West Living Cantilever Terrace',
      outdoor: true,
      wallHeight: 1.08,
      wallThickness: 0.24,
      polygon: [
        [-11.2, -3.8],
        [-4.8, -3.8],
        [-4.8, 2.0],
        [-11.2, 2.0],
      ],
    })

    const l1EastTerrace = await run('create_room', {
      levelId: level1Id,
      name: 'East Waterfall Overlook Cantilever Terrace',
      outdoor: true,
      wallHeight: 1.08,
      wallThickness: 0.24,
      polygon: [
        [5.6, -3.4],
        [10.8, -3.4],
        [10.8, 2.0],
        [5.6, 2.0],
      ],
    })

    const l1Bridge = await run('create_room', {
      levelId: level1Id,
      name: 'Bear Run Stone Entry Bridge',
      outdoor: true,
      wallHeight: 1.05,
      wallThickness: 0.28,
      polygon: [
        [4.4, 2.0],
        [7.8, 2.0],
        [7.8, 11.2],
        [4.4, 11.2],
      ],
    })

    await run('create_stair', {
      levelId: level1Id,
      x: -2.4,
      z: 2.3,
      rotation: 0,
      width: 1.0,
      name: 'Main Sandstone Core Staircase (L1 to L2)',
    })

    await run('place_design', {
      design: hearthBoulderAndKettleDesign,
      hostId: level1Id,
      position: [-0.8, 0, 1.15],
      rotation: 0,
      name: 'Protruding Bear Run Hearth Boulder & Swinging Kettle',
    })

    await run('place_design', {
      design: wrightBuiltInBanquetteDesign,
      hostId: level1Id,
      position: [-0.4, 0, -4.35],
      rotation: Math.PI,
      name: 'South Overlook Built-In Walnut Banquette',
    })

    await run('place_design', {
      design: wrightWalnutTableSetDesign,
      hostId: level1Id,
      position: [-0.5, 0, -2.2],
      rotation: 0,
      name: 'Great Room Walnut Table & Hassocks',
    })

    await run('place_design', {
      design: wrightWalnutTableSetDesign,
      hostId: level1Id,
      position: [1.4, 0, 4.7],
      rotation: 0,
      name: 'North Alcove Built-In Walnut Dining Set',
    })

    const l2Master = await run('create_room', {
      levelId: level2Id,
      name: 'Master Bedroom Suite & Dressing Hall',
      outdoor: false,
      wallThickness: 0.26,
      polygon: [
        [-3.8, -2.4],
        [4.4, -2.4],
        [4.4, 6.2],
        [-3.8, 6.2],
      ],
      doors: [
        { wallIndex: 0, t: 0.25, width: 1.15, height: 2.15 },
        { wallIndex: 3, t: 0.45, width: 1.1, height: 2.15 },
      ],
      windows: [
        { wallIndex: 0, t: 0.58, width: 2.0, height: 1.8, sillHeight: 0.65, style: 'horizontal-bands' },
        { wallIndex: 1, t: 0.52, width: 2.8, height: 1.8, sillHeight: 0.65, style: 'horizontal-bands' },
        { wallIndex: 2, t: 0.5, width: 2.6, height: 1.3, sillHeight: 1.0, style: 'horizontal-bands' },
      ],
    })

    await run('add_corner_window', {
      levelId: level2Id,
      corner: [4.4, -2.4],
      width: 1.35,
      height: 1.8,
      sillHeight: 0.65,
      post: 'none',
    })

    const l2SouthCantilever = await run('create_room', {
      levelId: level2Id,
      name: 'South Cross-Axis Master Cantilever Terrace',
      outdoor: true,
      wallHeight: 1.15,
      wallThickness: 0.25,
      polygon: [
        [-4.4, -8.8],
        [2.8, -8.8],
        [2.8, -2.4],
        [-4.4, -2.4],
      ],
    })

    const l2WestTerrace = await run('create_room', {
      levelId: level2Id,
      name: 'West Guest Upper Cantilever Terrace',
      outdoor: true,
      wallHeight: 1.12,
      wallThickness: 0.24,
      polygon: [
        [-9.2, -1.2],
        [-3.8, -1.2],
        [-3.8, 4.4],
        [-9.2, 4.4],
      ],
    })

    await run('place_design', {
      design: concreteTrellisCanopyDesign,
      hostId: level2Id,
      position: [0.2, 0, -4.1],
      rotation: 0,
      name: 'South Terrace Perforated Concrete Trellis Canopy',
    })

    await run('create_stair', {
      levelId: level2Id,
      x: -1.1,
      z: 2.4,
      rotation: 0,
      width: 0.95,
      name: 'Upper Gallery Staircase (L2 to L3)',
    })

    await run('place_design', {
      design: wrightMasterBedDesign,
      hostId: level2Id,
      position: [0.8, 0, 2.2],
      rotation: 0,
      name: 'Master Suite Built-In Walnut Platform Bed',
    })

    await run('place_design', {
      design: wrightBuiltInBanquetteDesign,
      hostId: level3Id,
      position: [0.6, 0, 0.9],
      rotation: 0,
      name: 'Edgar Jr. Study Built-In Walnut Daybed',
    })

    const l3Tower = await run('create_room', {
      levelId: level3Id,
      name: 'Pottsville Sandstone Chimney Tower Core',
      outdoor: false,
      wallThickness: 0.42,
      polygon: [
        [-3.2, 2.2],
        [1.4, 2.2],
        [1.4, 6.8],
        [-3.2, 6.8],
      ],
    })

    const l3Study = await run('create_room', {
      levelId: level3Id,
      name: 'Edgar Jr. Third-Floor Study & Gallery',
      outdoor: false,
      wallThickness: 0.24,
      polygon: [
        [-2.2, -1.8],
        [3.4, -1.8],
        [3.4, 2.2],
        [-2.2, 2.2],
      ],
      doors: [{ wallIndex: 0, t: 0.25, width: 1.0, height: 2.1 }],
      windows: [
        { wallIndex: 0, t: 0.56, width: 1.3, height: 1.65, sillHeight: 0.65, style: 'horizontal-bands' },
        { wallIndex: 1, t: 0.62, width: 1.5, height: 1.65, sillHeight: 0.65, style: 'horizontal-bands' },
      ],
    })

    await run('add_corner_window', {
      levelId: level3Id,
      corner: [3.4, -1.8],
      width: 1.15,
      height: 1.65,
      sillHeight: 0.65,
      post: 'none',
    })

    const l3Balcony = await run('create_room', {
      levelId: level3Id,
      name: 'Upper Waterfall Observation Cantilever Balcony',
      outdoor: true,
      wallHeight: 1.08,
      wallThickness: 0.24,
      polygon: [
        [-2.2, -4.6],
        [3.4, -4.6],
        [3.4, -1.8],
        [-2.2, -1.8],
      ],
    })

    await run('create_roof', {
      levelId: level3Id,
      roofType: 'flat',
      overhang: 0.85,
      name: 'Cantilevered Buff-Ochre Flat Concrete Roof Slab',
    })

    const prePaintScene = await run('get_scene', {})
    const allNodes = Object.values(prePaintScene?.nodes ?? {})
    const sandstoneWallIds = []
    const ochreConcreteWallIds = []
    const redFrameOpeningIds = []
    const columnIds = []
    const roofIds = []
    const stairIds = []

    for (const n of allNodes) {
      if (!n?.id) continue
      if (n.type === 'wall') {
        const startZ = Array.isArray(n.start) ? n.start[1] : 0
        const endZ = Array.isArray(n.end) ? n.end[1] : 0
        const thickness = typeof n.thickness === 'number' ? n.thickness : 0.24
        if (thickness >= 0.35 || (startZ >= 1.95 && endZ >= 1.95)) {
          sandstoneWallIds.push(n.id)
        } else {
          ochreConcreteWallIds.push(n.id)
        }
      } else if (n.type === 'window' || n.type === 'door') {
        redFrameOpeningIds.push(n.id)
      } else if (n.type === 'column') {
        columnIds.push(n.id)
      } else if (n.type === 'roof' || n.type === 'roof-segment') {
        roofIds.push(n.id)
      } else if (n.type === 'stair') {
        stairIds.push(n.id)
      }
    }

    if (sandstoneWallIds.length > 0) {
      await run('paint', { targets: sandstoneWallIds, color: '#877562' })
    }
    if (ochreConcreteWallIds.length > 0) {
      await run('paint', { targets: ochreConcreteWallIds, color: '#ead9bf' })
    }
    if (columnIds.length > 0) {
      await run('paint', { targets: columnIds, color: '#dfd0b6' })
    }
    if (roofIds.length > 0) {
      await run('paint', { targets: roofIds, color: '#ead9bf' })
    }
    if (redFrameOpeningIds.length > 0) {
      await run('paint', { targets: redFrameOpeningIds, color: '#9b2c2c' })
    }
    if (stairIds.length > 0) {
      await run('paint', { targets: stairIds, role: 'treads', color: '#d8c7ab' })
      await run('paint', { targets: stairIds, role: 'body', color: '#dfd0b6' })
      await run('paint', { targets: stairIds, role: 'railing', color: '#9b2c2c' })
    }

    const zoneFloors = [
      { res: l0Gorge, color: '#394b58', roughness: 0.35 },
      { res: l1Core, color: '#6b6258', roughness: 0.55 },
      { res: l1GreatRoom, color: '#73695e', roughness: 0.42 },
      { res: l1WestTerrace, color: '#cbb99e', roughness: 0.65 },
      { res: l1EastTerrace, color: '#cbb99e', roughness: 0.65 },
      { res: l1Bridge, color: '#968674', roughness: 0.72 },
      { res: l2Master, color: '#756b60', roughness: 0.45 },
      { res: l2SouthCantilever, color: '#d4c3a8', roughness: 0.62 },
      { res: l2WestTerrace, color: '#d4c3a8', roughness: 0.62 },
      { res: l3Tower, color: '#655b51', roughness: 0.68 },
      { res: l3Study, color: '#786e62', roughness: 0.45 },
      { res: l3Balcony, color: '#d4c3a8', roughness: 0.62 },
    ]

    for (const zf of zoneFloors) {
      const zid = zf.res?.zoneId ?? zf.res?.id
      if (!zid) continue
      await run('set_zone_intent', {
        zoneId: zid,
        patch: {
          floor: {
            finish: {
              preset: 'stone',
              properties: { color: zf.color, roughness: zf.roughness, metalness: 0.04 },
            },
          },
        },
      })
    }

    const verifyRes = await run('verify_scene', {})
    const collisionsRes = await run('check_collisions', {})
    const exported = await run('export_json', { pretty: true })
    const rawJson = typeof exported?.json === 'string' ? exported.json : JSON.stringify(exported, null, 2)
    const parsedGraph = JSON.parse(rawJson)
    const nodeList = Object.values(parsedGraph?.nodes ?? {})

    const sceneName = 'EP01 · Frank Lloyd Wright Fallingwater (1935)'
    const targetId = 'iconic-ep01-fallingwater-1935'
    const existingScenes = await run('list_scenes', { limit: 100 }).catch(() => ({ scenes: [] }))
    const existing = existingScenes?.scenes?.find((s) => s?.id === targetId)
    await run('save_scene', {
      id: targetId,
      name: sceneName,
      saveMode: 'checkpoint',
      replace: true,
      ...(existing?.version ? { expectedVersion: existing.version } : {}),
    })

    const scenePath = path.join(OUT_DIR, 'scene-build.json')
    fs.writeFileSync(scenePath, rawJson, 'utf8')

    const typeCounts = {}
    for (const n of nodeList) {
      const t = n?.type ?? 'unknown'
      typeCounts[t] = (typeCounts[t] ?? 0) + 1
    }

    const manifest = {
      episodeId: 'ep01-fallingwater',
      titleZh: 'EP.01 · 弗兰克·劳埃德·赖特《流水别墅》Fallingwater (1935)',
      titleEn: 'EP.01 · Frank Lloyd Wright Fallingwater (1935, Bear Run)',
      generator: '@pascal-app/cli v1.1.6 MCP stdio JSON-RPC 2.0',
      generatedAtIso: new Date().toISOString(),
      toolCallCount: toolLog.length,
      nodeCount: nodeList.length,
      nodeTypeCounts: typeCounts,
      levels: [
        { code: 'L0', id: level0Id, elevationM: -3.4, heightM: 3.4, titleZh: '溪流瀑布与悬挑斜撑层', titleEn: 'Bear Run Waterfall & Bolster Piers' },
        { code: 'L1', id: level1Id, elevationM: 0.0, heightM: 3.1, titleZh: '起居大厅、原生岩石壁炉与东西悬挑露台', titleEn: 'Great Room, Boulder Hearth & East-West Cantilevers' },
        { code: 'L2', id: level2Id, elevationM: 3.1, heightM: 2.85, titleZh: '主卧套房与南向十字交错大悬挑', titleEn: 'Master Suite & South Cross-Axis Cantilever' },
        { code: 'L3', id: level3Id, elevationM: 5.95, heightM: 2.75, titleZh: '三层书房长廊与砂岩壁炉塔楼', titleEn: 'Study Gallery & Sandstone Chimney Tower' },
      ],
      verifyScene: {
        hasIssues: Boolean(verifyRes?.hasIssues),
        issueCount: verifyRes?.issueCount ?? 0,
        issues: verifyRes?.issues ?? [],
      },
      collisionsCount: Array.isArray(collisionsRes?.collisions) ? collisionsRes.collisions.length : 0,
      toolCalls: toolLog,
    }

    fs.writeFileSync(path.join(OUT_DIR, 'mcp-manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')
    console.log(
      `[MCP · EP01] Built Fallingwater in ${manifest.toolCallCount} MCP calls · ${manifest.nodeCount} nodes · issues=${manifest.verifyScene.issueCount}`
    )
    console.log('[MCP · EP01] Node breakdown:', JSON.stringify(typeCounts))
    if (manifest.verifyScene.issueCount > 0) {
      console.log('[MCP · EP01] Verify warnings:', JSON.stringify(manifest.verifyScene.issues, null, 2))
    }
  } finally {
    client.close()
    spawnSync('npx', ['-y', '@pascal-app/cli', 'stop'], { stdio: 'ignore' })
  }
  process.exit(0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

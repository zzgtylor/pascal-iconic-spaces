import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Download,
  Expand,
  Film,
  Globe,
  Layers,
  Mail,
  MessageSquare,
  Minimize2,
  Play,
  Sparkles,
  Square,
  Sun,
} from 'lucide-react'
import { FallingwaterCanvas3D } from './components/FallingwaterCanvas3D'
import { parseArchitecturalScene } from './domain/architecturalSceneParser'
import {
  AUTHOR_CONTACTS,
  CAMERA_STOP_ORDER,
  EPISODES_CATALOG,
  FALLINGWATER_AI_RENDERS,
  FALLINGWATER_CAMERA_STOPS,
  SEASON_MOODS,
} from './domain/episodesCatalog'
import type {
  AppLang,
  CameraStopId,
  FloorFilterId,
  ParsedArchitecturalScene,
  SeasonMoodId,
  VisualStyleMode,
} from './domain/types'

interface McpManifestSummary {
  toolCallCount?: number
  nodeCount?: number
}

function readInitialParam(key: string): string | null {
  if (typeof window === 'undefined') return null
  return new URLSearchParams(window.location.search).get(key)
}

export function App() {
  const [lang, setLang] = useState<AppLang>(() =>
    readInitialParam('lang')?.toLowerCase() === 'en' ? 'en' : 'zh'
  )
  const [kiosk, setKiosk] = useState<boolean>(() => readInitialParam('kiosk') === '1')
  const [visualStyle, setVisualStyle] = useState<VisualStyleMode>(() =>
    readInitialParam('style') === 'whitebox' ? 'whitebox' : 'architectural'
  )
  const [season, setSeason] = useState<SeasonMoodId>(() => {
    const raw = readInitialParam('season')
    if (raw === 'dusk' || raw === 'spring' || raw === 'winter') return raw
    return 'autumn'
  })
  const [cameraStop, setCameraStop] = useState<CameraStopId>(() => {
    const raw = readInitialParam('stop') as CameraStopId | null
    if (raw && raw in FALLINGWATER_CAMERA_STOPS) return raw
    return 'waterfallHero'
  })
  const [floorFilter, setFloorFilter] = useState<FloorFilterId>('all')
  const [explodeFactor, setExplodeFactor] = useState<number>(0)
  const [splitCompare, setSplitCompare] = useState<boolean>(false)
  const [splitPct, setSplitPct] = useState<number>(50)
  const [tourPlaying, setTourPlaying] = useState<boolean>(() => readInitialParam('tour') === '1')
  const [seriesDrawerOpen, setSeriesDrawerOpen] = useState<boolean>(false)
  const [galleryModalId, setGalleryModalId] = useState<string | null>(null)
  const [failedRenders, setFailedRenders] = useState<Record<string, boolean>>({})

  const [scene, setScene] = useState<ParsedArchitecturalScene | null>(null)
  const [mcpMeta, setMcpMeta] = useState<{ calls: number; nodes: number }>({
    calls: 75,
    nodes: 127,
  })
  const [loadError, setLoadError] = useState<string | null>(null)

  const viewportRef = useRef<HTMLDivElement | null>(null)
  const draggingSplitRef = useRef<boolean>(false)

  useEffect(() => {
    let cancelled = false
    async function loadEpisode() {
      try {
        const res = await fetch('./episodes/ep01-fallingwater/scene-build.json')
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const raw: unknown = await res.json()
        if (cancelled) return
        const parsed = parseArchitecturalScene(raw)
        setScene(parsed)

        const mRes = await fetch('./episodes/ep01-fallingwater/mcp-manifest.json').catch(() => null)
        if (mRes && mRes.ok) {
          const m = (await mRes.json()) as McpManifestSummary
          if (!cancelled) {
            setMcpMeta({
              calls: m.toolCallCount ?? 75,
              nodes: m.nodeCount ?? parsed.nodeCount,
            })
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : String(err))
        }
      }
    }
    void loadEpisode()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const win = window as Window & {
      __setFallingwaterState?: (patch: {
        style?: VisualStyleMode
        season?: SeasonMoodId
        stop?: CameraStopId
        floor?: FloorFilterId
        explode?: number
        split?: boolean
        splitPct?: number
        kiosk?: boolean
      }) => void
    }
    win.__setFallingwaterState = (patch) => {
      setTourPlaying(false)
      if (patch.style) setVisualStyle(patch.style)
      if (patch.season) setSeason(patch.season)
      if (patch.stop) setCameraStop(patch.stop)
      if (patch.floor) setFloorFilter(patch.floor)
      if (typeof patch.explode === 'number') setExplodeFactor(patch.explode)
      if (typeof patch.split === 'boolean') setSplitCompare(patch.split)
      if (typeof patch.splitPct === 'number') setSplitPct(patch.splitPct)
      if (typeof patch.kiosk === 'boolean') setKiosk(patch.kiosk)
    }
    return () => {
      delete win.__setFallingwaterState
    }
  }, [])

  useEffect(() => {
    if (!tourPlaying) return
    const timer = window.setInterval(() => {
      setCameraStop((curr) => {
        const idx = CAMERA_STOP_ORDER.indexOf(curr)
        const next = CAMERA_STOP_ORDER[(idx + 1) % CAMERA_STOP_ORDER.length]
        const nextSpec = FALLINGWATER_CAMERA_STOPS[next]
        setFloorFilter(nextSpec.recommendedFloorFilter ?? 'all')
        setExplodeFactor(next === 'bridgeAerial' ? 0.45 : 0)
        return next
      })
    }, 4200)
    return () => window.clearInterval(timer)
  }, [tourPlaying])

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = viewportRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const pct = Math.max(8, Math.min(92, ((clientX - rect.left) / rect.width) * 100))
    setSplitPct(pct)
  }, [])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingSplitRef.current) return
      updateSplitFromClientX(e.clientX)
    }
    const onUp = () => {
      draggingSplitRef.current = false
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [updateSplitFromClientX])

  const activeStopSpec = FALLINGWATER_CAMERA_STOPS[cameraStop]
  const activeRender = useMemo(() => {
    return (
      FALLINGWATER_AI_RENDERS.find((r) => r.season === season) ?? FALLINGWATER_AI_RENDERS[0]
    )
  }, [season])

  const syncViewToRender = useCallback(
    (renderAsset: (typeof FALLINGWATER_AI_RENDERS)[number]) => {
      const stopSpec = FALLINGWATER_CAMERA_STOPS[renderAsset.cameraStop]
      setCameraStop(renderAsset.cameraStop)
      setFloorFilter(stopSpec.recommendedFloorFilter ?? 'all')
      setExplodeFactor(0)
    },
    []
  )

  const selectStop = useCallback(
    (stopId: CameraStopId) => {
      setTourPlaying(false)
      if (splitCompare && stopId !== activeRender.cameraStop) {
        setSplitCompare(false)
      }
      setCameraStop(stopId)
      const spec = FALLINGWATER_CAMERA_STOPS[stopId]
      setFloorFilter(spec.recommendedFloorFilter ?? 'all')
      if (stopId !== 'bridgeAerial') {
        setExplodeFactor(0)
      }
    },
    [splitCompare, activeRender.cameraStop]
  )

  const toggleSplitCompare = useCallback(() => {
    if (splitCompare) {
      setSplitCompare(false)
    } else {
      setTourPlaying(false)
      setVisualStyle('architectural')
      syncViewToRender(activeRender)
      setSplitPct(48)
      setSplitCompare(true)
    }
  }, [splitCompare, activeRender, syncViewToRender])

  if (loadError) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-stone-950 font-mono text-sm text-red-300">
        Failed to load Pascal architectural scene: {loadError}
      </div>
    )
  }

  if (!scene) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-stone-950 font-mono text-sm text-amber-200/80">
        Loading Pascal MCP Scene · EP.01 Fallingwater (1935)...
      </div>
    )
  }

  const lightboxAsset = galleryModalId
    ? FALLINGWATER_AI_RENDERS.find((r) => r.id === galleryModalId) ?? null
    : null

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-stone-950 text-stone-100 select-none">
      {!kiosk && (
        <header className="z-40 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-stone-800/90 bg-stone-950/95 px-3.5 backdrop-blur">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="rounded bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200">
              EP.01 / 10
            </span>
            <span className="truncate text-xs font-semibold tracking-wide text-stone-100 sm:text-sm">
              {lang === 'zh'
                ? '经典建筑与影视空间 3D 复刻系列 · 流水别墅 Fallingwater (1935)'
                : 'Iconic Architecture & Cinema Spaces 3D · EP.01 Fallingwater (1935)'}
            </span>
            <span className="hidden rounded border border-stone-800 bg-stone-900 px-2 py-0.5 font-mono text-[11px] text-amber-300/90 xl:inline-flex">
              Pascal MCP 1.1.6 · {mcpMeta.calls} Calls · {mcpMeta.nodes} Nodes · 4 Levels
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="open-series-catalog"
              onClick={() => setSeriesDrawerOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/25"
            >
              <BookOpen className="h-3.5 w-3.5 text-amber-300" />
              <span>{lang === 'zh' ? '10 期系列片单' : '10-Episode Catalog'}</span>
            </button>

            <a
              href={AUTHOR_CONTACTS.xUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden rounded-lg border border-stone-800 bg-stone-900 px-2 py-1 font-mono text-[11px] text-sky-300 hover:border-sky-400/60 lg:inline-flex"
            >
              X {AUTHOR_CONTACTS.xHandle}
            </a>

            <a
              href={`mailto:${AUTHOR_CONTACTS.email}`}
              className="hidden rounded-lg border border-stone-800 bg-stone-900 px-2 py-1 font-mono text-[11px] text-stone-200 hover:border-amber-400/60 xl:inline-flex"
            >
              {AUTHOR_CONTACTS.email}
            </a>

            <a
              href="./episodes/ep01-fallingwater/scene-build.json"
              download="fallingwater-1935-pascal-mcp.json"
              className="hidden items-center gap-1 rounded-lg border border-stone-800 bg-stone-900 px-2 py-1 font-mono text-[11px] text-emerald-300 hover:border-emerald-400/60 md:inline-flex"
            >
              <Download className="h-3 w-3" />
              <span>{lang === 'zh' ? '下载 Pascal JSON' : 'Pascal JSON'}</span>
            </a>

            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-800 bg-stone-900 px-2 py-1 text-[11px] font-medium text-stone-200 hover:border-stone-600"
            >
              <Globe className="h-3 w-3 text-amber-300" />
              <span>{lang === 'zh' ? 'EN' : '中文'}</span>
            </button>

            <button
              type="button"
              onClick={() => setKiosk(true)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-800 bg-stone-900 px-2 py-1 text-[11px] text-stone-300 hover:border-stone-600"
            >
              <Expand className="h-3 w-3" />
              <span className="hidden sm:inline">{lang === 'zh' ? '纯净全屏' : 'Cinema'}</span>
            </button>
          </div>
        </header>
      )}

      {kiosk && (
        <button
          type="button"
          onClick={() => setKiosk(false)}
          className="fixed top-3 right-3 z-50 inline-flex cursor-pointer items-center gap-1 rounded-lg border border-stone-700/80 bg-stone-950/80 px-2.5 py-1 text-xs text-stone-200 backdrop-blur hover:text-white"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          <span>{lang === 'zh' ? '退出全屏' : 'Exit Cinema'}</span>
        </button>
      )}

      <main ref={viewportRef} className="relative flex-1 min-h-0 w-full overflow-hidden">
        <div className="absolute inset-0">
          <FallingwaterCanvas3D
            scene={scene}
            season={season}
            visualStyle={visualStyle}
            floorFilter={floorFilter}
            explodeFactor={explodeFactor}
            cameraStop={cameraStop}
            autoOrbit={!tourPlaying && !splitCompare && explodeFactor === 0 && !kiosk}
          />
        </div>

        {splitCompare && !failedRenders[activeRender.imageUrl] && (
          <div className="pointer-events-none absolute inset-0 z-10">
            <div
              className="pointer-events-auto absolute inset-0"
              style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
            >
              <img
                src={activeRender.imageUrl}
                alt={lang === 'zh' ? activeRender.titleZh : activeRender.titleEn}
                onError={() =>
                  setFailedRenders((prev) => ({ ...prev, [activeRender.imageUrl]: true }))
                }
                className="h-full w-full object-cover"
              />
            </div>

            <div
              style={{ left: `${splitPct}%` }}
              onPointerDown={(e) => {
                e.preventDefault()
                draggingSplitRef.current = true
              }}
              className="pointer-events-auto absolute inset-y-0 w-1 -translate-x-1/2 cursor-ew-resize bg-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.9)]"
            >
              <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-200 bg-stone-950/90 text-amber-200 shadow-xl">
                <Columns2 className="h-4 w-4" />
              </div>
            </div>

            <div className="absolute top-20 left-4 rounded-full border border-stone-700 bg-stone-950/85 px-3 py-1 font-mono text-[11px] font-semibold text-stone-200 backdrop-blur">
              {visualStyle === 'whitebox'
                ? 'PASCAL MCP 3D WHITEBOX'
                : 'LIVE WEBGL 3D ARCHITECTURE'}
            </div>
            <div className="absolute top-20 right-4 rounded-full border border-amber-400/60 bg-stone-950/85 px-3 py-1 font-mono text-[11px] font-semibold text-amber-200 backdrop-blur">
              {activeRender.badge.toUpperCase()}
            </div>
          </div>
        )}

        {!kiosk && (
          <>
            <div className="pointer-events-none absolute top-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-start justify-between gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-stone-800/90 bg-stone-950/85 p-1.5 shadow-xl backdrop-blur-md">
                <button
                  type="button"
                  data-testid="mode-whitebox"
                  onClick={() => setVisualStyle('whitebox')}
                  className={`cursor-pointer rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                    visualStyle === 'whitebox'
                      ? 'bg-stone-100 text-stone-950'
                      : 'text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  {lang === 'zh' ? 'Pascal 白模体块' : 'MCP Whitebox'}
                </button>
                <button
                  type="button"
                  data-testid="mode-architectural"
                  onClick={() => setVisualStyle('architectural')}
                  className={`cursor-pointer rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                    visualStyle === 'architectural'
                      ? 'bg-amber-400 text-stone-950'
                      : 'text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  {lang === 'zh' ? '赖特原色材质' : 'Wright Materials'}
                </button>

                <span className="mx-0.5 h-4 w-px bg-stone-800" />

                {(['autumn', 'dusk', 'spring', 'winter'] as const).map((sId) => {
                  const s = SEASON_MOODS[sId]
                  const active = season === sId
                  return (
                    <button
                      key={sId}
                      type="button"
                      data-testid={`season-${sId}`}
                      onClick={() => {
                        setVisualStyle('architectural')
                        setSeason(sId)
                        if (splitCompare) {
                          const nextRender =
                            FALLINGWATER_AI_RENDERS.find((r) => r.season === sId) ??
                            FALLINGWATER_AI_RENDERS[0]
                          syncViewToRender(nextRender)
                        }
                      }}
                      className={`cursor-pointer rounded-xl px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'border border-amber-400/60 bg-amber-500/20 text-amber-100'
                          : 'text-stone-400 hover:bg-stone-900 hover:text-stone-200'
                      }`}
                    >
                      {lang === 'zh' ? s.labelZh : s.labelEn}
                    </button>
                  )
                })}
              </div>

              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-stone-800/90 bg-stone-950/85 p-1.5 shadow-xl backdrop-blur-md">
                <button
                  type="button"
                  data-testid="toggle-split-compare"
                  onClick={toggleSplitCompare}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-semibold transition ${
                    splitCompare
                      ? 'bg-amber-400 text-stone-950'
                      : 'border border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>
                    {splitCompare
                      ? lang === 'zh'
                        ? '退出实景拉帘'
                        : 'Exit Split Curtain'
                      : lang === 'zh'
                        ? '3D vs AI 实景拉帘'
                        : '3D vs AI Split Curtain'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="toggle-guided-tour"
                  onClick={() => setTourPlaying((prev) => !prev)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-semibold transition ${
                    tourPlaying
                      ? 'border border-rose-400/60 bg-rose-500/20 text-rose-100'
                      : 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25'
                  }`}
                >
                  {tourPlaying ? (
                    <>
                      <Square className="h-3 w-3 fill-current" />
                      <span>{lang === 'zh' ? '停止漫游' : 'Stop Tour'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 fill-current" />
                      <span>{lang === 'zh' ? '自动建筑漫游' : 'Guided Tour'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <aside className="pointer-events-auto absolute top-20 right-3.5 z-20 hidden w-72 flex-col gap-2.5 lg:flex">
              <div className="rounded-2xl border border-stone-800/90 bg-stone-950/88 p-3 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-300">
                    <Layers className="h-3.5 w-3.5" />
                    {lang === 'zh' ? '逐层剖切与爆炸轴测' : 'FLOOR CUTAWAY & EXPLODE'}
                  </span>
                  <span className="font-mono text-[10px] text-stone-400">
                    {floorFilter === 'all' ? 'ALL 4 LEVELS' : `<= ${floorFilter}`}
                  </span>
                </div>

                <div className="mt-2 grid grid-cols-5 gap-1">
                  {(['all', 'L0', 'L1', 'L2', 'L3'] as const).map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      data-testid={`floor-${fl}`}
                      onClick={() => {
                        setSplitCompare(false)
                        setFloorFilter(fl)
                      }}
                      className={`cursor-pointer rounded-lg py-1 font-mono text-[11px] font-semibold transition ${
                        floorFilter === fl
                          ? 'bg-amber-400 text-stone-950'
                          : 'border border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-700'
                      }`}
                    >
                      {fl === 'all' ? (lang === 'zh' ? '全楼' : 'ALL') : fl}
                    </button>
                  ))}
                </div>

                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] text-stone-300">
                    <span>{lang === 'zh' ? '悬挑层垂直拆解 (Explode)' : 'Vertical Explode'}</span>
                    <span className="font-mono text-amber-300">{Math.round(explodeFactor * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(explodeFactor * 100)}
                    onChange={(e) => {
                      setSplitCompare(false)
                      setExplodeFactor(Number(e.target.value) / 100)
                    }}
                    aria-label="Vertical Explode Slider"
                    className="mt-1.5 h-1.5 w-full cursor-pointer accent-amber-400"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-stone-800/90 bg-stone-950/88 p-3 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-amber-200">
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    {lang === 'zh' ? 'AI 多季节实景渲染图集' : 'AI PHOTOREAL RENDERS'}
                  </span>
                  <span className="font-mono text-[10px] text-stone-400">4 PLATES</span>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {FALLINGWATER_AI_RENDERS.map((asset) => {
                    const missing = Boolean(failedRenders[asset.imageUrl])
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => {
                          setSeason(asset.season)
                          setGalleryModalId(asset.id)
                        }}
                        className="group relative aspect-video cursor-pointer overflow-hidden rounded-xl border border-stone-800 bg-stone-900 text-left transition hover:border-amber-400/70"
                      >
                        {!missing ? (
                          <img
                            src={asset.imageUrl}
                            alt={lang === 'zh' ? asset.titleZh : asset.titleEn}
                            onError={() =>
                              setFailedRenders((prev) => ({ ...prev, [asset.imageUrl]: true }))
                            }
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-stone-800 to-stone-950 p-1.5 text-center font-mono text-[9px] text-amber-200/80">
                            {SEASON_MOODS[asset.season].labelEn}
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-1.5 py-1">
                          <div className="truncate text-[10px] font-medium text-stone-100">
                            {lang === 'zh'
                              ? SEASON_MOODS[asset.season].labelZh
                              : SEASON_MOODS[asset.season].labelEn}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>

                <a
                  href="./episodes/ep01-fallingwater/fallingwater-ep01-walkthrough-24s.mp4"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/25"
                >
                  <Film className="h-3.5 w-3.5 text-amber-300" />
                  <span>
                    {lang === 'zh'
                      ? '观看 24s ChatCut 漫游成片'
                      : 'Watch 24s ChatCut Short Film'}
                  </span>
                </a>
              </div>
            </aside>

            <div className="pointer-events-none absolute right-3.5 bottom-3.5 left-3.5 z-20 flex flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-between">
              <div className="pointer-events-auto max-w-md rounded-2xl border border-stone-800/90 bg-stone-950/90 p-4 shadow-2xl backdrop-blur-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-amber-300">
                    {activeStopSpec.stepCode} · FRANK LLOYD WRIGHT · 1935
                  </span>
                  <span className="rounded border border-stone-800 bg-stone-900 px-2 py-0.5 font-mono text-[10px] text-stone-300">
                    {activeStopSpec.archHighlight}
                  </span>
                </div>
                <h1 className="mt-1.5 text-base font-bold text-white">
                  {lang === 'zh' ? activeStopSpec.titleZh : activeStopSpec.titleEn}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-stone-300">
                  {lang === 'zh' ? activeStopSpec.captionZh : activeStopSpec.captionEn}
                </p>
              </div>

              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-stone-800/90 bg-stone-950/90 p-2 shadow-2xl backdrop-blur-md">
                <button
                  type="button"
                  aria-label="Previous Camera Stop"
                  onClick={() => {
                    const idx = CAMERA_STOP_ORDER.indexOf(cameraStop)
                    const prev =
                      CAMERA_STOP_ORDER[
                        (idx - 1 + CAMERA_STOP_ORDER.length) % CAMERA_STOP_ORDER.length
                      ]
                    selectStop(prev)
                  }}
                  className="cursor-pointer rounded-xl border border-stone-800 bg-stone-900 p-2 text-stone-300 hover:border-stone-700 hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                {CAMERA_STOP_ORDER.map((stopId, idx) => {
                  const spec = FALLINGWATER_CAMERA_STOPS[stopId]
                  const active = cameraStop === stopId
                  return (
                    <button
                      key={stopId}
                      type="button"
                      data-testid={`stop-${stopId}`}
                      onClick={() => selectStop(stopId)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'bg-amber-400 font-semibold text-stone-950 shadow'
                          : 'text-stone-300 hover:bg-stone-900 hover:text-white'
                      }`}
                    >
                      <Camera className="h-3 w-3 opacity-75" />
                      <span>
                        0{idx + 1}{' '}
                        {lang === 'zh'
                          ? spec.titleZh.slice(0, 6)
                          : spec.titleEn.split(' ').slice(0, 2).join(' ')}
                      </span>
                    </button>
                  )
                })}

                <button
                  type="button"
                  aria-label="Next Camera Stop"
                  onClick={() => {
                    const idx = CAMERA_STOP_ORDER.indexOf(cameraStop)
                    const next = CAMERA_STOP_ORDER[(idx + 1) % CAMERA_STOP_ORDER.length]
                    selectStop(next)
                  }}
                  className="cursor-pointer rounded-xl border border-stone-800 bg-stone-900 p-2 text-stone-300 hover:border-stone-700 hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </main>

      {seriesDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="series-catalog-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md sm:p-6"
        >
          <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-stone-700/80 bg-stone-950 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-stone-800 px-6 py-4">
              <div>
                <span className="font-mono text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                  PASCAL MAX · 10-EPISODE VIRAL PORTFOLIO SERIES
                </span>
                <h2 className="mt-1 text-lg font-bold text-white sm:text-xl">
                  {lang === 'zh'
                    ? '经典建筑与影视空间 3D 复刻馆（10 期完整作品集规划）'
                    : 'Iconic Architecture & Cinema Spaces 3D Series (10-Episode Roadmap)'}
                </h2>
                <p className="mt-0.5 text-xs text-stone-400">
                  {lang === 'zh'
                    ? '每期标配：免登录可交互 3D 链接 + 多季节 AI 建筑大片 + 15-30 秒 ChatCut 漫游短视频'
                    : 'Every episode ships an interactive 3D URL, multi-mood AI architectural renders, and a 24s ChatCut short film.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSeriesDrawerOpen(false)}
                className="cursor-pointer rounded-xl border border-stone-800 bg-stone-900 px-3 py-1.5 text-xs text-stone-300 hover:border-stone-600 hover:text-white"
              >
                {lang === 'zh' ? '关闭' : 'Close'}
              </button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-6 md:grid-cols-2">
              {EPISODES_CATALOG.map((ep) => {
                const isLive = ep.status === 'live'
                return (
                  <div
                    key={ep.id}
                    className={`rounded-2xl border p-4 transition ${
                      isLive
                        ? 'border-amber-400/70 bg-gradient-to-br from-amber-500/15 via-stone-900 to-stone-950'
                        : 'border-stone-800/90 bg-stone-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-stone-800 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                          {ep.epCode}
                        </span>
                        <span className="text-[11px] font-medium text-stone-400">
                          {lang === 'zh' ? ep.categoryZh : ep.categoryEn}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                          isLive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                            : 'bg-stone-800 text-stone-400'
                        }`}
                      >
                        {isLive
                          ? lang === 'zh'
                            ? 'LIVE · 当前可交互'
                            : 'LIVE NOW'
                          : lang === 'zh'
                            ? '排期制作中'
                            : 'QUEUED'}
                      </span>
                    </div>

                    <h3 className="mt-2 text-sm font-bold text-white">
                      {lang === 'zh' ? ep.titleZh : ep.titleEn}
                    </h3>
                    <div className="mt-0.5 text-[11px] text-amber-200/80">
                      {lang === 'zh' ? ep.creatorAndYearZh : ep.creatorAndYearEn} ·{' '}
                      {lang === 'zh' ? ep.locationZh : ep.locationEn}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                      {lang === 'zh' ? ep.hookZh : ep.hookEn}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {ep.keyMetrics.map((m) => (
                        <span
                          key={m}
                          className="rounded border border-stone-800 bg-stone-950/70 px-2 py-0.5 font-mono text-[10px] text-stone-300"
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-800 bg-stone-900/90 px-6 py-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-3 font-mono text-stone-300">
                <a
                  href={AUTHOR_CONTACTS.xUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-300 hover:underline"
                >
                  <Sun className="h-3.5 w-3.5" />
                  <span>X {AUTHOR_CONTACTS.xHandle}</span>
                </a>
                <a
                  href={`mailto:${AUTHOR_CONTACTS.email}`}
                  className="inline-flex items-center gap-1 text-amber-200 hover:underline"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>{AUTHOR_CONTACTS.email}</span>
                </a>
                <a
                  href={AUTHOR_CONTACTS.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>WhatsApp {AUTHOR_CONTACTS.phoneDisplay}</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => setSeriesDrawerOpen(false)}
                className="cursor-pointer rounded-xl bg-amber-400 px-4 py-1.5 text-xs font-bold text-stone-950 hover:brightness-110"
              >
                {lang === 'zh' ? '返回 EP.01 流水别墅 3D 现场' : 'Explore EP.01 Fallingwater'}
              </button>
            </div>
          </div>
        </div>
      )}

      {lightboxAsset && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setGalleryModalId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl overflow-hidden rounded-3xl border border-stone-700 bg-stone-950 shadow-2xl"
          >
            <img
              src={lightboxAsset.imageUrl}
              alt={lang === 'zh' ? lightboxAsset.titleZh : lightboxAsset.titleEn}
              className="max-h-[75vh] w-full object-contain bg-black"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div>
                <span className="font-mono text-[10px] font-bold text-amber-300 uppercase">
                  {lightboxAsset.badge}
                </span>
                <h3 className="text-sm font-bold text-white">
                  {lang === 'zh' ? lightboxAsset.titleZh : lightboxAsset.titleEn}
                </h3>
                <p className="text-xs text-stone-400">
                  {lang === 'zh' ? lightboxAsset.subtitleZh : lightboxAsset.subtitleEn}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSeason(lightboxAsset.season)
                    setGalleryModalId(null)
                    setCameraStop(lightboxAsset.cameraStop)
                    setSplitPct(48)
                    setSplitCompare(true)
                  }}
                  className="cursor-pointer rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-stone-950"
                >
                  {lang === 'zh' ? '开启 3D vs 实景分屏拉帘' : 'Open 3D Split Compare'}
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryModalId(null)}
                  className="cursor-pointer rounded-xl border border-stone-700 px-3 py-1.5 text-xs text-stone-300"
                >
                  {lang === 'zh' ? '关闭' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

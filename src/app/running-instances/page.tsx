"use client"

import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

interface RunningInstance {
  id: string
  provider: string
  region: string
  instanceName: string
  gpuModel: string
  gpuCount: number
  pricePerHour: number
  currency: string
  status: 'running' | 'stopped'
  startedAt: string | null
  totalMs?: number
  machineName?: string
  template?: string
}

export default function RunningInstancesPage() {
  const [items, setItems] = useState<RunningInstance[]>([])
  const [now, setNow] = useState<number>(Date.now())
  const [detailId, setDetailId] = useState<string | null>(null)
  const [view, setView] = useState<'cards' | 'table'>('cards')
  const [timeScale, setTimeScale] = useState<'min' | 'hour' | 'day'>('min')
  const [compositions, setCompositions] = useState<Array<{ t: number; byId: Record<string, number> }>>([])

  useEffect(() => {
    try {
      const raw = localStorage.getItem('runningInstances')
      const parsed: RunningInstance[] = raw ? JSON.parse(raw) : []
      const normalized = parsed.map(i => ({ ...i, totalMs: i.totalMs || 0, startedAt: i.startedAt ?? null }))
      setItems(normalized)
    } catch {
      setItems([])
    }
  }, [])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const save = (next: RunningInstance[]) => {
    setItems(next)
    localStorage.setItem('runningInstances', JSON.stringify(next))
  }

  const stop = (id: string) => {
    const next: RunningInstance[] = items.map(i => {
      if (i.id !== id) return i
      const startedMs = i.startedAt ? new Date(i.startedAt).getTime() : null
      const elapsed = startedMs ? Math.max(0, now - startedMs) : 0
      return { ...i, status: 'stopped' as const, startedAt: null, totalMs: (i.totalMs || 0) + elapsed }
    })
    save(next)
  }

  const remove = (id: string) => {
    const next = items.filter(i => i.id !== id)
    save(next)
  }

  const restart = (id: string) => {
    const next: RunningInstance[] = items.map(i => i.id === id ? { ...i, status: 'running' as const, startedAt: new Date().toISOString() } : i)
    save(next)
  }

  const getElapsedMs = (i: RunningInstance) => {
    const base = i.totalMs || 0
    if (i.status === 'running' && i.startedAt) {
      return base + Math.max(0, now - new Date(i.startedAt).getTime())
    }
    return base
  }

  const formatDuration = (ms: number) => {
    const sec = Math.floor(ms / 1000)
    const h = Math.floor(sec / 3600)
    const m = Math.floor((sec % 3600) / 60)
    const s = sec % 60
    const pad = (n: number) => n.toString().padStart(2, '0')
    return `${h}:${pad(m)}:${pad(s)}`
  }

  const computeCost = (i: RunningInstance) => {
    const hours = getElapsedMs(i) / 3600000
    return i.pricePerHour * hours
  }

  const totalCost = useMemo(() => items.reduce((sum, i) => sum + computeCost(i), 0), [items, now])

  // 1초마다 각 인스턴스 누적비용 스냅샷 수집
  useEffect(() => {
    const snap: Record<string, number> = {}
    items.forEach(i => { snap[i.id] = computeCost(i) })
    setCompositions(prev => [...prev, { t: now, byId: snap }].slice(-86400))
  }, [now, items])

  const colorForId = (id: string) => {
    let hash = 0
    for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0
    const hue = Math.abs(hash) % 360
    return `hsl(${hue} 65% 55%)`
  }

  const renderStackedCostChart = () => {
    if (compositions.length < 2) return (
      <div className="text-xs text-muted-foreground">비용 데이터 축적 중...</div>
    )
    const windowMs = timeScale === 'min' ? 5 * 60 * 1000 : timeScale === 'hour' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000
    const domainStart = now - windowMs
    const samples = compositions.filter(s => s.t >= domainStart)
    const totals = samples.map(s => Object.values(s.byId).reduce((a, b) => a + b, 0))
    const maxTotal = Math.max(...totals, 1)
    const minT = domainStart
    const maxT = now
    const padding = 8
    const w = 680
    const h = 300
    const x = (t: number) => padding + (w - padding * 2) * ((t - minT) / Math.max(1, maxT - minT))
    const y = (v: number) => h - padding - (h - padding * 2) * (v / maxTotal)

    const xTickCount = timeScale === 'min' ? 6 : 7
    const xTicks: Array<{ x: number; label: string }> = []
    for (let i = 0; i < xTickCount; i++) {
      const t = minT + (i / (xTickCount - 1)) * (maxT - minT)
      const d = new Date(t)
      let label = ''
      if (timeScale === 'min') {
        const mm = String(d.getMinutes()).padStart(2, '0')
        const ss = String(d.getSeconds()).padStart(2, '0')
        label = `${mm}:${ss}`
      } else if (timeScale === 'hour') {
        const hh = String(d.getHours()).padStart(2, '0')
        const mm = String(d.getMinutes()).padStart(2, '0')
        label = `${hh}:${mm}`
      } else {
        const M = String(d.getMonth() + 1).padStart(2, '0')
        const D = String(d.getDate()).padStart(2, '0')
        const hh = String(d.getHours()).padStart(2, '0')
        label = `${M}/${D} ${hh}h`
      }
      xTicks.push({ x: x(t), label })
    }

    const yTicks: Array<{ y: number; label: string }> = []
    for (let i = 0; i <= 4; i++) {
      const v = (i / 4) * maxTotal
      yTicks.push({ y: y(v), label: v.toFixed(2) })
    }

    const stepMs = timeScale === 'min' ? 5000 : timeScale === 'hour' ? 60000 : 1800000
    const barWidth = Math.max(2, (w - padding * 2) / Math.max(1, Math.floor((maxT - minT) / stepMs)) - 2)

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[320px]">
        <rect x="0" y="0" width={w} height={h} fill="white" />
        {yTicks.map((t, idx) => (
          <g key={`y-${idx}`}>
            <line x1={padding} y1={t.y} x2={w - padding} y2={t.y} stroke="#e5e7eb" strokeWidth="1" />
            <text x={padding} y={t.y - 2} fontSize="10" fill="#64748b">{t.label}</text>
          </g>
        ))}
        <line x1={padding} y1={h - padding} x2={w - padding} y2={h - padding} stroke="#94a3b8" strokeWidth="1.5" />
        {xTicks.map((t, idx) => (
          <text key={`x-${idx}`} x={t.x} y={h - 2} fontSize="10" fill="#64748b" textAnchor="middle">{t.label}</text>
        ))}

        {samples.map((s, i) => {
          const x0 = x(s.t) - barWidth / 2
          let yBase = y(0)
          const entries = Object.entries(s.byId).sort(([a], [b]) => a.localeCompare(b))
          return (
            <g key={`s-${i}`}>
              {entries.map(([id, cost]) => {
                const rectHeight = y(0) - y(cost)
                const rectY = yBase - rectHeight
                const color = colorForId(id)
                yBase = rectY
                return <rect key={id} x={x0} y={rectY} width={barWidth} height={rectHeight} fill={color} opacity={0.9} />
              })}
            </g>
          )
        })}
      </svg>
    )
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Running Instances</h1>
      <p className="text-muted-foreground mt-1">현재 실행 중인 인스턴스 목록입니다. 시간 경과에 따른 비용을 실시간 계산합니다.</p>

      {/* View toggle & total */}
      <div className="mt-3 flex items-center justify-between">
        <div className="text-sm text-muted-foreground">총 비용(실시간): <span className="font-medium">${totalCost.toFixed(2)}/h 기준 누적</span></div>
        <div className="inline-flex rounded-md border overflow-hidden">
          <button className={`px-3 py-1 text-sm ${view === 'cards' ? 'bg-blue-50 text-blue-700' : 'hover:bg-muted'}`} onClick={() => setView('cards')}>Cards</button>
          <button className={`px-3 py-1 text-sm border-l ${view === 'table' ? 'bg-blue-50 text-blue-700' : 'hover:bg-muted'}`} onClick={() => setView('table')}>Table</button>
        </div>
      </div>

      {view === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
          {items.length === 0 && (
            <div className="text-sm text-muted-foreground">아직 실행된 인스턴스가 없습니다. GPU Marketplace에서 실행해보세요.</div>
          )}
          {items.map(item => (
            <Card key={item.id}>
              <CardHeader>
                <CardTitle className="text-base">{item.instanceName}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-muted-foreground">Provider</div>
                  <div>{item.provider}</div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="text-muted-foreground">Region</div>
                  <div>{item.region}</div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="text-muted-foreground">GPU</div>
                  <div>{item.gpuCount} × {item.gpuModel}</div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="text-muted-foreground">Price</div>
                  <div>{item.currency === 'USD' ? '$' : ''}{item.pricePerHour.toFixed(2)}{item.currency === 'USD' ? '/h' : ` ${item.currency}/h`}</div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="text-muted-foreground">Uptime</div>
                  <div>{formatDuration(getElapsedMs(item))}</div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="text-muted-foreground">Cost</div>
                  <div className="font-medium">{item.currency === 'USD' ? '$' : ''}{computeCost(item).toFixed(2)}</div>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant="outline" onClick={() => stop(item.id)} disabled={item.status !== 'running'}>Stop</Button>
                  <Button size="sm" variant="outline" onClick={() => restart(item.id)} disabled={item.status !== 'stopped'}>Restart</Button>
                  <Button size="sm" variant="secondary" onClick={() => setDetailId(item.id)}>Details</Button>
                  <Button size="sm" variant="destructive" onClick={() => remove(item.id)}>Delete</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="mt-4 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Machine</TableHead>
                <TableHead>Provider</TableHead>
                <TableHead>Region</TableHead>
                <TableHead>Instance</TableHead>
                <TableHead>GPU</TableHead>
                <TableHead className="text-right">$/h</TableHead>
                <TableHead className="text-right">Uptime</TableHead>
                <TableHead className="text-right">Cost</TableHead>
                <TableHead className="text-center w-40">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map(item => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.machineName || '-'}</TableCell>
                  <TableCell>{item.provider}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.region}</TableCell>
                  <TableCell className="font-mono text-sm">{item.instanceName}</TableCell>
                  <TableCell>{item.gpuCount}× {item.gpuModel}</TableCell>
                  <TableCell className="text-right font-mono">{item.currency === 'USD' ? '$' : ''}{item.pricePerHour.toFixed(2)}</TableCell>
                  <TableCell className="text-right">{formatDuration(getElapsedMs(item))}</TableCell>
                  <TableCell className="text-right font-semibold">{item.currency === 'USD' ? '$' : ''}{computeCost(item).toFixed(2)}</TableCell>
                  <TableCell className="text-center">
                    <div className="inline-flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => stop(item.id)} disabled={item.status !== 'running'}>Stop</Button>
                      <Button size="sm" variant="outline" onClick={() => restart(item.id)} disabled={item.status !== 'stopped'}>Restart</Button>
                      <Button size="sm" variant="secondary" onClick={() => setDetailId(item.id)}>Details</Button>
                      <Button size="sm" variant="destructive" onClick={() => remove(item.id)}>Delete</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {detailId && (() => {
        const i = items.find(x => x.id === detailId)
        if (!i) return null
        return (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-lg w-[520px] max-w-[95vw]">
              <div className="px-4 py-3 border-b flex items-center justify-between">
                <div className="font-semibold">Instance Details</div>
                <button className="text-sm text-muted-foreground" onClick={() => setDetailId(null)}>Close</button>
              </div>
              <div className="p-4 text-sm space-y-2">
                <div className="flex items-center justify-between"><div className="text-muted-foreground">Machine</div><div>{i.machineName || '-'}</div></div>
                <div className="flex items-center justify-between"><div className="text-muted-foreground">Provider</div><div>{i.provider}</div></div>
                <div className="flex items-center justify-between"><div className="text-muted-foreground">Region</div><div>{i.region}</div></div>
                <div className="flex items-center justify-between"><div className="text-muted-foreground">Instance</div><div>{i.instanceName}</div></div>
                <div className="flex items-center justify-between"><div className="text-muted-foreground">GPU</div><div>{i.gpuCount} × {i.gpuModel}</div></div>
                <div className="flex items-center justify-between"><div className="text-muted-foreground">Template</div><div>{i.template || '-'}</div></div>
                <div className="flex items-center justify-between"><div className="text-muted-foreground">Started</div><div>{i.startedAt ? new Date(i.startedAt).toLocaleString() : '-'}</div></div>
                <div className="flex items-center justify-between"><div className="text-muted-foreground">Uptime</div><div>{formatDuration(getElapsedMs(i))}</div></div>
                <div className="flex items-center justify-between"><div className="text-muted-foreground">Price</div><div>{i.currency === 'USD' ? '$' : ''}{i.pricePerHour.toFixed(2)}{i.currency === 'USD' ? '/h' : ` ${i.currency}/h`}</div></div>
                <div className="flex items-center justify-between"><div className="text-muted-foreground">Cost</div><div className="font-medium">{i.currency === 'USD' ? '$' : ''}{computeCost(i).toFixed(2)}</div></div>
              </div>
              <div className="px-4 py-3 border-t flex items-center justify-end gap-2">
                {i.status === 'running' ? (
                  <Button size="sm" variant="outline" onClick={() => { stop(i.id); setDetailId(null) }}>Stop</Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => { restart(i.id); setDetailId(null) }}>Restart</Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => setDetailId(null)}>Close</Button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* 비용 추적 차트 */}
      <div className="mt-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">실시간 총 비용 추적</CardTitle>
              <div className="inline-flex rounded-md border overflow-hidden">
                <button className={`px-3 py-1 text-xs ${timeScale === 'min' ? 'bg-blue-50 text-blue-700' : 'hover:bg-muted'}`} onClick={() => setTimeScale('min')}>분</button>
                <button className={`px-3 py-1 text-xs border-l ${timeScale === 'hour' ? 'bg-blue-50 text-blue-700' : 'hover:bg-muted'}`} onClick={() => setTimeScale('hour')}>시간</button>
                <button className={`px-3 py-1 text-xs border-l ${timeScale === 'day' ? 'bg-blue-50 text-blue-700' : 'hover:bg-muted'}`} onClick={() => setTimeScale('day')}>일</button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {renderStackedCostChart()}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}




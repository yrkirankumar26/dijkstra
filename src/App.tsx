import { useEffect, useMemo, useRef, useState } from "react";

type Node = { id: number; x: number; y: number };
type Edge = { from: number; to: number; weight: number };
type Mode = "add" | "connect" | "drag";

function dijkstra(nodes: Node[], edges: Edge[], src: number, dst: number) {
  const adj = new Map<number, { to: number; w: number }[]>();
  nodes.forEach((n) => adj.set(n.id, []));
  edges.forEach((e) => {
    adj.get(e.from)!.push({ to: e.to, w: e.weight });
    adj.get(e.to)!.push({ to: e.from, w: e.weight });
  });
  const dist = new Map<number, number>();
  const prev = new Map<number, number | null>();
  nodes.forEach((n) => {
    dist.set(n.id, Infinity);
    prev.set(n.id, null);
  });
  dist.set(src, 0);
  const visited = new Set<number>();
  while (visited.size < nodes.length) {
    let u = -1;
    let best = Infinity;
    for (const n of nodes) {
      if (!visited.has(n.id) && dist.get(n.id)! < best) {
        best = dist.get(n.id)!;
        u = n.id;
      }
    }
    if (u === -1) break;
    if (u === dst) break;
    visited.add(u);
    for (const { to, w } of adj.get(u)!) {
      const alt = dist.get(u)! + w;
      if (alt < dist.get(to)!) {
        dist.set(to, alt);
        prev.set(to, u);
      }
    }
  }
  const path: number[] = [];
  let cur: number | null = dst;
  if (dist.get(dst) === Infinity) return { path: [], distance: Infinity };
  while (cur !== null) {
    path.unshift(cur);
    cur = prev.get(cur) ?? null;
  }
  return { path, distance: dist.get(dst)! };
}

export default function App() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [mode, setMode] = useState<Mode>("add");
  const [src, setSrc] = useState<number | null>(null);
  const [dst, setDst] = useState<number | null>(null);
  const [connectFrom, setConnectFrom] = useState<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [dark, setDark] = useState(false);
  const nextId = useRef(0);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const result = useMemo(() => {
    if (src === null || dst === null || src === dst) return null;
    if (!nodes.find((n) => n.id === src) || !nodes.find((n) => n.id === dst))
      return null;
    return dijkstra(nodes, edges, src, dst);
  }, [nodes, edges, src, dst]);

  const pathEdges = useMemo(() => {
    if (!result || result.path.length < 2) return new Set<string>();
    const s = new Set<string>();
    for (let i = 0; i < result.path.length - 1; i++) {
      const a = result.path[i];
      const b = result.path[i + 1];
      s.add(a < b ? `${a}-${b}` : `${b}-${a}`);
    }
    return s;
  }, [result]);

  const getSvgPoint = (e: React.MouseEvent) => {
    const svg = svgRef.current!;
    const rect = svg.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleSvgClick = (e: React.MouseEvent) => {
    if (mode !== "add") return;
    if ((e.target as Element).closest("[data-node]")) return;
    const p = getSvgPoint(e);
    const id = nextId.current++;
    setNodes((n) => [...n, { id, x: p.x, y: p.y }]);
  };

  const handleNodeMouseDown = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (mode === "drag") {
      setDragging(id);
    } else if (mode === "connect") {
      if (connectFrom === null) {
        setConnectFrom(id);
      } else if (connectFrom === id) {
        setConnectFrom(null);
      } else {
        const exists = edges.some(
          (ed) =>
            (ed.from === connectFrom && ed.to === id) ||
            (ed.from === id && ed.to === connectFrom)
        );
        if (!exists) {
          const w = window.prompt("Edge weight?", "1");
          const weight = Number(w);
          if (w !== null && !Number.isNaN(weight) && weight > 0) {
            setEdges((es) => [...es, { from: connectFrom, to: id, weight }]);
          }
        }
        setConnectFrom(null);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (dragging === null) return;
    const p = getSvgPoint(e);
    setNodes((ns) =>
      ns.map((n) => (n.id === dragging ? { ...n, x: p.x, y: p.y } : n))
    );
  };

  const handleMouseUp = () => setDragging(null);

  const deleteNode = (id: number) => {
    setNodes((ns) => ns.filter((n) => n.id !== id));
    setEdges((es) => es.filter((e) => e.from !== id && e.to !== id));
    if (src === id) setSrc(null);
    if (dst === id) setDst(null);
  };

  const reset = () => {
    setNodes([]);
    setEdges([]);
    setSrc(null);
    setDst(null);
    setConnectFrom(null);
    nextId.current = 0;
  };

  const label = (id: number) => `N${id}`;

  const modeBtnClass = (m: Mode) =>
    `rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
      mode === m
        ? "bg-blue-600 text-white"
        : "border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--accent)]"
    }`;

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--background)", color: "var(--foreground)" }}>
      <header className="border-b" style={{ borderColor: "var(--border)" }}>
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">Shortest Path Finder</h1>
            <p className="text-xs sm:text-sm" style={{ color: "var(--muted-foreground)" }}>
              Visualize Dijkstra's algorithm on your own graph
            </p>
          </div>
          <button
            onClick={() => setDark((d) => !d)}
            className="self-start rounded-md border px-3 py-1.5 text-sm font-medium hover:opacity-90 sm:self-auto"
            style={{ borderColor: "var(--border)", backgroundColor: "var(--card)" }}
          >
            {dark ? "☀ Light" : "🌙 Dark"}
          </button>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[1fr_320px]">
        <section className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { setMode("add"); setConnectFrom(null); }} className={modeBtnClass("add")}>
              ➕ Add Node
            </button>
            <button onClick={() => { setMode("connect"); setConnectFrom(null); }} className={modeBtnClass("connect")}>
              🔗 Connect
            </button>
            <button onClick={() => { setMode("drag"); setConnectFrom(null); }} className={modeBtnClass("drag")}>
              ✋ Drag
            </button>
            <button
              onClick={reset}
              className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-red-50"
              style={{ borderColor: "#ef4444", color: "#ef4444" }}
            >
              🗑 Reset
            </button>
          </div>

          <div
            className="overflow-hidden rounded-lg border shadow-sm"
            style={{ backgroundColor: "var(--card)", borderColor: "var(--border)" }}
          >
            <svg
              ref={svgRef}
              onClick={handleSvgClick}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className="block h-[60vh] w-full touch-none select-none"
              style={{ cursor: mode === "add" ? "crosshair" : "default" }}
            >
              <defs>
                <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path
                    d="M 32 0 L 0 0 0 32"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.08"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />

              {edges.map((e, i) => {
                const a = nodes.find((n) => n.id === e.from);
                const b = nodes.find((n) => n.id === e.to);
                if (!a || !b) return null;
                const key = e.from < e.to ? `${e.from}-${e.to}` : `${e.to}-${e.from}`;
                const onPath = pathEdges.has(key);
                return (
                  <g key={i}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={onPath ? "#ef4444" : "currentColor"}
                      strokeOpacity={onPath ? 1 : 0.5}
                      strokeWidth={onPath ? 4 : 2}
                    />
                    <rect
                      x={(a.x + b.x) / 2 - 12}
                      y={(a.y + b.y) / 2 - 10}
                      width="24"
                      height="18"
                      rx="4"
                      fill="var(--card)"
                      stroke="currentColor"
                      strokeOpacity="0.3"
                    />
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 + 4}
                      textAnchor="middle"
                      fontSize="12"
                      fill="currentColor"
                    >
                      {e.weight}
                    </text>
                  </g>
                );
              })}

              {nodes.map((n) => {
                const isSrc = n.id === src;
                const isDst = n.id === dst;
                const isSel = n.id === connectFrom;
                const onPath = result?.path.includes(n.id);
                return (
                  <g
                    key={n.id}
                    data-node
                    onMouseDown={(e) => handleNodeMouseDown(e, n.id)}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      deleteNode(n.id);
                    }}
                    style={{
                      cursor:
                        mode === "drag"
                          ? "grab"
                          : mode === "connect"
                          ? "pointer"
                          : "default",
                    }}
                  >
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r="20"
                      fill={
                        isSrc
                          ? "#22c55e"
                          : isDst
                          ? "#ef4444"
                          : isSel
                          ? "#3b82f6"
                          : onPath
                          ? "#fca5a5"
                          : "var(--primary)"
                      }
                      stroke="var(--background)"
                      strokeWidth="3"
                    />
                    <text
                      x={n.x}
                      y={n.y + 4}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="bold"
                      fill="var(--primary-foreground)"
                      pointerEvents="none"
                    >
                      {label(n.id)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
            {mode === "add" && "Click the canvas to add nodes. Double-click a node to delete it."}
            {mode === "connect" && "Click two nodes in sequence to create a weighted edge."}
            {mode === "drag" && "Drag nodes to reposition them."}
          </p>
        </section>

        <aside
          className="space-y-4 rounded-lg border p-4"
          style={{ backgroundColor: "var(--card)", borderColor: "var(--border)" }}
        >
          <div>
            <h2 className="mb-2 text-sm font-semibold">Source</h2>
            <select
              value={src ?? ""}
              onChange={(e) => setSrc(e.target.value === "" ? null : Number(e.target.value))}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ borderColor: "var(--input)", backgroundColor: "var(--background)" }}
            >
              <option value="">— select —</option>
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {label(n.id)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-semibold">Destination</h2>
            <select
              value={dst ?? ""}
              onChange={(e) => setDst(e.target.value === "" ? null : Number(e.target.value))}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{ borderColor: "var(--input)", backgroundColor: "var(--background)" }}
            >
              <option value="">— select —</option>
              {nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {label(n.id)}
                </option>
              ))}
            </select>
          </div>

          <div
            className="rounded-md border p-3"
            style={{ backgroundColor: "var(--background)", borderColor: "var(--border)" }}
          >
            <h2 className="mb-2 text-sm font-semibold">Result</h2>
            {!result && (
              <p className="text-xs" style={{ color: "var(--muted-foreground)" }}>
                Pick source and destination.
              </p>
            )}
            {result && result.distance === Infinity && (
              <p className="text-sm" style={{ color: "#ef4444" }}>No path exists.</p>
            )}
            {result && result.distance !== Infinity && (
              <div className="space-y-2 text-sm">
                <div>
                  <span style={{ color: "var(--muted-foreground)" }}>Distance: </span>
                  <span className="font-bold" style={{ color: "#ef4444" }}>{result.distance}</span>
                </div>
                <div>
                  <span style={{ color: "var(--muted-foreground)" }}>Path: </span>
                  <span className="font-mono text-xs">
                    {result.path.map(label).join(" → ")}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div
            className="rounded-md p-3 text-xs"
            style={{ backgroundColor: "var(--muted)", color: "var(--muted-foreground)" }}
          >
            <p className="mb-1 font-semibold" style={{ color: "var(--foreground)" }}>Stats</p>
            <p>Nodes: {nodes.length}</p>
            <p>Edges: {edges.length}</p>
          </div>
        </aside>
      </main>
    </div>
  );
}

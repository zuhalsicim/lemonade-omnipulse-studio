import React, { useEffect, useRef } from "react";

interface Props {
  objData: string;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function parseObj(obj: string): { verts: Vec3[]; edges: [number, number][] } {
  const verts: Vec3[] = [];
  const edgeSet = new Set<string>();
  const edges: [number, number][] = [];

  for (const raw of obj.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("v ")) {
      const parts = line.split(/\s+/);
      if (parts.length >= 4) {
        verts.push({ x: Number(parts[1]), y: Number(parts[2]), z: Number(parts[3]) });
      }
    } else if (line.startsWith("f ")) {
      const idxs = line
        .split(/\s+/)
        .slice(1)
        .map((tok) => parseInt(tok.split("/")[0], 10) - 1)
        .filter((n) => !Number.isNaN(n) && n >= 0);
      for (let i = 0; i < idxs.length; i++) {
        const a = idxs[i];
        const b = idxs[(i + 1) % idxs.length];
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (!edgeSet.has(key)) {
          edgeSet.add(key);
          edges.push([a, b]);
        }
      }
    }
  }
  return { verts, edges };
}

export const MeshViewer3D: React.FC<Props> = ({ objData }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { verts, edges } = parseObj(objData);
    let animId = 0;
    let angle = 0;

    const render = () => {
      angle += 0.014;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "#07090e";
      ctx.fillRect(0, 0, w, h);

      // Subtle perspective grid
      ctx.strokeStyle = "rgba(34, 211, 238, 0.08)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const cosY = Math.cos(angle);
      const sinY = Math.sin(angle);
      const cosX = Math.cos(0.38);
      const sinX = Math.sin(0.38);

      const projected = verts.map((v) => {
        const rx = v.x * cosY - v.z * sinY;
        const rz = v.x * sinY + v.z * cosY;
        const ry = v.y * cosX - rz * sinX;
        const rz2 = v.y * sinX + rz * cosX + 4.0;
        const scale = 230 / Math.max(rz2, 0.6);
        return { x: w / 2 + rx * scale, y: h / 2 - ry * scale, z: rz2 };
      });

      for (const [a, b] of edges) {
        const pa = projected[a];
        const pb = projected[b];
        if (!pa || !pb) continue;
        const depth = Math.max(0.25, Math.min(1, 3.6 / ((pa.z + pb.z) / 2)));
        ctx.strokeStyle = `rgba(237, 28, 36, ${0.35 + depth * 0.65})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }

      for (const p of projected) {
        ctx.fillStyle = "#67e8f9";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [objData]);

  return (
    <canvas
      ref={canvasRef}
      width={460}
      height={260}
      style={{ width: "100%", height: "260px", borderRadius: "10px", border: "1px solid #232c40" }}
    />
  );
};

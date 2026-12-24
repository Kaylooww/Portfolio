import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  // Redraw once the self-hosted fonts are in, so the lettering isn't the fallback face.
  void document.fonts?.ready.then(() => {
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    draw(ctx);
    tex.needsUpdate = true;
  });
  return tex;
}

/** The boarding-door badge: the same white KC disc as the loader emblem, so the flying logo docks onto its twin. */
export const kcBadgeTexture = () =>
  canvasTexture(256, 256, (ctx) => {
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(15,23,42,.18)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 128, 126, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = "700 116px 'Space Grotesk Variable', 'Space Grotesk', system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('KC', 126, 136);
  });

/** Car number stencilled on the shoulder (Figma "Car No."): ink at 55%, JetBrains Mono. */
export const carNumberTexture = (n: number) =>
  canvasTexture(128, 64, (ctx) => {
    ctx.fillStyle = 'rgba(15,23,42,.55)';
    ctx.font = "700 48px 'JetBrains Mono Variable', monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n).padStart(2, '0'), 64, 34);
  });

export const overheadSignTexture = (carIndex: number, title: string, accent: string) =>
  canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = '#050a19';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = accent;
    ctx.font = "700 20px 'JetBrains Mono Variable', monospace";
    ctx.textAlign = 'center';
    ctx.fillText(`CAR 0${carIndex + 1} // COMPARTMENT 0${carIndex + 1}`, 256, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = "700 34px 'Space Grotesk Variable', system-ui, sans-serif";
    ctx.fillText(title.toUpperCase(), 256, 92);
  });

/** Soft band under a car (Figma "Anti-Gravity Glow"): white core fading out across the width, eased at both ends. */
export const hoverGlowTexture = () =>
  canvasTexture(64, 256, (ctx) => {
    const across = ctx.createLinearGradient(0, 0, 64, 0);
    across.addColorStop(0, 'rgba(255,255,255,0)');
    across.addColorStop(0.5, 'rgba(255,255,255,1)');
    across.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = across;
    ctx.fillRect(0, 0, 64, 256);
    const along = ctx.createLinearGradient(0, 0, 0, 256);
    along.addColorStop(0, 'rgba(0,0,0,0)');
    along.addColorStop(0.12, 'rgba(0,0,0,1)');
    along.addColorStop(0.88, 'rgba(0,0,0,1)');
    along.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = along;
    ctx.fillRect(0, 0, 64, 256);
    ctx.globalCompositeOperation = 'source-over';
  });

/** Light falling off from a strip: white at the top edge, black at the bottom (used additively). */
export const washTexture = () =>
  canvasTexture(4, 128, (ctx) => {
    for (let y = 0; y < 128; y++) {
      const v = Math.round(255 * (1 - y / 127) ** 2.4);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 4, 1);
    }
  });

/** Soft round glow, white core on black (used additively). */
export const radialTexture = () =>
  canvasTexture(128, 128, (ctx) => {
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 10; i++) {
      const v = Math.round(255 * (1 - i / 10) ** 2.6);
      grad.addColorStop(i / 10, `rgb(${v},${v},${v})`);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  });

/** Faint diagonal reflections on the window glass (used additively). */
export const sheenTexture = () =>
  canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 512, 128);
    for (const [x, w, v] of [[40, 46, 120], [104, 12, 80], [250, 70, 90], [340, 16, 120], [430, 34, 70]] as const) {
      const grad = ctx.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, `rgb(${v},${v},${v})`);
      grad.addColorStop(1, 'rgb(0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x + 60, 0);
      ctx.lineTo(x + 60 + w, 0);
      ctx.lineTo(x + w, 128);
      ctx.lineTo(x, 128);
      ctx.fill();
    }
  });

/** Side wall shading for a panel of length × height metres (mapped on metres): soft top light, dark foot, panel seams. */
export const wallTexture = (length: number, height: number) => {
  const tex = canvasTexture(1024, 512, (ctx) => {
    const shade = ctx.createLinearGradient(0, 0, 0, 512);
    for (const [at, v] of [[0, 150], [0.16, 235], [0.62, 225], [0.7, 200], [0.93, 110], [0.94, 70], [1, 45]] as const) shade.addColorStop(at, `rgb(${v},${v},${v})`);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    for (const z of [-1.585, 1.585]) ctx.fillRect(((z + length / 2) / length) * 1024 - 1, 0, 2, 512);
    for (const y of [0.18, 0.5]) ctx.fillRect(0, (1 - y / height) * 512, 1024, 2);
  });
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(1 / length, 1 / height);
  tex.offset.set(0.5, 0);
  tex.anisotropy = 4;
  return tex;
};

/** Aisle runner: overlapping wave scales (seigaiha), a nod to the Shinkansen this train is drawn from. */
export const carpetTexture = () => {
  const tex = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#b9bfcc';
    ctx.fillRect(0, 0, 128, 128);
    ctx.lineWidth = 3;
    for (let row = -1; row <= 4; row++)
      for (let col = -1; col <= 2; col++) {
        const [x, y] = [col * 64 + (row % 2 ? 32 : 0), row * 32 + 32];
        for (const [r, fill] of [[32, '#aab1c0'], [22, '#c3c9d6'], [12, '#aab1c0']] as const) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      }
  });
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(5, 38);
  tex.anisotropy = 8;
  return tex;
};

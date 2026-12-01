import * as THREE from 'three';

function finalizeTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  tex.needsUpdate = true;
  return tex;
}

export function createFootballPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Mowed grass stripes
  const stripes = 12;
  const stripeH = canvas.height / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#22c55e';
    ctx.fillRect(0, i * stripeH, canvas.width, stripeH);
  }

  // White crisp pitch lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 6;
  const pad = 28;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.strokeRect(pad, pad, w, h);

  // Center line & circle
  ctx.beginPath();
  ctx.moveTo(pad, canvas.height / 2);
  ctx.lineTo(canvas.width - pad, canvas.height / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 58, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 6, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes (North & South)
  const penW = 210;
  const penH = 95;
  ctx.strokeRect((canvas.width - penW) / 2, pad, penW, penH);
  ctx.strokeRect((canvas.width - penW) / 2, canvas.height - pad - penH, penW, penH);

  const goalBoxW = 110;
  const goalBoxH = 42;
  ctx.strokeRect((canvas.width - goalBoxW) / 2, pad, goalBoxW, goalBoxH);
  ctx.strokeRect((canvas.width - goalBoxW) / 2, canvas.height - pad - goalBoxH, goalBoxW, goalBoxH);

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createTakrawCourtTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Two courts stacked vertically
  const courts = [
    { x: 34, y: 28, w: 188, h: 206 },
    { x: 34, y: 278, w: 188, h: 206 },
  ];

  courts.forEach((c) => {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(c.x, c.y, c.w, c.h);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(c.x + 8, c.y + 8, c.w - 16, c.h - 16);

    // Center net line
    ctx.beginPath();
    ctx.moveTo(c.x + 8, c.y + c.h / 2);
    ctx.lineTo(c.x + c.w - 8, c.y + c.h / 2);
    ctx.stroke();

    // Service circles
    ctx.beginPath();
    ctx.arc(c.x + c.w / 2, c.y + c.h * 0.25, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.x + c.w / 2, c.y + c.h * 0.75, 12, 0, Math.PI * 2);
    ctx.stroke();
  });

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createHighwayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle asphalt grain
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 600; i++) {
    ctx.fillRect((i * 73) % 1024, (i * 37) % 256, 3, 2);
  }

  // Outer edge white lines
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 14, canvas.width, 6);
  ctx.fillRect(0, canvas.height - 20, canvas.width, 6);

  // Double yellow center line
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, canvas.height / 2 - 8, canvas.width, 5);
  ctx.fillRect(0, canvas.height / 2 + 3, canvas.width, 5);

  // Dashed lane lines
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  for (let x = 20; x < canvas.width; x += 64) {
    ctx.fillRect(x, canvas.height * 0.27, 34, 4);
    ctx.fillRect(x, canvas.height * 0.73, 34, 4);
  }

  const tex = finalizeTexture(canvas, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

export function createCollegeSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Rich navy/gold plaque matching Thai technical college signboard
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.5, '#1e3a8a');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Gold border frame
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  // Title text
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 74px "Prompt", "Sarabun", sans-serif';
  ctx.fillText('วิทยาลัยเทคนิคสุโขทัย', canvas.width / 2, 106);

  ctx.fillStyle = '#fde047';
  ctx.font = '600 30px "Prompt", "Sarabun", sans-serif';
  ctx.fillText('SUKHOTHAI TECHNICAL COLLEGE', canvas.width / 2, 178);

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createHighwaySignTexture(
  text: string,
  arrowDir: 'left' | 'right',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15803d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px "Prompt", "Sarabun", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const label = arrowDir === 'left' ? `◀  ${text}` : `${text}  ▶`;
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createLightPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 224, 130, 0.95)');
  grad.addColorStop(0.35, 'rgba(255, 200, 90, 0.45)');
  grad.addColorStop(1, 'rgba(255, 180, 60, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMetalSheetTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Corrugated metal-sheet ribs
  const ribCount = 16;
  const ribW = canvas.width / ribCount;
  for (let i = 0; i < ribCount; i++) {
    const x = i * ribW;
    const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(0.35, '#e2e8f0');
    grad.addColorStop(0.7, '#f8fafc');
    grad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribW, canvas.height);
  }

  // Subtle horizontal sheet lap seam
  ctx.fillStyle = 'rgba(71, 85, 105, 0.28)';
  ctx.fillRect(0, 126, canvas.width, 3);

  const tex = finalizeTexture(canvas, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 6);
  return tex;
}

export function createSolarPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Silver aluminum outer frame
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Deep photovoltaic navy-blue panel body
  ctx.fillStyle = '#0f295c';
  ctx.fillRect(6, 6, canvas.width - 12, canvas.height - 12);

  // Subtle solar silicon cell sheen
  const cols = 4;
  const rows = 6;
  const cellW = (canvas.width - 16) / cols;
  const cellH = (canvas.height - 16) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#173a7a' : '#133168';
      ctx.fillRect(8 + c * cellW + 1, 8 + r * cellH + 1, cellW - 2, cellH - 2);
    }
  }

  // Crisp silver cell gridlines
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
  ctx.lineWidth = 1.5;
  for (let c = 1; c < cols; c++) {
    ctx.beginPath();
    ctx.moveTo(8 + c * cellW, 6);
    ctx.lineTo(8 + c * cellW, canvas.height - 6);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    ctx.beginPath();
    ctx.moveTo(6, 8 + r * cellH);
    ctx.lineTo(canvas.width - 6, 8 + r * cellH);
    ctx.stroke();
  }

  const tex = finalizeTexture(canvas, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 8);
  return tex;
}


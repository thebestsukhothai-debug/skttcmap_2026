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
  canvas.width = 1280;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  const drawSign = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Rich maroon / burgundy background (สีเลือดหมู)
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#500717');
    grad.addColorStop(0.5, '#7a0f26');
    grad.addColorStop(1, '#4a0514');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Gold double border frame
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, canvas.width - 52, canvas.height - 52);

    const maxTextWidth = canvas.width - 200;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const drawCenteredLeft = (text: string, cy: number) => {
      const w = ctx.measureText(text).width;
      const x = Math.round((canvas.width - w) / 2);
      ctx.fillText(text, x, cy);
    };

    // Main Title centered horizontally on the signboard
    let titleFontSize = 76;
    ctx.font = `700 ${titleFontSize}px "Prompt", "Sarabun", sans-serif`;
    while (ctx.measureText('วิทยาลัยเทคนิคสุโขทัย').width > maxTextWidth && titleFontSize > 40) {
      titleFontSize -= 2;
      ctx.font = `700 ${titleFontSize}px "Prompt", "Sarabun", sans-serif`;
    }

    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#ffffff';
    drawCenteredLeft('วิทยาลัยเทคนิคสุโขทัย', 114);

    // Subtitle: OVEC Thailand
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    let subFontSize = 32;
    ctx.font = `600 ${subFontSize}px "Prompt", "Sarabun", sans-serif`;
    while (
      ctx.measureText('สำนักงานคณะกรรมการการอาชีวศึกษา').width > maxTextWidth &&
      subFontSize > 20
    ) {
      subFontSize -= 1;
      ctx.font = `600 ${subFontSize}px "Prompt", "Sarabun", sans-serif`;
    }
    ctx.fillStyle = '#fde047';
    drawCenteredLeft('สำนักงานคณะกรรมการการอาชีวศึกษา', 188);

    // English subtitle
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#fef3c7';
    ctx.font = '600 24px "Prompt", "Sarabun", sans-serif';
    drawCenteredLeft('SUKHOTHAI TECHNICAL COLLEGE', 238);
  };

  drawSign();
  const tex = finalizeTexture(canvas, maxAnisotropy);

  if (typeof document !== 'undefined' && document.fonts) {
    void Promise.all([
      document.fonts.load('700 76px "Prompt"').catch(() => []),
      document.fonts.load('600 32px "Prompt"').catch(() => []),
      document.fonts.ready,
    ]).then(() => {
      drawSign();
      tex.needsUpdate = true;
    });
  }

  return tex;
}

export function createHighwaySignTexture(
  text: string,
  arrowDir: 'left' | 'right',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const label = arrowDir === 'left' ? `◀  ${text}` : `${text}  ▶`;

  const drawRoadSign = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

    const maxTextWidth = canvas.width - 110;
    let fontSize = 58;
    ctx.font = `700 ${fontSize}px "Prompt", "Sarabun", sans-serif`;
    while (ctx.measureText(label).width > maxTextWidth && fontSize > 28) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px "Prompt", "Sarabun", sans-serif`;
    }

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(label).width;
    const x = Math.round((canvas.width - w) / 2);
    ctx.fillText(label, x, canvas.height / 2);
  };

  drawRoadSign();
  const tex = finalizeTexture(canvas, maxAnisotropy);

  if (typeof document !== 'undefined' && document.fonts) {
    void Promise.all([
      document.fonts.load('700 58px "Prompt"').catch(() => []),
      document.fonts.ready,
    ]).then(() => {
      drawRoadSign();
      tex.needsUpdate = true;
    });
  }

  return tex;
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

export function createRicePaddyTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Soft pastel/sage Sukhothai rice-paddy base (gentle, not dark or overly saturated)
  ctx.fillStyle = '#b6dfa0';
  ctx.fillRect(0, 0, 512, 512);

  // Patchwork of rice paddy plots (แปลงนา) with subtle varied soft greens
  const plots: Array<[number, number, number, number, string]> = [
    [0, 0, 170, 140, '#b9e2a4'],
    [170, 0, 180, 140, '#a8d592'],
    [350, 0, 162, 140, '#c3e7ad'],
    [0, 140, 130, 165, '#add996'],
    [130, 140, 220, 165, '#c6e9b2'],
    [350, 140, 162, 165, '#b2dd9c'],
    [0, 305, 195, 207, '#c0e5aa'],
    [195, 305, 155, 207, '#a7d490'],
    [350, 305, 162, 207, '#b8e0a1'],
  ];

  plots.forEach(([px, py, pw, ph, color], idx) => {
    ctx.fillStyle = color;
    ctx.fillRect(px, py, pw, ph);

    // Subtle sunlit rice-crop rows inside each plot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    const horizontal = idx % 2 === 0;
    if (horizontal) {
      for (let y = py + 8; y < py + ph - 4; y += 12) {
        ctx.fillRect(px + 6, y, pw - 12, 2);
      }
    } else {
      for (let x = px + 8; x < px + pw - 4; x += 12) {
        ctx.fillRect(x, py + 6, 2, ph - 12);
      }
    }
  });

  // Subtle thin irrigation canal (คูน้ำเล็ก)
  ctx.fillStyle = 'rgba(147, 197, 253, 0.55)';
  ctx.fillRect(347, 0, 6, 512);

  // Soft natural earthen rice-field bunds (คันนา)
  ctx.strokeStyle = '#c8c39b';
  ctx.lineWidth = 4;
  [140, 305].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  });
  [170, 350].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 140);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.moveTo(130, 140);
  ctx.lineTo(130, 305);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(195, 305);
  ctx.lineTo(195, 512);
  ctx.stroke();

  const tex = finalizeTexture(canvas, maxAnisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

export function createInteriorRoomSignTexture(
  label: string,
  isStairs: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  const drawLabel = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Clean high-contrast plaque
    ctx.fillStyle = isStairs ? '#92400e' : '#1e293b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = isStairs ? '#fcd34d' : '#60a5fa';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    // Word-wrap up to 2 lines cleanly so long Thai room titles fit legibly
    const maxWidth = canvas.width - 44;
    let fontSize = 40;
    const splitTwoLines = (text: string): string[] => {
      if (ctx.measureText(text).width <= maxWidth) return [text];
      const mid = Math.floor(text.length / 2);
      // Prefer splitting around space or Thai word boundaries near middle
      let best = mid;
      let bestDist = 999;
      for (let i = 3; i < text.length - 3; i++) {
        if (text[i] === ' ' || text[i] === 'ฯ') {
          const d = Math.abs(i - mid);
          if (d < bestDist) {
            bestDist = d;
            best = i + 1;
          }
        }
      }
      const line1 = text.slice(0, best).trim();
      const line2 = text.slice(best).trim();
      return line2 ? [line1, line2] : [line1];
    };

    ctx.font = `700 ${fontSize}px "Prompt", "Sarabun", sans-serif`;
    let lines = splitTwoLines(label);
    while (
      lines.some((ln) => ctx.measureText(ln).width > maxWidth) &&
      fontSize > 24
    ) {
      fontSize -= 2;
      ctx.font = `700 ${fontSize}px "Prompt", "Sarabun", sans-serif`;
      lines = splitTwoLines(label);
    }

    ctx.fillStyle = isStairs ? '#fef3c7' : '#f8fafc';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    if (lines.length === 1) {
      const w = ctx.measureText(lines[0]).width;
      ctx.fillText(lines[0], Math.round((canvas.width - w) / 2), canvas.height / 2);
    } else {
      const lineGap = fontSize * 1.18;
      const startY = canvas.height / 2 - lineGap / 2;
      lines.forEach((ln, idx) => {
        const w = ctx.measureText(ln).width;
        ctx.fillText(ln, Math.round((canvas.width - w) / 2), startY + idx * lineGap);
      });
    }
  };

  drawLabel();
  const tex = finalizeTexture(canvas, maxAnisotropy);

  if (typeof document !== 'undefined' && document.fonts) {
    void Promise.all([
      document.fonts.load('700 40px "Prompt"').catch(() => []),
      document.fonts.ready,
    ]).then(() => {
      drawLabel();
      tex.needsUpdate = true;
    });
  }

  return tex;
}

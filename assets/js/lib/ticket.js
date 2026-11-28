/**
 * Bilhete ODD ZEN — talão de papel desenhado em canvas.
 * Formato vertical, pensado para o Telegram: 1080 × 1400 numa simples e mais alto
 * quando há várias seleções (dupla, tripla, múltipla).
 */
const WIDTH = 1080;
let HEIGHT = 1400;
const SCALE = 2;
const SANS = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const MONO = '"Space Mono", ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace';

const BACKDROP = '#070707';
const TAGLINE = 'STAY CALM. READ THE GAME.';
const SUBTITLE = 'SPORTS • ODDS • ANALYSIS';
const PAPER_TOP = '#f6f0e4';
const PAPER_BOTTOM = '#ece4d3';
const INK = '#16130e';
const INK_MUTED = '#7a7163';
const INK_LINE = 'rgba(22,19,14,0.28)';

// Geometria do talão
let SLIP = { x0: 70, x1: 1010, y0: 45, y1: 1355 };
const TOOTH = { width: 28, depth: 14 };
const NOTCH_R = 24;
let PERFS = [640, 1150];
const LEFT = 130;
const RIGHT = 950;
const WIDTH_INNER = RIGHT - LEFT;

export const THEMES = {
  gold: { accent: '#f5c04a', deep: '#d69a1f' },
  green: { accent: '#34d399', deep: '#10b981' },
  blue: { accent: '#60a5fa', deep: '#3b82f6' },
};

const LIVE_RED = '#dc2626';
const RESULT_STAMPS = {
  won: ['GANHA', '#15803d'],
  lost: ['PERDIDA', '#b91c1c'],
  void: ['ANULADA', '#57534e'],
};

const rgb = (hex) => {
  const value = parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255},${(value >> 8) & 255},${value & 255}`;
};
const rgba = (hex, alpha) => `rgba(${rgb(hex)},${alpha})`;
const upper = (text) => text.toLocaleUpperCase('pt-PT');

// Números pseudo-aleatórios estáveis: o mesmo bilhete gera sempre o mesmo código e textura.
function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

// Texto com espaçamento entre letras (compatível com todos os navegadores).
function spacedWidth(ctx, text, spacing) {
  let total = 0;
  for (const char of text) total += ctx.measureText(char).width + spacing;
  return Math.max(0, total - spacing);
}

function drawSpaced(ctx, text, x, y, spacing, align = 'left') {
  const total = spacedWidth(ctx, text, spacing);
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.textAlign = 'left';
  for (const char of text) {
    ctx.fillText(char, cursor, y);
    cursor += ctx.measureText(char).width + spacing;
  }
  return total;
}

function truncateSpaced(ctx, text, spacing, maxWidth) {
  if (spacedWidth(ctx, text, spacing) <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && spacedWidth(ctx, `${result}…`, spacing) > maxWidth) result = result.slice(0, -1);
  return `${result}…`;
}

function fitFont(ctx, text, weight, size, maxWidth, minSize = 16) {
  let current = size;
  ctx.font = `${weight} ${current}px ${SANS}`;
  while (ctx.measureText(text).width > maxWidth && current > minSize) {
    current -= 2;
    ctx.font = `${weight} ${current}px ${SANS}`;
  }
  return current;
}

function wrapText(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const attempt = line ? `${line} ${word}` : word;
    if (!line || ctx.measureText(attempt).width <= maxWidth) line = attempt;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function dashedLine(ctx, x1, y1, x2, y2, color = INK_LINE, width = 2.5, dash = [10, 9]) {
  ctx.save();
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

/* ---------- Talão ---------- */

function slipPath(ctx) {
  const { x0, x1, y0, y1 } = SLIP;
  const { width, depth } = TOOTH;
  const teeth = Math.round((x1 - x0) / width);
  const step = (x1 - x0) / teeth;

  ctx.beginPath();
  ctx.moveTo(x0, y0 + depth);
  for (let i = 0; i < teeth; i += 1) {
    ctx.lineTo(x0 + step * (i + 0.5), y0);
    ctx.lineTo(x0 + step * (i + 1), y0 + depth);
  }
  for (const y of PERFS) {
    ctx.lineTo(x1, y - NOTCH_R);
    ctx.arc(x1, y, NOTCH_R, -Math.PI / 2, Math.PI / 2, true);
  }
  ctx.lineTo(x1, y1 - depth);
  for (let i = teeth; i > 0; i -= 1) {
    ctx.lineTo(x0 + step * (i - 0.5), y1);
    ctx.lineTo(x0 + step * (i - 1), y1 - depth);
  }
  for (const y of [...PERFS].reverse()) {
    ctx.lineTo(x0, y + NOTCH_R);
    ctx.arc(x0, y, NOTCH_R, Math.PI / 2, -Math.PI / 2, true);
  }
  ctx.closePath();
}

function drawBackdrop(ctx, theme) {
  ctx.fillStyle = BACKDROP;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow = ctx.createRadialGradient(WIDTH / 2, 420, 0, WIDTH / 2, 420, 760);
  glow.addColorStop(0, rgba(theme.deep, 0.28));
  glow.addColorStop(1, rgba(theme.deep, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glowLow = ctx.createRadialGradient(WIDTH / 2, 1250, 0, WIDTH / 2, 1250, 520);
  glowLow.addColorStop(0, rgba(theme.deep, 0.14));
  glowLow.addColorStop(1, rgba(theme.deep, 0));
  ctx.fillStyle = glowLow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawPaper(ctx, seed) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 22;
  slipPath(ctx);
  const paper = ctx.createLinearGradient(0, SLIP.y0, 0, SLIP.y1);
  paper.addColorStop(0, PAPER_TOP);
  paper.addColorStop(1, PAPER_BOTTOM);
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.restore();

  // Textura de papel: pequenas manchas e fibras.
  ctx.save();
  slipPath(ctx);
  ctx.clip();
  const random = seeded(seed);
  for (let i = 0; i < 2600; i += 1) {
    const x = SLIP.x0 + random() * (SLIP.x1 - SLIP.x0);
    const y = SLIP.y0 + random() * (SLIP.y1 - SLIP.y0);
    ctx.fillStyle = `rgba(80,60,30,${0.02 + random() * 0.05})`;
    ctx.fillRect(x, y, 1 + random() * 2.2, 1 + random() * 2.2);
  }
  for (let i = 0; i < 90; i += 1) {
    const x = SLIP.x0 + random() * (SLIP.x1 - SLIP.x0);
    const y = SLIP.y0 + random() * (SLIP.y1 - SLIP.y0);
    ctx.strokeStyle = `rgba(80,60,30,${0.025 + random() * 0.03})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8 + random() * 26, y + (random() - 0.5) * 5);
    ctx.stroke();
  }
  const shade = ctx.createLinearGradient(SLIP.x0, 0, SLIP.x1, 0);
  shade.addColorStop(0, 'rgba(60,40,10,0.07)');
  shade.addColorStop(0.08, 'rgba(60,40,10,0)');
  shade.addColorStop(0.92, 'rgba(60,40,10,0)');
  shade.addColorStop(1, 'rgba(60,40,10,0.07)');
  ctx.fillStyle = shade;
  ctx.fillRect(SLIP.x0, SLIP.y0, SLIP.x1 - SLIP.x0, SLIP.y1 - SLIP.y0);
  ctx.restore();
}

/* ---------- Cabeçalho ---------- */

function drawMark(ctx, cx, cy, r, theme) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();

  // Enso: círculo zen aberto + ponto central.
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.6, Math.PI * 0.1, Math.PI * 1.72);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = r * 0.17;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.lineCap = 'butt';

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();
}

function drawBrandMark(ctx, mark, x, cy, size) {
  roundedRect(ctx, x, cy - size / 2, size, size, 22);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#000';
  ctx.fillRect(x, cy - size / 2, size, size);
  ctx.drawImage(mark, x, cy - size / 2, size, size);
  ctx.restore();
  roundedRect(ctx, x, cy - size / 2, size, size, 22);
  ctx.strokeStyle = 'rgba(214,154,31,0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawBrand(ctx, data, theme, logo, ticketNumber, mark) {
  const cy = 135;
  ctx.textBaseline = 'alphabetic';

  if (logo) {
    const scale = Math.min(460 / logo.width, 96 / logo.height);
    const width = logo.width * scale;
    const height = logo.height * scale;
    ctx.drawImage(logo, LEFT, cy - height / 2, width, height);
  } else if (data.brand) {
    if (mark) drawBrandMark(ctx, mark, LEFT, cy, 100);
    else drawMark(ctx, LEFT + 46, cy, 46, theme);

    const words = data.brand.split(/\s+/);
    const tail = words.length > 1 ? words.pop() : '';
    const head = words.join(' ');
    const textX = LEFT + (mark ? 124 : 112);
    const room = mark ? 420 : 440;

    const gap = tail && head ? 14 : 0;
    const full = `${head}${tail}`;
    const size = fitFont(ctx, full, 'italic 800', 72, room - gap - (tail ? 28 : 0), 30);
    ctx.font = `italic 800 ${size}px ${SANS}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    let cursor = textX;
    if (head) {
      ctx.fillText(head, cursor, cy + 16);
      cursor += ctx.measureText(head).width + gap;
    }
    if (tail) {
      const tailWidth = ctx.measureText(tail).width;
      roundedRect(ctx, cursor, cy - size * 0.58, tailWidth + 28, size * 0.98, 10);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.fillStyle = theme.accent;
      ctx.fillText(tail, cursor + 14, cy + 16);
    }

    ctx.font = `700 19px ${MONO}`;
    ctx.fillStyle = INK_MUTED;
    drawSpaced(ctx, SUBTITLE, textX + 2, cy + 52, 3);
  }

  ctx.font = `400 18px ${MONO}`;
  ctx.fillStyle = INK_MUTED;
  drawSpaced(ctx, 'BILHETE Nº', RIGHT, cy - 18, 3, 'right');
  ctx.font = `700 32px ${MONO}`;
  ctx.fillStyle = INK;
  drawSpaced(ctx, ticketNumber, RIGHT, cy + 18, 2, 'right');
  ctx.font = `700 18px ${MONO}`;
  ctx.fillStyle = INK_MUTED;
  drawSpaced(ctx, data.kindLabel || 'SIMPLES', RIGHT, cy + 52, 4, 'right');
}

function drawTaglineDivider(ctx) {
  ctx.font = `italic 700 17px ${MONO}`;
  const width = spacedWidth(ctx, TAGLINE, 4);
  const cx = (LEFT + RIGHT) / 2;
  dashedLine(ctx, LEFT, 232, cx - width / 2 - 20, 232);
  dashedLine(ctx, cx + width / 2 + 20, 232, RIGHT, 232);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK_MUTED;
  drawSpaced(ctx, TAGLINE, cx, 238, 4, 'center');
}

function statusFor(data, theme) {
  if (data.type === 'live') return { label: `AO VIVO ${data.minute}'`, fill: LIVE_RED, text: '#ffffff', dot: '#ffffff' };
  if (data.type === 'pre') {
    return { label: data.date ? `PRÉ-JOGO · ${data.date}` : 'PRÉ-JOGO', fill: theme.accent, text: INK, dot: INK };
  }
  return { label: 'ENCERRADO', fill: INK, text: PAPER_TOP, dot: theme.accent };
}

function drawStatus(ctx, data, theme) {
  const status = statusFor(data, theme);
  ctx.font = `700 24px ${MONO}`;
  const labelWidth = spacedWidth(ctx, status.label, 2);
  const pillWidth = 46 + labelWidth + 28;
  const top = 262;

  roundedRect(ctx, LEFT, top, pillWidth, 52, 26);
  ctx.fillStyle = status.fill;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(LEFT + 28, top + 26, 7, 0, Math.PI * 2);
  ctx.fillStyle = status.dot;
  ctx.fill();

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = status.text;
  drawSpaced(ctx, status.label, LEFT + 46, top + 34, 2);

  ctx.font = `700 21px ${MONO}`;
  ctx.fillStyle = INK_MUTED;
  const room = WIDTH_INNER - pillWidth - 28;
  drawSpaced(ctx, truncateSpaced(ctx, upper(data.competition), 2, room), RIGHT, top + 33, 2, 'right');
}

/* ---------- Jogo ---------- */

function drawTeamRow(ctx, label, name, cy, boxRoom) {
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 17px ${MONO}`;
  ctx.fillStyle = INK_MUTED;
  drawSpaced(ctx, label, LEFT, cy - 34, 4);

  ctx.fillStyle = INK;
  fitFont(ctx, name, 800, 54, boxRoom, 24);
  ctx.textAlign = 'left';
  ctx.fillText(name, LEFT, cy + 22);
}

function drawMatch(ctx, data, theme) {
  const rows = [400, 530];
  const boxSize = 100;
  const scoreboard = data.type !== 'pre';
  const boxRoom = (scoreboard ? RIGHT - boxSize - 30 : RIGHT - 230) - LEFT;

  drawTeamRow(ctx, 'CASA', data.home, rows[0], boxRoom);
  drawTeamRow(ctx, 'FORA', data.away, rows[1], boxRoom);

  // Linha entre equipas com "VS".
  const mid = (rows[0] + rows[1]) / 2;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(LEFT, mid);
  ctx.lineTo(scoreboard ? RIGHT - boxSize - 30 : RIGHT - 230, mid);
  ctx.strokeStyle = 'rgba(22,19,14,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `700 16px ${MONO}`;
  const vsWidth = spacedWidth(ctx, 'VS', 3) + 22;
  const vsX = (LEFT + (scoreboard ? RIGHT - boxSize - 30 : RIGHT - 230)) / 2 + 150;
  ctx.fillStyle = PAPER_TOP;
  ctx.fillRect(vsX - vsWidth / 2, mid - 12, vsWidth, 24);
  ctx.fillStyle = INK_MUTED;
  drawSpaced(ctx, 'VS', vsX, mid + 6, 3, 'center');

  if (scoreboard) {
    [data.homeGoals, data.awayGoals].forEach((goals, index) => {
      const x = RIGHT - boxSize;
      const y = rows[index] - boxSize / 2;
      roundedRect(ctx, x, y, boxSize, boxSize, 16);
      ctx.fillStyle = INK;
      ctx.fill();

      // Divisão de cartão de resultados, como os painéis antigos.
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, y + boxSize / 2 - 1, boxSize, 2);

      ctx.font = `700 66px ${MONO}`;
      ctx.fillStyle = theme.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(goals), x + boxSize / 2, y + boxSize / 2 + 3);
    });
  } else {
    const x = RIGHT - 200;
    const y = rows[0] - boxSize / 2;
    const height = rows[1] - rows[0] + boxSize;
    roundedRect(ctx, x, y, 200, height, 18);
    ctx.fillStyle = INK;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 20px ${MONO}`;
    ctx.fillStyle = 'rgba(246,240,228,0.55)';
    drawSpaced(ctx, 'INÍCIO', x + 100, y + 56, 5, 'center');
    ctx.font = `700 ${data.time ? 58 : 54}px ${MONO}`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.fillText(data.time || 'vs', x + 100, y + height / 2 + 22, 176);
    if (data.date) {
      ctx.font = `700 26px ${MONO}`;
      ctx.fillStyle = PAPER_TOP;
      drawSpaced(ctx, data.date, x + 100, y + height - 36, 3, 'center');
    }
  }
}

/* ---------- Seleção ---------- */

function layoutSelection(ctx, text, maxWidth) {
  for (let size = 88; size >= 60; size -= 4) {
    ctx.font = `800 ${size}px ${SANS}`;
    if (ctx.measureText(text).width <= maxWidth) return { size, lines: [text] };
  }
  for (let size = 72; size >= 36; size -= 4) {
    ctx.font = `800 ${size}px ${SANS}`;
    const lines = wrapText(ctx, text, maxWidth);
    if (lines.length <= 2 && lines.every((line) => ctx.measureText(line).width <= maxWidth)) return { size, lines };
  }
  ctx.font = `800 36px ${SANS}`;
  const lines = wrapText(ctx, text, maxWidth).slice(0, 2);
  return { size: 36, lines: lines.map((line) => truncateSpaced(ctx, line, 0, maxWidth)) };
}

function drawSelection(ctx, data, theme) {
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 21px ${MONO}`;
  ctx.fillStyle = INK_MUTED;
  drawSpaced(ctx, truncateSpaced(ctx, upper(data.market), 3, WIDTH_INNER - 30), LEFT + 30, 702, 3);

  const text = data.selection || data.market;
  const { size, lines } = layoutSelection(ctx, text, WIDTH_INNER - 30);
  const top = 726;
  const lineHeight = size * 1.06;

  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  lines.forEach((line, index) => {
    ctx.fillText(line, LEFT + 30, top + size * 0.88 + lineHeight * index);
  });

  // Marcador lateral, como um sublinhado de caneta.
  const barHeight = lineHeight * (lines.length - 1) + size * 0.92 + 34;
  roundedRect(ctx, LEFT, 682, 10, barHeight, 5);
  ctx.fillStyle = theme.deep;
  ctx.fill();

  return top + size * 0.88 + lineHeight * (lines.length - 1);
}

/* ---------- Odd ---------- */

function drawOddPanel(ctx, data, theme, top = 915) {
  const height = 200;

  roundedRect(ctx, LEFT, top, WIDTH_INNER, height, 22);
  ctx.fillStyle = INK;
  ctx.fill();

  const glow = ctx.createRadialGradient(LEFT + 220, top + 100, 0, LEFT + 220, top + 100, 300);
  glow.addColorStop(0, rgba(theme.deep, 0.3));
  glow.addColorStop(1, rgba(theme.deep, 0));
  ctx.save();
  roundedRect(ctx, LEFT, top, WIDTH_INNER, height, 22);
  ctx.clip();
  ctx.fillStyle = glow;
  ctx.fillRect(LEFT, top, WIDTH_INNER, height);
  ctx.restore();

  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 22px ${MONO}`;
  ctx.fillStyle = 'rgba(246,240,228,0.55)';
  drawSpaced(ctx, data.multi ? 'ODD TOTAL' : 'ODD', LEFT + 40, top + 48, 7);

  fitFont(ctx, data.oddText, 800, 118, 380, 56);
  const gradient = ctx.createLinearGradient(0, top + 70, 0, top + 154);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(1, theme.accent);
  ctx.fillStyle = gradient;
  ctx.textAlign = 'left';
  ctx.fillText(data.oddText, LEFT + 36, top + 156);

  const dividerX = LEFT + 450;
  dashedLine(ctx, dividerX, top + 26, dividerX, top + height - 26, 'rgba(246,240,228,0.22)', 2.5, [8, 8]);

  const infoX = dividerX + 40;
  ctx.font = `700 19px ${MONO}`;
  ctx.fillStyle = 'rgba(246,240,228,0.55)';
  drawSpaced(ctx, 'STAKE', infoX, top + 54, 5);
  ctx.font = `700 34px ${SANS}`;
  ctx.fillStyle = PAPER_TOP;
  ctx.textAlign = 'left';
  ctx.fillText(data.unitsText, infoX, top + 98, RIGHT - infoX - 28);

  const isResult = Boolean(data.overall && data.profitText);
  ctx.font = `700 19px ${MONO}`;
  ctx.fillStyle = 'rgba(246,240,228,0.55)';
  drawSpaced(ctx, isResult ? 'LUCRO' : 'RETORNO POT.', infoX, top + 140, 5);
  ctx.font = `800 40px ${MONO}`;
  ctx.fillStyle = isResult ? (data.profit > 0 ? '#4ade80' : data.profit < 0 ? '#f87171' : '#d6d3d1') : theme.accent;
  ctx.textAlign = 'left';
  ctx.fillText(isResult ? data.profitText : data.returnText || '—', infoX, top + 182, RIGHT - infoX - 28);
}

/* ---------- Rodapé ---------- */

function drawBarcode(ctx, x, y, width, height, seed) {
  const random = seeded(seed);
  ctx.fillStyle = INK;
  let cursor = x;
  // Guardas
  for (const w of [3, 3]) {
    ctx.fillRect(cursor, y, w, height);
    cursor += w + 3;
  }
  while (cursor < x + width - 14) {
    const bar = 2 + Math.floor(random() * 5);
    const space = 2 + Math.floor(random() * 4);
    if (cursor + bar > x + width - 10) break;
    ctx.fillRect(cursor, y, bar, height);
    cursor += bar + space;
  }
  const end = x + width;
  ctx.fillRect(end - 9, y, 3, height);
  ctx.fillRect(end - 3, y, 3, height);
}

function drawFooter(ctx, data, ticketNumber, seed) {
  const base = PERFS[1];
  drawBarcode(ctx, LEFT, base + 35, 370, 78, seed);

  ctx.textBaseline = 'alphabetic';
  ctx.font = `400 18px ${MONO}`;
  ctx.fillStyle = INK_MUTED;
  const caption = data.site ? truncateSpaced(ctx, data.site, 2, 370) : ticketNumber;
  drawSpaced(ctx, caption, LEFT, base + 148, data.site ? 2 : 8);

  // Selo +18
  const ringX = RIGHT - 32;
  const ringY = base + 74;
  ctx.beginPath();
  ctx.arc(ringX, ringY, 32, 0, Math.PI * 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.font = `800 26px ${SANS}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+18', ringX, ringY + 1);

  if (data.partner) {
    const name = upper(data.partner);
    ctx.font = `800 26px ${SANS}`;
    const chipWidth = Math.min(280, ctx.measureText(name).width + 40);
    const chipRight = ringX - 32 - 28;
    const chipX = chipRight - chipWidth;

    roundedRect(ctx, chipX, base + 62, chipWidth, 52, 10);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, chipX + chipWidth / 2, base + 89, chipWidth - 24);

    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 17px ${MONO}`;
    ctx.fillStyle = INK_MUTED;
    drawSpaced(ctx, 'APOSTA NA', chipRight, base + 46, 4, 'right');
  }

  ctx.textBaseline = 'alphabetic';
  ctx.font = `400 16px ${MONO}`;
  ctx.fillStyle = INK_MUTED;
  drawSpaced(ctx, '+18 · JOGA COM RESPONSABILIDADE', WIDTH / 2, base + 182, 3, 'center');
}

/* ---------- Várias seleções ---------- */

const LEG_START = 346;
const LEG_PITCH = 226;

function legStatus(leg, theme) {
  if (leg.type === 'live') return { label: `AO VIVO ${leg.minute}'`, color: LIVE_RED };
  if (leg.type === 'pre') {
    const when = [leg.date, leg.time].filter(Boolean).join(' ');
    return { label: when ? `PRÉ-JOGO · ${when}` : 'PRÉ-JOGO', color: theme.deep };
  }
  const [label, color] = RESULT_STAMPS[leg.result] ?? RESULT_STAMPS.void;
  return { label, color };
}

function drawMultiStatus(ctx, data, theme) {
  const top = 262;
  const label = `${data.kindLabel} · ${data.legs.length} SELEÇÕES`;
  ctx.font = `700 24px ${MONO}`;
  const pillWidth = 46 + spacedWidth(ctx, label, 2) + 28;

  roundedRect(ctx, LEFT, top, pillWidth, 52, 26);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(LEFT + 28, top + 26, 7, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PAPER_TOP;
  drawSpaced(ctx, label, LEFT + 46, top + 34, 2);

  const state = data.status === 'live' ? ['AO VIVO', LIVE_RED] : data.status === 'pre' ? ['PRÉ-JOGO', INK_MUTED] : ['ENCERRADO', INK];
  ctx.font = `700 22px ${MONO}`;
  ctx.fillStyle = state[1];
  drawSpaced(ctx, state[0], RIGHT, top + 33, 3, 'right');
  if (data.status === 'live') {
    const width = spacedWidth(ctx, state[0], 3);
    ctx.beginPath();
    ctx.arc(RIGHT - width - 20, top + 26, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLeg(ctx, leg, index, total, theme) {
  const y = LEG_START + index * LEG_PITCH;
  const status = legStatus(leg, theme);
  ctx.textBaseline = 'alphabetic';

  // Número da seleção + estado
  ctx.beginPath();
  ctx.arc(LEFT + 16, y + 14, 16, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.font = `700 17px ${MONO}`;
  ctx.fillStyle = PAPER_TOP;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(index + 1), LEFT + 16, y + 15);

  ctx.textBaseline = 'alphabetic';
  ctx.beginPath();
  ctx.arc(LEFT + 50, y + 14, 6, 0, Math.PI * 2);
  ctx.fillStyle = status.color;
  ctx.fill();
  ctx.font = `700 18px ${MONO}`;
  ctx.fillStyle = status.color;
  const labelWidth = drawSpaced(ctx, status.label, LEFT + 66, y + 20, 2);

  ctx.font = `700 17px ${MONO}`;
  ctx.fillStyle = INK_MUTED;
  const room = WIDTH_INNER - (66 + labelWidth) - 24;
  drawSpaced(ctx, truncateSpaced(ctx, upper(leg.competition), 2, room), RIGHT, y + 20, 2, 'right');

  // Jogo: casa | marcador | fora
  const centerX = LEFT + WIDTH_INNER / 2;
  const boxW = 150;
  const boxTop = y + 40;
  roundedRect(ctx, centerX - boxW / 2, boxTop, boxW, 58, 14);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.accent;
  if (leg.type === 'pre') {
    ctx.font = `700 ${leg.time ? 32 : 28}px ${MONO}`;
    ctx.fillText(leg.time || 'vs', centerX, boxTop + 31, boxW - 20);
  } else {
    ctx.font = `700 34px ${MONO}`;
    ctx.fillText(`${leg.homeGoals}-${leg.awayGoals}`, centerX, boxTop + 31, boxW - 20);
  }

  const nameRoom = (WIDTH_INNER - boxW) / 2 - 24;
  ctx.fillStyle = INK;
  fitFont(ctx, leg.home, 800, 36, nameRoom, 20);
  ctx.textAlign = 'right';
  ctx.fillText(leg.home, centerX - boxW / 2 - 24, boxTop + 31);
  fitFont(ctx, leg.away, 800, 36, nameRoom, 20);
  ctx.textAlign = 'left';
  ctx.fillText(leg.away, centerX + boxW / 2 + 24, boxTop + 31);

  // Seleção + odd
  ctx.textBaseline = 'alphabetic';
  const oddW = 168;
  roundedRect(ctx, LEFT, y + 116, 8, 66, 4);
  ctx.fillStyle = theme.deep;
  ctx.fill();

  ctx.font = `700 17px ${MONO}`;
  ctx.fillStyle = INK_MUTED;
  const textRoom = WIDTH_INNER - 28 - oddW - 24;
  drawSpaced(ctx, truncateSpaced(ctx, upper(leg.market), 3, textRoom), LEFT + 28, y + 132, 3);

  ctx.fillStyle = INK;
  const text = leg.selection || leg.market;
  fitFont(ctx, text, 800, 40, textRoom, 22);
  ctx.textAlign = 'left';
  ctx.fillText(text, LEFT + 28, y + 174, textRoom);

  roundedRect(ctx, RIGHT - oddW, y + 120, oddW, 62, 14);
  ctx.fillStyle = INK;
  ctx.fill();
  fitFont(ctx, leg.oddText, 800, 38, oddW - 28, 20);
  ctx.fillStyle = theme.accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(leg.oddText, RIGHT - oddW / 2, y + 152);
  ctx.textBaseline = 'alphabetic';

  if (index < total - 1) dashedLine(ctx, LEFT, y + 198, RIGHT, y + 198, 'rgba(22,19,14,0.16)', 2, [4, 8]);
}

/* ---------- Carimbo de resultado ---------- */

function drawStamp(ctx, overall, x, y) {
  if (!overall) return;
  const [label, color] = RESULT_STAMPS[overall] ?? RESULT_STAMPS.void;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.9;

  ctx.font = `800 54px ${SANS}`;
  const width = ctx.measureText(label).width + 58;
  const height = 92;

  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  roundedRect(ctx, -width / 2, -height / 2, width, height, 14);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  roundedRect(ctx, -width / 2 + 11, -height / 2 + 11, width - 22, height - 22, 8);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 4);
  ctx.restore();
}

/** Mistura os dados globais com a única seleção, para o desenho de bilhete simples. */
function singleView(data) {
  return { ...data.legs[0], ...data, type: data.legs[0].type, result: data.legs[0].result };
}

function applyLayout(data) {
  if (!data.multi) {
    PERFS = [640, 1150];
    SLIP = { ...SLIP, y1: 1355 };
    HEIGHT = 1400;
    return { panelTop: 915 };
  }
  const bottom = LEG_START + data.legs.length * LEG_PITCH - 14;
  const perf1 = bottom + 30;
  const panelTop = perf1 + 50;
  const perf2 = panelTop + 235;
  PERFS = [perf1, perf2];
  SLIP = { ...SLIP, y1: perf2 + 205 };
  HEIGHT = perf2 + 250;
  return { panelTop };
}

/** Desenha o bilhete no canvas (resolução 2×; 2160 × 2800 numa simples). */
export function drawTicket(canvas, data, logo = null, mark = null) {
  const theme = THEMES[data.theme] ?? THEMES.gold;
  const { panelTop } = applyLayout(data);
  canvas.width = WIDTH * SCALE;
  canvas.height = HEIGHT * SCALE;

  const ctx = canvas.getContext('2d');
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

  const signature = data.legs.map((leg) => `${leg.home}|${leg.away}|${leg.selection}`).join('~');
  const seed = hashString(`${signature}|${data.oddText}|${data.status}`);
  const ticketNumber = String(seed % 10000000).padStart(7, '0');

  drawBackdrop(ctx, theme);
  drawPaper(ctx, seed);
  drawBrand(ctx, data, theme, logo, ticketNumber, mark);
  drawTaglineDivider(ctx);

  let stampY;
  if (data.multi) {
    drawMultiStatus(ctx, data, theme);
    data.legs.forEach((leg, index) => drawLeg(ctx, leg, index, data.legs.length, theme));
    stampY = panelTop - 36;
  } else {
    const view = singleView(data);
    drawStatus(ctx, view, theme);
    drawMatch(ctx, view, theme);
    const selectionBottom = drawSelection(ctx, view, theme);
    stampY = Math.min(selectionBottom + 64, 884);
  }

  for (const y of PERFS) dashedLine(ctx, SLIP.x0 + NOTCH_R + 14, y, SLIP.x1 - NOTCH_R - 14, y, 'rgba(22,19,14,0.4)', 3, [5, 9]);
  drawOddPanel(ctx, data, theme, panelTop);
  drawFooter(ctx, data, ticketNumber, seed);
  drawStamp(ctx, data.overall, 790, stampY);
}

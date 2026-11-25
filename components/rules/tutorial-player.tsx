"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Repeat, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

// =============================================================================
// CONSTANTS & DESIGN TOKENS (CIPHER//60 Dark Obsidian System)
// =============================================================================

const W = 1080;
const H = 1920;
const DURATION = 18.0;

const COLORS = {
  bg: "#09090B",
  obsidian: "#09090B",
  surface: "#111114",
  elevated: "#18181B",
  bubbleLeft: "#18181B",
  bubbleRight: "#181D26",
  border: "#27272A",
  borderHover: "#3F3F46",
  ink: "#FAFAFA",
  inkSoft: "#E4E4E7",
  secondary: "#A1A1AA",
  muted: "#71717A",
  dim: "#52525B",
  blue: "#3B82F6",
  blueBg: "rgba(59, 130, 246, 0.12)",
  emerald: "#10B981",
  emeraldBg: "rgba(16, 185, 129, 0.12)",
  emeraldCard: "#0A1C16",
  amber: "#F59E0B",
  amberBg: "rgba(245, 158, 11, 0.12)",
} as const;

interface SceneDef {
  id: number;
  start: number;
  end: number;
  label: string;
}

const SCENES: readonly SceneDef[] = [
  { id: 0, start: 0.0, end: 3.0, label: "01 Goal" },
  { id: 1, start: 3.0, end: 7.0, label: "02 Find 6" },
  { id: 2, start: 7.0, end: 13.0, label: "03 Count" },
  { id: 3, start: 13.0, end: 18.0, label: "04 Submit" },
];

interface ArchiveMessage {
  num: string;
  sender: string;
  side: "left" | "right";
  time: string;
  text: string;
  target: boolean;
  keyword?: "ORBIT" | "SIGNAL";
  matchIndex?: number;
  revealAt?: number;
  words?: number;
}

const ARCHIVE_MESSAGES: readonly ArchiveMessage[] = [
  { num: "04", sender: "MAYA", side: "left", time: "09:24", text: "Are we still meeting at noon?", target: false },
  { num: "06", sender: "MAYA", side: "left", time: "09:26", text: "ORBIT is clear", target: true, keyword: "ORBIT", matchIndex: 1, revealAt: 3.4, words: 3 },
  { num: "11", sender: "ELI", side: "right", time: "09:29", text: "Just checked the east entrance.", target: false },
  { num: "14", sender: "ELI", side: "right", time: "09:31", text: "SIGNAL received", target: true, keyword: "SIGNAL", matchIndex: 2, revealAt: 3.95, words: 2 },
  { num: "19", sender: "MAYA", side: "left", time: "09:35", text: "Send the updated floor plan.", target: false },
  { num: "23", sender: "MAYA", side: "left", time: "09:38", text: "Check the ORBIT again", target: true, keyword: "ORBIT", matchIndex: 3, revealAt: 4.5, words: 4 },
  { num: "31", sender: "ELI", side: "right", time: "09:42", text: "Everything looks quiet here.", target: false },
  { num: "37", sender: "ELI", side: "right", time: "09:47", text: "SIGNAL is fading now", target: true, keyword: "SIGNAL", matchIndex: 4, revealAt: 5.05, words: 4 },
  { num: "49", sender: "MAYA", side: "left", time: "09:53", text: "ORBIT confirmed", target: true, keyword: "ORBIT", matchIndex: 5, revealAt: 5.6, words: 2 },
  { num: "58", sender: "ELI", side: "right", time: "09:59", text: "Wait for the SIGNAL", target: true, keyword: "SIGNAL", matchIndex: 6, revealAt: 6.15, words: 4 },
];

const TARGET_MESSAGES = ARCHIVE_MESSAGES.filter(
  (m): m is Required<ArchiveMessage> => m.target
);
const FINAL_DIGITS = ["3", "2", "4", "4", "2", "4"] as const;

// =============================================================================
// MATH & EASING UTILITIES
// =============================================================================

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const norm = (t: number, start: number, end: number) => clamp((t - start) / (end - start), 0, 1);
const easeOutCubic = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOutCubic = (x: number) => {
  const c = clamp(x);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};
const easeOutBack = (x: number) => {
  const c = clamp(x);
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
};

// =============================================================================
// CANVAS DRAWING PRIMITIVES
// =============================================================================

function createDotPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const pCanvas = document.createElement("canvas");
  pCanvas.width = 36;
  pCanvas.height = 36;
  const pCtx = pCanvas.getContext("2d");
  if (!pCtx) return null;
  pCtx.fillStyle = "rgba(113, 113, 122, 0.13)";
  pCtx.beginPath();
  pCtx.arc(1.5, 1.5, 1.25, 0, Math.PI * 2);
  pCtx.fill();
  return ctx.createPattern(pCanvas, "repeat");
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillStrokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | null,
  stroke: string | null,
  lineWidth = 2
) {
  drawRoundRect(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawHighlightedSentence(
  ctx: CanvasRenderingContext2D,
  text: string,
  keyword: string | undefined,
  x: number,
  y: number,
  font: string,
  baseColor: string,
  kwColor: string,
  highlightStrength: number
) {
  ctx.font = font;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const words = text.split(" ");
  let cursorX = x;

  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    const isKw = Boolean(keyword && word.toUpperCase() === keyword.toUpperCase());
    const wWidth = ctx.measureText(word).width;

    if (isKw && highlightStrength > 0.05) {
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * highlightStrength;
      fillStrokeRoundRect(
        ctx,
        cursorX - 8,
        y - 25,
        wWidth + 16,
        50,
        10,
        kwColor === COLORS.blue ? COLORS.blueBg : COLORS.emeraldBg,
        null
      );
      ctx.restore();
      ctx.fillStyle = kwColor;
    } else {
      ctx.fillStyle = baseColor;
    }

    ctx.fillText(word, cursorX, y);
    cursorX += wWidth + ctx.measureText(" ").width;
  }
}

// =============================================================================
// PERSISTENT CHROME & 4 STORYBOARD SCENES
// =============================================================================

function drawBackground(ctx: CanvasRenderingContext2D, dotPattern: CanvasPattern | null) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);

  const grad = ctx.createRadialGradient(W * 0.5, 0, 40, W * 0.5, 180, 960);
  grad.addColorStop(0, "rgba(39, 39, 42, 0.30)");
  grad.addColorStop(1, "rgba(9, 9, 11, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (dotPattern) {
    ctx.fillStyle = dotPattern;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawTopProgressBar(ctx: CanvasRenderingContext2D, t: number) {
  const marginX = 64;
  const totalW = W - marginX * 2;
  const gap = 14;
  const segW = (totalW - gap * 3) / 4;
  const y = 40;
  const h = 7;

  SCENES.forEach((sc, idx) => {
    const sx = marginX + idx * (segW + gap);
    fillStrokeRoundRect(ctx, sx, y, segW, h, 4, "#1B1B20", null);

    let pct = 0;
    if (t >= sc.end) pct = 1;
    else if (t > sc.start) pct = (t - sc.start) / (sc.end - sc.start);

    if (pct > 0) {
      const fillColor = t >= 15.25 && idx === 3 ? COLORS.emerald : COLORS.ink;
      fillStrokeRoundRect(ctx, sx, y, Math.max(8, segW * pct), h, 4, fillColor, null);
    }
  });
}

function drawPersistentHeader(ctx: CanvasRenderingContext2D, t: number) {
  const fadeIn = easeOutCubic(norm(t, 0.18, 0.6));
  const fadeOut = 1 - easeInOutCubic(norm(t, 16.72, 17.02));
  const alpha = fadeIn * fadeOut;
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const yCenter = 114;

  fillStrokeRoundRect(ctx, 64, yCenter - 26, 52, 52, 13, COLORS.surface, COLORS.border, 2);
  ctx.fillStyle = COLORS.ink;
  drawRoundRect(ctx, 76, yCenter - 14, 11, 11, 2.5);
  ctx.fill();
  ctx.fillStyle = COLORS.emerald;
  drawRoundRect(ctx, 93, yCenter - 14, 11, 11, 2.5);
  ctx.fill();
  ctx.fillStyle = COLORS.dim;
  drawRoundRect(ctx, 76, yCenter + 3, 11, 11, 2.5);
  ctx.fill();
  ctx.fillStyle = COLORS.ink;
  drawRoundRect(ctx, 93, yCenter + 3, 11, 11, 2.5);
  ctx.fill();

  ctx.font = '700 32px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.ink;
  ctx.fillText("CIPHER", 134, yCenter + 1);
  const w1 = ctx.measureText("CIPHER").width;
  ctx.fillStyle = COLORS.emerald;
  ctx.fillText("//", 134 + w1 + 6, yCenter + 1);
  const w2 = ctx.measureText("//").width;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText("60", 134 + w1 + w2 + 12, yCenter + 1);

  const solved = t >= 15.25;
  const effectiveT = Math.min(t, 15.25);
  const totalSec = 29 * 60 + 54 - Math.floor(effectiveT);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const ss = String(totalSec % 60).padStart(2, "0");
  const clockStr = `${mm}:${ss}`;

  const pillW = 216;
  const pillH = 60;
  const pillX = W - 64 - pillW;
  const pillY = yCenter - pillH / 2;

  fillStrokeRoundRect(
    ctx,
    pillX,
    pillY,
    pillW,
    pillH,
    16,
    solved ? COLORS.emeraldCard : COLORS.surface,
    solved ? "rgba(16, 185, 129, 0.55)" : COLORS.border,
    2
  );

  const pulse = solved ? 1 : 0.5 + 0.5 * Math.sin(t * 4.5);
  ctx.fillStyle = COLORS.emerald;
  ctx.globalAlpha = alpha * pulse;
  ctx.beginPath();
  ctx.arc(pillX + 34, yCenter, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;

  ctx.font = '700 32px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillStyle = solved ? COLORS.emerald : COLORS.ink;
  ctx.fillText(clockStr, pillX + pillW - 26, yCenter + 2);

  ctx.strokeStyle = "#1C1C21";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 174);
  ctx.lineTo(W - 64, 174);
  ctx.stroke();

  ctx.restore();
}

function drawBottomCaption(ctx: CanvasRenderingContext2D, t: number) {
  if (t >= 17.0) return;

  let text = "";
  let accentWord = "";
  let accentColor: string = COLORS.emerald;
  let localFade = 1;

  if (t < 3.0) {
    text = "2 Keywords. 6 Messages. 1 Code.";
    localFade = easeOutCubic(norm(t, 0.12, 0.45)) * (1 - norm(t, 2.75, 3.0));
  } else if (t < 7.0) {
    text = "Find 3 matches each — keep chat order";
    localFade = easeOutCubic(norm(t, 3.0, 3.32)) * (1 - norm(t, 6.75, 7.0));
  } else if (t < 13.0) {
    text = "Count words (not message #) → 324424";
    accentWord = "324424";
    accentColor = COLORS.emerald;
    localFade = easeOutCubic(norm(t, 7.0, 7.32)) * (1 - norm(t, 12.75, 13.0));
  } else {
    text = "Wrong code? Retry anytime — clock keeps running.";
    accentWord = "Retry anytime";
    accentColor = COLORS.amber;
    localFade = easeOutCubic(norm(t, 13.0, 13.35)) * (1 - norm(t, 16.68, 17.0));
  }

  if (localFade <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = localFade;

  const boxX = 64;
  const boxW = W - 128;
  const boxH = 122;
  const boxY = 1726 + (1 - easeOutCubic(localFade)) * 16;

  fillStrokeRoundRect(ctx, boxX, boxY, boxW, boxH, 24, COLORS.surface, COLORS.border, 2);

  const fontSize = text.length > 42 ? 32 : 37;
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = "middle";

  if (accentWord && text.includes(accentWord)) {
    const [before = "", after = ""] = text.split(accentWord);
    const wBefore = ctx.measureText(before).width;
    const wAccent = ctx.measureText(accentWord).width;
    const wAfter = ctx.measureText(after).width;
    const startX = W / 2 - (wBefore + wAccent + wAfter) / 2;

    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(before, startX, boxY + boxH / 2 + 1);
    ctx.fillStyle = accentColor;
    ctx.fillText(accentWord, startX + wBefore, boxY + boxH / 2 + 1);
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(after, startX + wBefore + wAccent, boxY + boxH / 2 + 1);
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(text, W / 2, boxY + boxH / 2 + 1);
  }

  ctx.restore();
}

function drawScene1(ctx: CanvasRenderingContext2D, t: number) {
  if (t > 3.05) return;
  const exitAlpha = 1 - easeInOutCubic(norm(t, 2.7, 3.0));
  if (exitAlpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = exitAlpha;

  const heroP = easeOutCubic(norm(t, 0.0, 0.65));
  const heroYOffset = (1 - heroP) * 32;

  ctx.save();
  ctx.globalAlpha = exitAlpha * heroP;

  const pillW = 340;
  fillStrokeRoundRect(ctx, W / 2 - pillW / 2, 315 + heroYOffset, pillW, 50, 25, COLORS.surface, COLORS.border, 2);
  ctx.fillStyle = COLORS.emerald;
  ctx.beginPath();
  ctx.arc(W / 2 - pillW / 2 + 30, 340 + heroYOffset, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillStyle = COLORS.secondary;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("HOW TO PLAY • 18s", W / 2 + 12, 341 + heroYOffset);

  ctx.font = "800 102px system-ui, -apple-system, sans-serif";
  const p1 = "CIPHER";
  const p2 = "//";
  const p3 = "60";
  const w1 = ctx.measureText(p1).width;
  const w2 = ctx.measureText(p2).width;
  const w3 = ctx.measureText(p3).width;
  const startX = W / 2 - (w1 + w2 + w3 + 24) / 2;

  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(p1, startX, 466 + heroYOffset);
  ctx.fillStyle = COLORS.emerald;
  ctx.fillText(p2, startX + w1 + 12, 466 + heroYOffset);
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(p3, startX + w1 + w2 + 24, 466 + heroYOffset);

  ctx.font = "500 38px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = COLORS.secondary;
  ctx.textAlign = "center";
  ctx.fillText("60 messages. 2 keywords. 1 code.", W / 2, 560 + heroYOffset);
  ctx.restore();

  const cardP = easeOutCubic(norm(t, 0.45, 1.1));
  if (cardP > 0.01) {
    ctx.save();
    ctx.globalAlpha = exitAlpha * cardP;
    const cardX = 64;
    const cardW = W - 128;
    const cardY = 670 + (1 - cardP) * 52;
    const cardH = 380;

    fillStrokeRoundRect(ctx, cardX, cardY, cardW, cardH, 28, COLORS.surface, COLORS.border, 2);

    ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.muted;
    ctx.fillText("TARGET KEYWORDS", cardX + 42, cardY + 56);

    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.secondary;
    ctx.fillText("3 MATCHES EACH", cardX + cardW - 42, cardY + 56);

    ctx.strokeStyle = "#1E1E24";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cardX + 42, cardY + 96);
    ctx.lineTo(cardX + cardW - 42, cardY + 96);
    ctx.stroke();

    const pillGap = 28;
    const kwW = (cardW - 84 - pillGap) / 2;
    const kwH = 132;
    const kwY = cardY + 134;

    const kw1P = easeOutBack(norm(t, 0.8, 1.28));
    const kw2P = easeOutBack(norm(t, 0.98, 1.46));

    ctx.save();
    ctx.translate(cardX + 42 + kwW / 2, kwY + kwH / 2);
    ctx.scale(lerp(0.92, 1, kw1P), lerp(0.92, 1, kw1P));
    fillStrokeRoundRect(ctx, -kwW / 2, -kwH / 2, kwW, kwH, 22, COLORS.elevated, "rgba(59, 130, 246, 0.55)", 2.5);
    ctx.fillStyle = COLORS.blue;
    ctx.beginPath();
    ctx.arc(-kwW / 2 + 46, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 44px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = "left";
    ctx.fillText("ORBIT", -kwW / 2 + 78, 3);
    ctx.restore();

    ctx.save();
    ctx.translate(cardX + 42 + kwW + pillGap + kwW / 2, kwY + kwH / 2);
    ctx.scale(lerp(0.92, 1, kw2P), lerp(0.92, 1, kw2P));
    fillStrokeRoundRect(ctx, -kwW / 2, -kwH / 2, kwW, kwH, 22, COLORS.elevated, "rgba(16, 185, 129, 0.55)", 2.5);
    ctx.fillStyle = COLORS.emerald;
    ctx.beginPath();
    ctx.arc(-kwW / 2 + 46, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 44px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = "left";
    ctx.fillText("SIGNAL", -kwW / 2 + 78, 3);
    ctx.restore();

    ctx.font = "400 28px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = COLORS.secondary;
    ctx.textAlign = "center";
    ctx.fillText("Both keywords are shown right beside your chat.", W / 2, cardY + 324);

    ctx.restore();
  }

  const tiles = [
    { num: "60", label: "CHAT MESSAGES", accent: COLORS.ink, delay: 1.2 },
    { num: "06", label: "TARGET MATCHES", accent: COLORS.blue, delay: 1.35 },
    { num: "06", label: "DIGIT CIPHER", accent: COLORS.emerald, delay: 1.5 },
  ] as const;
  const tileGap = 24;
  const tileW = (W - 128 - tileGap * 2) / 3;
  const tileYBase = 1106;
  const tileH = 200;

  tiles.forEach((item, i) => {
    const tp = easeOutCubic(norm(t, item.delay, item.delay + 0.45));
    if (tp <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = exitAlpha * tp;
    const tx = 64 + i * (tileW + tileGap);
    const ty = tileYBase + (1 - tp) * 30;
    fillStrokeRoundRect(ctx, tx, ty, tileW, tileH, 22, COLORS.surface, COLORS.border, 2);

    ctx.font = '800 62px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = item.accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.num, tx + tileW / 2, ty + 82);

    ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(item.label, tx + tileW / 2, ty + 148);
    ctx.restore();
  });

  const flowP = easeOutCubic(norm(t, 1.65, 2.15));
  if (flowP > 0.01) {
    ctx.save();
    ctx.globalAlpha = exitAlpha * flowP;
    const fy = 1364 + (1 - flowP) * 18;
    fillStrokeRoundRect(ctx, 64, fy, W - 128, 108, 22, COLORS.surface, COLORS.border, 2);
    ctx.font = '600 28px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = COLORS.secondary;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SCAN ARCHIVE  →  COUNT WORDS  →  SUBMIT OTP", W / 2, fy + 55);
    ctx.restore();
  }

  ctx.restore();
}

function drawScene2(ctx: CanvasRenderingContext2D, t: number) {
  if (t < 2.95 || t > 7.05) return;
  const enter = easeOutCubic(norm(t, 3.0, 3.35));
  const exit = 1 - easeInOutCubic(norm(t, 6.68, 7.0));
  const alpha = enter * exit;
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  let orbitFound = 0;
  let signalFound = 0;
  ARCHIVE_MESSAGES.forEach((m) => {
    if (m.target && m.revealAt !== undefined && t >= m.revealAt) {
      if (m.keyword === "ORBIT") orbitFound++;
      else signalFound++;
    }
  });

  const barX = 64;
  const barY = 204;
  const barW = W - 128;
  const barH = 102;
  fillStrokeRoundRect(ctx, barX, barY, barW, barH, 22, COLORS.surface, COLORS.border, 2);

  ctx.font = '600 23px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.secondary;
  ctx.fillText("ARCHIVE LOG", barX + 34, barY + barH / 2 + 1);

  const cW = 248;
  const cH = 58;
  const sigX = barX + barW - 24 - cW;
  const orbX = sigX - 18 - cW;
  const cY = barY + (barH - cH) / 2;

  fillStrokeRoundRect(
    ctx,
    orbX,
    cY,
    cW,
    cH,
    14,
    orbitFound === 3 ? COLORS.blueBg : COLORS.elevated,
    orbitFound > 0 ? "rgba(59, 130, 246, 0.55)" : COLORS.border,
    2
  );
  ctx.fillStyle = COLORS.blue;
  ctx.beginPath();
  ctx.arc(orbX + 28, cY + cH / 2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 25px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`ORBIT ${orbitFound}/3`, orbX + 48, cY + cH / 2 + 1);

  fillStrokeRoundRect(
    ctx,
    sigX,
    cY,
    cW,
    cH,
    14,
    signalFound === 3 ? COLORS.emeraldBg : COLORS.elevated,
    signalFound > 0 ? "rgba(16, 185, 129, 0.55)" : COLORS.border,
    2
  );
  ctx.fillStyle = COLORS.emerald;
  ctx.beginPath();
  ctx.arc(sigX + 28, cY + cH / 2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 25px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`SIGNAL ${signalFound}/3`, sigX + 48, cY + cH / 2 + 1);

  const viewX = 48;
  const viewY = 330;
  const viewW = W - 96;
  const viewH = 1334;

  ctx.save();
  drawRoundRect(ctx, viewX, viewY, viewW, viewH, 16);
  ctx.clip();

  const scrollP = easeInOutCubic(norm(t, 3.3, 6.42));
  const rowPitch = 192;
  const totalListH = ARCHIVE_MESSAGES.length * rowPitch + 40;
  const maxScroll = Math.max(0, totalListH - viewH);
  const scrollY = scrollP * maxScroll;

  const fillerDim = lerp(0.88, 0.36, easeOutCubic(norm(t, 3.4, 4.9)));

  ARCHIVE_MESSAGES.forEach((msg, idx) => {
    const itemY = viewY + 26 + idx * rowPitch - scrollY;
    if (itemY + 180 < viewY || itemY > viewY + viewH) return;

    const isTarget = msg.target;
    const hitP = isTarget && msg.revealAt !== undefined ? easeOutCubic(norm(t, msg.revealAt, msg.revealAt + 0.35)) : 0;
    const accent = msg.keyword === "ORBIT" ? COLORS.blue : COLORS.emerald;
    const isLeft = msg.side === "left";

    ctx.save();
    ctx.globalAlpha = alpha * (isTarget ? 1 : fillerDim);

    ctx.font = "500 35px system-ui, -apple-system, sans-serif";
    const textW = ctx.measureText(msg.text).width;
    const bubbleW = Math.min(730, Math.max(350, textW + 76));
    const bubbleH = 98;

    const marginSide = 74;
    const bubbleX = isLeft ? marginSide : W - marginSide - bubbleW;
    const bubbleY = itemY + 46;

    ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
    ctx.textBaseline = "middle";
    if (isLeft) {
      ctx.textAlign = "left";
      ctx.fillStyle = hitP > 0.2 ? accent : COLORS.muted;
      ctx.fillText(`#${msg.num}`, bubbleX, itemY + 22);
      ctx.fillStyle = COLORS.secondary;
      ctx.fillText(`${msg.sender}  ${msg.time}`, bubbleX + 66, itemY + 22);
    } else {
      ctx.textAlign = "right";
      ctx.fillStyle = COLORS.secondary;
      ctx.fillText(`${msg.sender}  ${msg.time}`, bubbleX + bubbleW - 66, itemY + 22);
      ctx.fillStyle = hitP > 0.2 ? accent : COLORS.muted;
      ctx.fillText(`#${msg.num}`, bubbleX + bubbleW, itemY + 22);
    }

    const baseFill = isLeft ? COLORS.bubbleLeft : COLORS.bubbleRight;
    const strokeColor = hitP > 0.1 ? accent : COLORS.border;
    const strokeWidth = hitP > 0.1 ? 3 : 2;

    fillStrokeRoundRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 24, baseFill, strokeColor, strokeWidth);

    if (hitP > 0.05) {
      ctx.save();
      ctx.globalAlpha = alpha * hitP * 0.15;
      fillStrokeRoundRect(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 24, accent, null);
      ctx.restore();
    }

    drawHighlightedSentence(
      ctx,
      msg.text,
      isTarget ? msg.keyword : undefined,
      bubbleX + 36,
      bubbleY + bubbleH / 2 + 1,
      "500 35px system-ui, -apple-system, sans-serif",
      isTarget ? COLORS.ink : COLORS.secondary,
      accent,
      hitP
    );

    if (isTarget && hitP > 0.05 && msg.matchIndex !== undefined) {
      const tagW = 152;
      const tagH = 48;
      const tagX = isLeft ? bubbleX + bubbleW + 22 : bubbleX - tagW - 22;
      const tagY = bubbleY + (bubbleH - tagH) / 2;

      ctx.save();
      ctx.globalAlpha = alpha * hitP;
      const popScale = lerp(0.85, 1, easeOutBack(hitP));
      ctx.translate(tagX + tagW / 2, tagY + tagH / 2);
      ctx.scale(popScale, popScale);

      fillStrokeRoundRect(
        ctx,
        -tagW / 2,
        -tagH / 2,
        tagW,
        tagH,
        12,
        msg.keyword === "ORBIT" ? COLORS.blueBg : COLORS.emeraldBg,
        accent,
        2
      );
      ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = accent;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`MATCH #${msg.matchIndex}`, 0, 1);
      ctx.restore();
    }

    ctx.restore();
  });

  const topFade = ctx.createLinearGradient(0, viewY, 0, viewY + 54);
  topFade.addColorStop(0, COLORS.bg);
  topFade.addColorStop(1, "rgba(9, 9, 11, 0)");
  ctx.fillStyle = topFade;
  ctx.fillRect(viewX, viewY, viewW, 54);

  const botFade = ctx.createLinearGradient(0, viewY + viewH - 68, 0, viewY + viewH);
  botFade.addColorStop(0, "rgba(9, 9, 11, 0)");
  botFade.addColorStop(1, COLORS.bg);
  ctx.fillStyle = botFade;
  ctx.fillRect(viewX, viewY + viewH - 68, viewW, 68);

  ctx.restore();
  ctx.restore();
}

function drawScene3(ctx: CanvasRenderingContext2D, t: number) {
  if (t < 6.95 || t > 13.05) return;
  const enter = easeOutCubic(norm(t, 7.0, 7.35));
  const exit = 1 - easeInOutCubic(norm(t, 12.68, 13.0));
  const alpha = enter * exit;
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const hdrY = 204;
  ctx.font = '600 23px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.secondary;
  ctx.fillText("6 TARGET MESSAGES", 64, hdrY + 34);

  const warnW = 432;
  const warnH = 56;
  const warnX = W - 64 - warnW;
  fillStrokeRoundRect(ctx, warnX, hdrY + 6, warnW, warnH, 14, COLORS.amberBg, "rgba(245, 158, 11, 0.45)", 2);
  ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.amber;
  ctx.fillText("WORD COUNT (NOT MESSAGE #)", warnX + warnW / 2, hdrY + 35);

  const listTop = 294;
  const cardH = 148;
  const cardGap = 18;
  const cardX = 64;
  const cardW = W - 128;

  const seqStart = 7.4;
  const rowStep = 0.72;

  TARGET_MESSAGES.forEach((msg, idx) => {
    const cy = listTop + idx * (cardH + cardGap);
    const rowStart = seqStart + idx * rowStep;
    const isActiveNow = t >= rowStart && t < rowStart + rowStep;
    const isCounted = t >= rowStart + 0.36;

    const accent = msg.keyword === "ORBIT" ? COLORS.blue : COLORS.emerald;
    const borderColor = isActiveNow ? accent : isCounted ? "#32323A" : COLORS.border;

    const slideP = easeOutCubic(norm(t, 7.0 + idx * 0.04, 7.35 + idx * 0.04));
    const slideX = (1 - slideP) * 28;

    ctx.save();
    ctx.translate(slideX, 0);

    fillStrokeRoundRect(
      ctx,
      cardX,
      cy,
      cardW,
      cardH,
      22,
      isActiveNow ? "#141419" : COLORS.surface,
      borderColor,
      isActiveNow ? 3 : 2
    );

    fillStrokeRoundRect(ctx, cardX + 24, cy + 44, 78, 60, 12, COLORS.obsidian, COLORS.border, 1.5);
    ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`#${msg.num}`, cardX + 63, cy + 75);

    const words = msg.text.split(" ");
    ctx.font = "600 36px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    let wx = cardX + 128;
    const wy = cy + 62;

    words.forEach((word, wIdx) => {
      const wWidth = ctx.measureText(word).width;
      const isKw = word.toUpperCase() === msg.keyword;
      const wordTickTime = rowStart + (wIdx / words.length) * 0.34;
      const wordTicked = t >= wordTickTime;

      ctx.fillStyle = isKw ? accent : wordTicked ? COLORS.ink : COLORS.secondary;
      ctx.fillText(word, wx, wy);

      if (wordTicked) {
        const tickFade = easeOutCubic(norm(t, wordTickTime, wordTickTime + 0.14));
        ctx.save();
        ctx.globalAlpha = alpha * tickFade;
        ctx.fillStyle = accent;
        drawRoundRect(ctx, wx, wy + 26, wWidth, 4, 2);
        ctx.fill();

        ctx.font = '700 18px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = "center";
        ctx.fillStyle = COLORS.secondary;
        ctx.fillText(String(wIdx + 1), wx + wWidth / 2, wy + 48);
        ctx.restore();

        ctx.font = "600 36px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "left";
      }

      wx += wWidth + ctx.measureText(" ").width;
    });

    const digitP = easeOutBack(norm(t, rowStart + 0.3, rowStart + 0.62));
    if (digitP > 0.01) {
      ctx.save();
      ctx.globalAlpha = alpha * clamp(digitP);

      ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.secondary;
      ctx.fillText(`${msg.words} words →`, cardX + cardW - 122, cy + cardH / 2 + 1);

      const bx = cardX + cardW - 104;
      const by = cy + 32;
      const bs = 84;
      ctx.translate(bx + bs / 2, by + bs / 2);
      const sc = lerp(0.75, 1, digitP);
      ctx.scale(sc, sc);

      fillStrokeRoundRect(
        ctx,
        -bs / 2,
        -bs / 2,
        bs,
        bs,
        18,
        msg.keyword === "ORBIT" ? COLORS.blueBg : COLORS.emeraldBg,
        accent,
        2.5
      );
      ctx.font = '800 46px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.ink;
      ctx.fillText(String(msg.words), 0, 2);

      ctx.restore();
    }

    ctx.restore();
  });

  const stripY = 1326;
  const stripH = 342;
  const allDone = t >= 11.75;
  const donePulse = easeOutCubic(norm(t, 11.75, 12.25));

  fillStrokeRoundRect(
    ctx,
    64,
    stripY,
    W - 128,
    stripH,
    26,
    allDone ? "#0D1714" : COLORS.surface,
    allDone ? "rgba(16, 185, 129, 0.55)" : COLORS.border,
    2.5
  );

  ctx.font = '600 23px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.muted;
  ctx.fillText("COMBINED IN CHRONOLOGICAL ORDER", 102, stripY + 52);

  if (allDone) {
    ctx.save();
    ctx.globalAlpha = alpha * donePulse;
    ctx.font = '700 28px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "right";
    ctx.fillStyle = COLORS.emerald;
    ctx.fillText("CODE: 324424", W - 102, stripY + 52);
    ctx.restore();
  }

  const boxW = 128;
  const boxH = 148;
  const boxGap = 18;
  const rowTotalW = boxW * 6 + boxGap * 5;
  const rowStartX = (W - rowTotalW) / 2;
  const boxY = stripY + 96;

  TARGET_MESSAGES.forEach((msg, i) => {
    const bx = rowStartX + i * (boxW + boxGap);
    const fillTime = seqStart + i * rowStep + 0.34;
    const dropP = easeOutCubic(norm(t, fillTime, fillTime + 0.32));
    const popP = easeOutBack(norm(t, fillTime, fillTime + 0.36));
    const filled = t >= fillTime;
    const accent = msg.keyword === "ORBIT" ? COLORS.blue : COLORS.emerald;

    const boxBorder = allDone ? COLORS.emerald : filled ? accent : COLORS.border;

    fillStrokeRoundRect(
      ctx,
      bx,
      boxY,
      boxW,
      boxH,
      20,
      COLORS.obsidian,
      boxBorder,
      filled ? 3 : 2
    );

    if (filled) {
      ctx.save();
      const dropOffset = (1 - dropP) * -42;
      ctx.globalAlpha = alpha * dropP;
      ctx.translate(bx + boxW / 2, boxY + boxH / 2 + dropOffset);
      const s = lerp(0.72, 1, popP);
      ctx.scale(s, s);
      ctx.font = '800 66px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = allDone ? COLORS.emerald : COLORS.ink;
      ctx.fillText(FINAL_DIGITS[i]!, 0, 4);
      ctx.restore();
    } else {
      ctx.fillStyle = "#27272A";
      drawRoundRect(ctx, bx + boxW / 2 - 14, boxY + boxH / 2 - 3, 28, 6, 3);
      ctx.fill();
    }

    ctx.font = '600 21px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = filled ? COLORS.secondary : COLORS.dim;
    ctx.fillText(`#${msg.num}`, bx + boxW / 2, boxY + boxH + 42);
  });

  ctx.restore();
}

function drawScene4(ctx: CanvasRenderingContext2D, t: number) {
  if (t < 12.95) return;

  if (t < 14.2) {
    const pIn = easeOutCubic(norm(t, 13.0, 13.3));
    const pOut = 1 - easeInOutCubic(norm(t, 13.88, 14.18));
    const a = pIn * pOut;
    if (a > 0.01) {
      ctx.save();
      ctx.globalAlpha = a;

      const cardX = 84;
      const cardW = W - 168;
      const cardY = 580;
      const cardH = 580;

      fillStrokeRoundRect(ctx, cardX, cardY, cardW, cardH, 30, COLORS.surface, COLORS.border, 2);

      ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = COLORS.muted;
      ctx.fillText("CIPHER EXTRACTED", W / 2, cardY + 76);

      fillStrokeRoundRect(ctx, W / 2 - 190, cardY + 114, 380, 92, 20, COLORS.obsidian, COLORS.border, 2);
      ctx.font = '800 50px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = COLORS.ink;
      ctx.fillText("3 2 4 4 2 4", W / 2, cardY + 162);

      const pressDown = norm(t, 13.36, 13.54);
      const pressUp = norm(t, 13.54, 13.78);
      const pressScale = 1 - 0.055 * easeOutCubic(pressDown) + 0.055 * easeOutCubic(pressUp);

      const btnW = 680;
      const btnH = 122;
      const btnCenterX = W / 2;
      const btnCenterY = cardY + 334;

      ctx.save();
      ctx.translate(btnCenterX, btnCenterY);
      ctx.scale(pressScale, pressScale);
      fillStrokeRoundRect(ctx, -btnW / 2, -btnH / 2, btnW, btnH, 24, "#FAFAFA", null);

      ctx.font = "700 42px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = COLORS.bg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Ready  →", 0, 2);
      ctx.restore();

      if (t >= 13.38 && t <= 13.86) {
        const rip = easeOutCubic(norm(t, 13.38, 13.86));
        ctx.save();
        ctx.globalAlpha = a * (1 - rip) * 0.65;
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(btnCenterX + 110, btnCenterY + 6, 22 + rip * 95, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = COLORS.blue;
        ctx.globalAlpha = a * (1 - rip);
        ctx.beginPath();
        ctx.arc(btnCenterX + 110, btnCenterY + 6, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = "center";
      ctx.fillText("↵  OR PRESS ENTER", W / 2, cardY + 468);

      ctx.restore();
    }
  }

  if (t >= 13.98 && t <= 17.02) {
    const pIn = easeOutCubic(norm(t, 14.0, 14.32));
    const pOut = 1 - easeInOutCubic(norm(t, 16.68, 17.0));
    const a = pIn * pOut;
    if (a > 0.01) {
      ctx.save();
      ctx.globalAlpha = a;

      const solved = t >= 15.25;
      const solveP = easeOutBack(norm(t, 15.25, 15.65));
      const slideY = (1 - pIn) * 30;

      const cardX = 64;
      const cardW = W - 128;
      const cardY = 276 + slideY;
      const cardH = 1124;

      fillStrokeRoundRect(
        ctx,
        cardX,
        cardY,
        cardW,
        cardH,
        30,
        COLORS.surface,
        solved ? "rgba(16, 185, 129, 0.45)" : COLORS.border,
        2.5
      );

      const iconCX = W / 2;
      const iconCY = cardY + 112;
      fillStrokeRoundRect(
        ctx,
        iconCX - 48,
        iconCY - 48,
        96,
        96,
        24,
        solved ? COLORS.emeraldBg : COLORS.elevated,
        solved ? COLORS.emerald : COLORS.border,
        2.5
      );

      ctx.strokeStyle = solved ? COLORS.emerald : COLORS.ink;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (solved) {
        ctx.beginPath();
        ctx.moveTo(iconCX - 20, iconCY + 2);
        ctx.lineTo(iconCX - 5, iconCY + 17);
        ctx.lineTo(iconCX + 23, iconCY - 14);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(iconCX - 10, iconCY, 14, 0, Math.PI * 2);
        ctx.moveTo(iconCX + 4, iconCY);
        ctx.lineTo(iconCX + 24, iconCY);
        ctx.moveTo(iconCX + 18, iconCY);
        ctx.lineTo(iconCX + 18, iconCY + 10);
        ctx.stroke();
      }

      ctx.font = "800 52px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = COLORS.ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Verification Terminal", W / 2, cardY + 232);

      ctx.font = "400 30px system-ui, -apple-system, sans-serif";
      ctx.fillStyle = COLORS.secondary;
      ctx.fillText("Enter your 6-digit cipher in chat order", W / 2, cardY + 294);

      const otpW = 124;
      const otpH = 154;
      const otpGap = 18;
      const otpTotalW = otpW * 6 + otpGap * 5;
      const otpStartX = (W - otpTotalW) / 2;
      const otpY = cardY + 382;

      const typeStart = 14.18;
      const typeStep = 0.135;

      for (let i = 0; i < 6; i++) {
        const ox = otpStartX + i * (otpW + otpGap);
        const digitTime = typeStart + i * typeStep;
        const typed = t >= digitTime;
        const isFocused = !solved && t >= digitTime && t < digitTime + typeStep;
        const dPop = easeOutBack(norm(t, digitTime, digitTime + 0.18));

        let strokeC: string = COLORS.border;
        let fillC: string = COLORS.bg;
        if (solved) {
          strokeC = COLORS.emerald;
          fillC = COLORS.emeraldCard;
        } else if (isFocused) {
          strokeC = COLORS.blue;
          fillC = "#111622";
        } else if (typed) {
          strokeC = COLORS.borderHover;
        }

        fillStrokeRoundRect(ctx, ox, otpY, otpW, otpH, 20, fillC, strokeC, isFocused || solved ? 3.5 : 2);

        if (typed) {
          ctx.save();
          ctx.translate(ox + otpW / 2, otpY + otpH / 2);
          const s = lerp(0.65, 1, dPop);
          ctx.scale(s, s);
          ctx.font = '800 68px "JetBrains Mono", ui-monospace, monospace';
          ctx.fillStyle = solved ? COLORS.emerald : COLORS.ink;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(FINAL_DIGITS[i]!, 0, 4);
          ctx.restore();
        } else if (i === 0 || t >= typeStart + (i - 1) * typeStep) {
          if (Math.floor(t * 6) % 2 === 0) {
            ctx.fillStyle = COLORS.blue;
            ctx.fillRect(ox + otpW / 2 - 2, otpY + 46, 4, 62);
          }
        }
      }

      const areaY = cardY + 602;
      if (!solved) {
        const readyAll = t >= typeStart + 5 * typeStep;
        fillStrokeRoundRect(
          ctx,
          otpStartX,
          areaY + 24,
          otpTotalW,
          114,
          22,
          readyAll ? "#FAFAFA" : COLORS.elevated,
          readyAll ? null : COLORS.border,
          2
        );
        ctx.font = "700 36px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = readyAll ? COLORS.bg : COLORS.muted;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(readyAll ? "Verifying Cipher…" : "Enter 6 Digits", W / 2, areaY + 82);
      } else {
        ctx.save();
        ctx.globalAlpha = a * clamp(solveP);
        const sCardH = 432;
        const sy = areaY + (1 - clamp(solveP)) * 22;

        fillStrokeRoundRect(ctx, otpStartX, sy, otpTotalW, sCardH, 24, COLORS.emeraldCard, COLORS.emerald, 2.5);

        const badgeW = 240;
        fillStrokeRoundRect(ctx, W / 2 - badgeW / 2, sy + 42, badgeW, 56, 28, COLORS.emeraldBg, COLORS.emerald, 2);
        ctx.font = '800 28px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = COLORS.emerald;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✓  SOLVED", W / 2, sy + 71);

        ctx.font = "500 29px system-ui, -apple-system, sans-serif";
        ctx.fillStyle = COLORS.inkSoft;
        ctx.fillText("Best time saved to the leaderboard", W / 2, sy + 144);

        const subGap = 24;
        const subW = (otpTotalW - 72 - subGap) / 2;
        const subY = sy + 206;
        const subH = 176;

        fillStrokeRoundRect(ctx, otpStartX + 36, subY, subW, subH, 18, COLORS.obsidian, "rgba(16, 185, 129, 0.35)", 2);
        ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = COLORS.muted;
        ctx.fillText("COMPLETION TIME", otpStartX + 36 + subW / 2, subY + 52);
        ctx.font = '800 56px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = COLORS.ink;
        ctx.fillText("03:18", otpStartX + 36 + subW / 2, subY + 118);

        const rx = otpStartX + 36 + subW + subGap;
        fillStrokeRoundRect(ctx, rx, subY, subW, subH, 18, COLORS.obsidian, "rgba(16, 185, 129, 0.35)", 2);
        ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = COLORS.muted;
        ctx.fillText("SERVER CLOCK", rx + subW / 2, subY + 52);
        ctx.font = '800 42px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = COLORS.emerald;
        ctx.fillText("STOPPED", rx + subW / 2, subY + 118);

        ctx.restore();
      }

      ctx.restore();
    }
  }

  if (t >= 16.96) {
    const endP = easeOutCubic(norm(t, 17.0, 17.42));
    ctx.save();
    ctx.globalAlpha = endP;

    const yOff = (1 - endP) * 26;

    const emblemY = 710 + yOff;
    fillStrokeRoundRect(ctx, W / 2 - 44, emblemY - 44, 88, 88, 22, COLORS.surface, COLORS.border, 2);
    ctx.fillStyle = COLORS.ink;
    drawRoundRect(ctx, W / 2 - 24, emblemY - 24, 19, 19, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.emerald;
    drawRoundRect(ctx, W / 2 + 5, emblemY - 24, 19, 19, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.dim;
    drawRoundRect(ctx, W / 2 - 24, emblemY + 5, 19, 19, 4);
    ctx.fill();
    ctx.fillStyle = COLORS.ink;
    drawRoundRect(ctx, W / 2 + 5, emblemY + 5, 19, 19, 4);
    ctx.fill();

    ctx.font = "800 104px system-ui, -apple-system, sans-serif";
    const p1 = "CIPHER";
    const p2 = "//";
    const p3 = "60";
    const w1 = ctx.measureText(p1).width;
    const w2 = ctx.measureText(p2).width;
    const w3 = ctx.measureText(p3).width;
    const sx = W / 2 - (w1 + w2 + w3 + 24) / 2;

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(p1, sx, 874 + yOff);
    ctx.fillStyle = COLORS.emerald;
    ctx.fillText(p2, sx + w1 + 12, 874 + yOff);
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(p3, sx + w1 + w2 + 24, 874 + yOff);

    ctx.textAlign = "center";
    ctx.font = "500 42px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = COLORS.secondary;
    ctx.fillText("Find the words. Count the words.", W / 2, 1002 + yOff);

    ctx.font = "700 46px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = COLORS.ink;
    ctx.fillText("Crack the code.", W / 2, 1068 + yOff);

    const pillW = 290;
    fillStrokeRoundRect(ctx, W / 2 - pillW / 2, 1170 + yOff, pillW, 64, 32, COLORS.emeraldCard, "rgba(16, 185, 129, 0.5)", 2);
    ctx.fillStyle = COLORS.emerald;
    ctx.beginPath();
    ctx.arc(W / 2 - pillW / 2 + 42, 1202 + yOff, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 24px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = COLORS.emerald;
    ctx.fillText("READY TO PLAY", W / 2 + 14, 1203 + yOff);

    ctx.restore();
  }
}

function renderFrame(
  ctx: CanvasRenderingContext2D,
  t: number,
  dotPattern: CanvasPattern | null
) {
  const clampedT = clamp(t, 0, DURATION);
  drawBackground(ctx, dotPattern);
  drawScene1(ctx, clampedT);
  drawScene2(ctx, clampedT);
  drawScene3(ctx, clampedT);
  drawScene4(ctx, clampedT);
  drawTopProgressBar(ctx, clampedT);
  drawPersistentHeader(ctx, clampedT);
  drawBottomCaption(ctx, clampedT);
}

function formatTimecode(sec: number): string {
  const s = Math.min(18, Math.floor(sec));
  return `00:${String(s).padStart(2, "0")}`;
}

function getSceneId(t: number): number {
  if (t >= DURATION) return 3;
  for (const sc of SCENES) {
    if (t >= sc.start && t < sc.end) return sc.id;
  }
  return 0;
}

// =============================================================================
// CLIENT COMPONENT
// =============================================================================

export function TutorialPlayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const dotPatternRef = useRef<CanvasPattern | null>(null);

  const scrubberRef = useRef<HTMLInputElement | null>(null);
  const scrubberFillRef = useRef<HTMLDivElement | null>(null);
  const timeCurrentRef = useRef<HTMLSpanElement | null>(null);

  // Mutable animation state (updated inside rAF with zero React re-renders)
  const playbackRef = useRef({
    playing: true,
    loop: true,
    currentTime: 0,
    lastTick: 0,
    dragging: false,
    activeScene: 0,
    ended: false,
  });

  // Low-frequency React state (only updates on discrete state transitions)
  const [isPlaying, setIsPlaying] = useState(true);
  const [isLoop, setIsLoop] = useState(true);
  const [activeScene, setActiveScene] = useState(0);
  const [isEnded, setIsEnded] = useState(false);

  const syncDomFromTime = useCallback((t: number) => {
    const pct = (t / DURATION) * 100;
    if (scrubberFillRef.current) {
      scrubberFillRef.current.style.width = `${pct.toFixed(2)}%`;
    }
    if (scrubberRef.current && !playbackRef.current.dragging) {
      scrubberRef.current.value = String(Math.round(t * 1000));
    }
    if (timeCurrentRef.current) {
      timeCurrentRef.current.textContent = formatTimecode(t);
    }

    const nextScene = getSceneId(t);
    if (nextScene !== playbackRef.current.activeScene) {
      playbackRef.current.activeScene = nextScene;
      setActiveScene(nextScene);
    }

    const nextEnded = !playbackRef.current.playing && t >= DURATION - 0.01;
    if (nextEnded !== playbackRef.current.ended) {
      playbackRef.current.ended = nextEnded;
      setIsEnded(nextEnded);
    }
  }, []);

  const drawCurrent = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    renderFrame(ctx, playbackRef.current.currentTime, dotPatternRef.current);
  }, []);

  const togglePlay = useCallback(() => {
    const pb = playbackRef.current;
    if (!pb.playing && pb.currentTime >= DURATION - 0.05) {
      pb.currentTime = 0;
    }
    pb.playing = !pb.playing;
    pb.lastTick = performance.now();
    setIsPlaying(pb.playing);
    syncDomFromTime(pb.currentTime);
    drawCurrent();
  }, [drawCurrent, syncDomFromTime]);

  const replayFromStart = useCallback(() => {
    const pb = playbackRef.current;
    pb.currentTime = 0;
    pb.playing = true;
    pb.lastTick = performance.now();
    setIsPlaying(true);
    setIsEnded(false);
    pb.ended = false;
    syncDomFromTime(0);
    drawCurrent();
  }, [drawCurrent, syncDomFromTime]);

  const toggleLoop = useCallback(() => {
    const pb = playbackRef.current;
    pb.loop = !pb.loop;
    setIsLoop(pb.loop);
  }, []);

  const jumpToScene = useCallback(
    (sceneId: number) => {
      const sc = SCENES[sceneId];
      if (!sc) return;
      const pb = playbackRef.current;
      pb.currentTime = sc.start + 0.02;
      pb.playing = true;
      pb.lastTick = performance.now();
      setIsPlaying(true);
      syncDomFromTime(pb.currentTime);
      drawCurrent();
    },
    [drawCurrent, syncDomFromTime]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    ctxRef.current = ctx;
    dotPatternRef.current = createDotPattern(ctx);

    const pb = playbackRef.current;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      pb.playing = false;
      pb.currentTime = 0;
      setIsPlaying(false);
    } else {
      pb.playing = true;
    }

    pb.lastTick = performance.now();
    renderFrame(ctx, pb.currentTime, dotPatternRef.current);
    syncDomFromTime(pb.currentTime);

    let rafId = 0;
    let active = true;

    const animate = (now: number) => {
      if (!active) return;
      const dt = Math.min(0.1, (now - pb.lastTick) / 1000);
      pb.lastTick = now;

      if (pb.playing && !pb.dragging) {
        pb.currentTime += dt;
        if (pb.currentTime >= DURATION) {
          if (pb.loop) {
            pb.currentTime = pb.currentTime % DURATION;
          } else {
            pb.currentTime = DURATION;
            pb.playing = false;
            setIsPlaying(false);
          }
        }
      }

      renderFrame(ctx, pb.currentTime, dotPatternRef.current);
      syncDomFromTime(pb.currentTime);
      rafId = requestAnimationFrame(animate);
    };

    const startLoop = () => {
      if (!active) return;
      pb.lastTick = performance.now();
      renderFrame(ctx, pb.currentTime, dotPatternRef.current);
      syncDomFromTime(pb.currentTime);
      rafId = requestAnimationFrame(animate);
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(startLoop).catch(startLoop);
    } else {
      startLoop();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          tag === "BUTTON" ||
          tag === "A" ||
          target.isContentEditable
        ) {
          return;
        }
      }

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        replayFromStart();
      }
    };

    const handlePointerUp = () => {
      pb.dragging = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerup", handlePointerUp);

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [replayFromStart, syncDomFromTime, togglePlay]);

  return (
    <div className="mx-auto flex w-full max-w-[360px] flex-col items-center gap-3 lg:max-w-[340px]">
      {/* 9:16 Vertical Canvas Viewport */}
      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-[#27272A] bg-[#09090B] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onClick={togglePlay}
          className="block h-full w-full cursor-pointer select-none"
          aria-label="CIPHER//60 18-second interactive tutorial"
        />

        {/* Tap-to-Play Overlay (visible only while paused) */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 flex items-center justify-center bg-[#09090B]/30 transition-opacity duration-200",
            isPlaying ? "opacity-0" : "opacity-100"
          )}
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#3F3F46] bg-[#111114]/95 shadow-xl">
            <Play className="h-6 w-6 translate-x-0.5 fill-[#FAFAFA] text-[#FAFAFA]" />
          </div>
        </div>
      </div>

      {/* Compact Playback Control Dock */}
      <section
        aria-label="Tutorial playback controls"
        className="w-full space-y-3 rounded-2xl border border-[#27272A] bg-[#111114] p-3 sm:p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              title="Play / Pause (Space)"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FAFAFA] px-3.5 text-xs font-semibold text-[#09090B] transition hover:bg-[#FAFAFA]/90 active:scale-[0.98]"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>{isEnded ? "Replay" : "Play"}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={replayFromStart}
              title="Replay from start (R)"
              aria-label="Replay tutorial from start"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#27272A] bg-[#18181B] px-2.5 text-xs font-medium text-[#A1A1AA] transition hover:border-[#3F3F46] hover:text-[#FAFAFA] active:scale-[0.98]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Replay</span>
            </button>

            <button
              type="button"
              onClick={toggleLoop}
              aria-pressed={isLoop}
              title="Toggle auto-loop"
              className={cn(
                "inline-flex h-9 items-center gap-1 rounded-lg border bg-[#18181B] px-2.5 font-mono text-xs transition active:scale-[0.98]",
                isLoop
                  ? "border-[#3B82F6]/40 text-[#3B82F6] hover:border-[#3B82F6]"
                  : "border-[#27272A] text-[#71717A] hover:text-[#FAFAFA]"
              )}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="text-[11px]">Loop</span>
            </button>
          </div>

          <div className="shrink-0 rounded-lg border border-[#27272A] bg-[#09090B] px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-[#FAFAFA]">
            <span ref={timeCurrentRef}>00:00</span>
            <span className="mx-1 text-[#71717A]">/</span>
            <span className="text-[#A1A1AA]">00:18</span>
          </div>
        </div>

        {/* Draggable Timeline Scrubber */}
        <div className="relative flex h-5 items-center">
          <div className="h-1.5 w-full overflow-hidden rounded-full border border-[#27272A] bg-[#09090B]">
            <div
              ref={scrubberFillRef}
              className="h-full rounded-full bg-[#FAFAFA]"
              style={{ width: "0%" }}
            />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2"
          >
            <span className="absolute bottom-0 top-0 w-px bg-[#3F3F46]" style={{ left: "16.67%" }} />
            <span className="absolute bottom-0 top-0 w-px bg-[#3F3F46]" style={{ left: "38.89%" }} />
            <span className="absolute bottom-0 top-0 w-px bg-[#3F3F46]" style={{ left: "72.22%" }} />
          </div>
          <input
            ref={scrubberRef}
            type="range"
            min={0}
            max={18000}
            step={16}
            defaultValue={0}
            aria-label="Tutorial timeline scrubber"
            onPointerDown={() => {
              playbackRef.current.dragging = true;
            }}
            onPointerUp={() => {
              playbackRef.current.dragging = false;
            }}
            onChange={(e) => {
              const nextTime = Number(e.target.value) / 1000;
              playbackRef.current.currentTime = nextTime;
              playbackRef.current.lastTick = performance.now();
              drawCurrent();
              syncDomFromTime(nextTime);
            }}
            className="tutorial-scrubber absolute inset-0 m-0 h-full w-full"
          />
        </div>

        {/* 4 Scene-Jump Pills */}
        <div className="grid grid-cols-4 gap-1.5">
          {SCENES.map((scene) => {
            const isActive = activeScene === scene.id;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => jumpToScene(scene.id)}
                className={cn(
                  "rounded-lg border px-1 py-1.5 text-center font-mono text-[10.5px] font-semibold transition",
                  isActive
                    ? "border-[#FAFAFA]/50 bg-[#18181B] text-[#FAFAFA]"
                    : "border-[#27272A] bg-[#09090B]/70 text-[#A1A1AA] hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                )}
              >
                {scene.label}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

import type { CanvasLayer, DesignSlide } from '../types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src.slice(0, 60)}`));
    img.src = src;
  });
}

function drawRoundedRect(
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

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const testLine = `${currentLine} ${words[i]}`;
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
  }
  return lines;
}

async function renderLayer(ctx: CanvasRenderingContext2D, layer: CanvasLayer) {
  ctx.save();
  ctx.globalAlpha = layer.opacity ?? 1;

  if (layer.rotation) {
    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  if (layer.type === 'shape') {
    drawRoundedRect(ctx, layer.x, layer.y, layer.width, layer.height, layer.borderRadius ?? 0);
    if (layer.backgroundColor) {
      ctx.fillStyle = layer.backgroundColor;
      ctx.fill();
    }
    if (layer.borderColor && layer.borderWidth) {
      ctx.strokeStyle = layer.borderColor;
      ctx.lineWidth = layer.borderWidth;
      ctx.stroke();
    }
  } else if (layer.type === 'badge') {
    drawRoundedRect(ctx, layer.x, layer.y, layer.width, layer.height, layer.borderRadius ?? 10);
    ctx.fillStyle = layer.backgroundColor || '#7C3AED';
    ctx.fill();
    if (layer.borderColor && layer.borderWidth) {
      ctx.strokeStyle = layer.borderColor;
      ctx.lineWidth = layer.borderWidth;
      ctx.stroke();
    }
    const fontSize = layer.fontSize || 24;
    const fontWeight = layer.fontWeight || '700';
    const fontFamily = layer.fontFamily || 'Plus Jakarta Sans';
    ctx.font = `${fontWeight} ${fontSize}px "${fontFamily}", "Noto Sans Devanagari", "Noto Sans Gujarati", sans-serif`;
    ctx.fillStyle = layer.color || '#FFFFFF';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(
      layer.text || '',
      layer.x + layer.width / 2,
      layer.y + layer.height / 2,
      layer.width - 24
    );
  } else if (layer.type === 'text') {
    const fontSize = layer.fontSize || 36;
    const fontWeight = layer.fontWeight || '600';
    const fontFamily = layer.fontFamily || 'Plus Jakarta Sans';
    ctx.font = `${fontWeight} ${fontSize}px "${fontFamily}", "Noto Sans Devanagari", "Noto Sans Gujarati", sans-serif`;
    ctx.fillStyle = layer.color || '#FFFFFF';
    ctx.textBaseline = 'top';
    const align = layer.textAlign || 'left';
    ctx.textAlign = align;
    const lines = wrapTextLines(ctx, layer.text || '', layer.width);
    const lineHeight = fontSize * 1.24;
    let drawX = layer.x;
    if (align === 'center') drawX = layer.x + layer.width / 2;
    else if (align === 'right') drawX = layer.x + layer.width;
    lines.forEach((line, idx) => {
      ctx.fillText(line, drawX, layer.y + idx * lineHeight);
    });
  } else if (layer.type === 'image' && layer.src) {
    try {
      const img = await loadImage(layer.src);
      drawRoundedRect(ctx, layer.x, layer.y, layer.width, layer.height, layer.borderRadius ?? 0);
      ctx.clip();
      const fit = layer.objectFit || 'cover';
      const imgRatio = img.width / img.height;
      const boxRatio = layer.width / layer.height;
      let drawW = layer.width;
      let drawH = layer.height;
      let drawX = layer.x;
      let drawY = layer.y;

      if (fit === 'cover') {
        if (imgRatio > boxRatio) {
          drawH = layer.height;
          drawW = drawH * imgRatio;
          drawX = layer.x - (drawW - layer.width) / 2;
        } else {
          drawW = layer.width;
          drawH = drawW / imgRatio;
          drawY = layer.y - (drawH - layer.height) / 2;
        }
      } else {
        if (imgRatio > boxRatio) {
          drawW = layer.width;
          drawH = drawW / imgRatio;
          drawY = layer.y + (layer.height - drawH) / 2;
        } else {
          drawH = layer.height;
          drawW = drawH * imgRatio;
          drawX = layer.x + (layer.width - drawW) / 2;
        }
      }
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    } catch {
      // Skip unloaded external image safely
    }
  }

  ctx.restore();
}

export async function renderSlideToDataUrl(
  slide: DesignSlide,
  width: number,
  height: number
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.fillStyle = slide.backgroundColor || '#0F172A';
  ctx.fillRect(0, 0, width, height);

  if (slide.backgroundGradient) {
    const matches = slide.backgroundGradient.match(/#[0-9A-Fa-f]{6}/g);
    if (matches && matches.length >= 2) {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, matches[0]);
      grad.addColorStop(1, matches[matches.length - 1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
  }

  if (slide.backgroundImage) {
    try {
      const bgImg = await loadImage(slide.backgroundImage);
      ctx.save();
      ctx.globalAlpha = slide.backgroundOpacity ?? 0.55;
      const imgRatio = bgImg.width / bgImg.height;
      const canvasRatio = width / height;
      let drawW = width;
      let drawH = height;
      let drawX = 0;
      let drawY = 0;
      if (imgRatio > canvasRatio) {
        drawW = height * imgRatio;
        drawX = -(drawW - width) / 2;
      } else {
        drawH = width / imgRatio;
        drawY = -(drawH - height) / 2;
      }
      ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
      ctx.restore();
    } catch {
      // Continue with background color/gradient
    }
  }

  for (const layer of slide.layers) {
    await renderLayer(ctx, layer);
  }

  return canvas.toDataURL('image/png');
}

export async function exportSlideToPng(
  slide: DesignSlide,
  width: number,
  height: number,
  filename: string
): Promise<void> {
  const dataUrl = await renderSlideToDataUrl(slide, width, height);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Compresses an uploaded image data URL into a clean bounded PNG/JPEG data URL
 * suitable for Canvas layers and Firestore Brand Kit logo storage (< 300KB).
 */
export async function compressImageFile(
  file: File,
  maxDimension = 900,
  preserveAlpha = true
): Promise<string> {
  const validTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (!validTypes.includes(file.type)) {
    throw new Error('Please upload a PNG, JPG, or WebP image.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Image file size must be under 8 MB.');
  }

  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await loadImage(rawUrl);
  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.drawImage(img, 0, 0, w, h);

  return preserveAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.86);
}

/**
 * Client-side Canvas Backdrop Removal (Edge-sampled color-key & luminance feathering).
 * Works authentically on studio/solid-background product shots in the browser.
 */
export async function removeSolidBackdrop(
  imageUrl: string,
  tolerance = 38
): Promise<string> {
  const img = await loadImage(imageUrl);
  const maxDim = 900;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Sample 4 corners to detect the dominant backdrop RGB
  const cornerOffsets = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (const idx of cornerOffsets) {
    rSum += data[idx];
    gSum += data[idx + 1];
    bSum += data[idx + 2];
  }
  const bgR = rSum / 4;
  const bgG = gSum / 4;
  const bgB = bSum / 4;

  const hardThreshold = tolerance;
  const featherThreshold = tolerance + 24;

  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - bgR;
    const dg = data[i + 1] - bgG;
    const db = data[i + 2] - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist < hardThreshold) {
      data[i + 3] = 0;
    } else if (dist < featherThreshold) {
      const ratio = (dist - hardThreshold) / (featherThreshold - hardThreshold);
      data[i + 3] = Math.round(data[i + 3] * ratio);
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

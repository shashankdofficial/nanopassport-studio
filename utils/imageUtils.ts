import { PassportStandard, PaperSize } from '../types';

export const readFileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// DPI for print calculations
const DPI = 300;
const MM_TO_INCH = 25.4;

export const mmToPixels = (mm: number): number => {
  return Math.round((mm / MM_TO_INCH) * DPI);
};

export interface MarginConfig {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface GapConfig {
  x: number;
  y: number;
}

interface PixelCrop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const getCroppedImg = (
  image: HTMLImageElement,
  crop: PixelCrop
): string => {
  const canvas = document.createElement('canvas');
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  
  // Set canvas size to the actual cropped size
  canvas.width = crop.width * scaleX;
  canvas.height = crop.height * scaleY;
  
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      image,
      crop.x * scaleX,
      crop.y * scaleY,
      crop.width * scaleX,
      crop.height * scaleY,
      0,
      0,
      crop.width * scaleX,
      crop.height * scaleY
    );
  }
  
  return canvas.toDataURL('image/jpeg', 0.95);
};

export const generateLayout = async (
  imageSrc: string,
  paper: PaperSize,
  standard: PassportStandard,
  bgColor: string,
  margins: MarginConfig,
  gaps: GapConfig
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    if (!ctx) {
      reject(new Error('Cannot create canvas context'));
      return;
    }

    img.onload = () => {
      // 1. Setup Canvas Size
      const isSingle = paper.id === 'single';
      const canvasWidth = isSingle ? mmToPixels(standard.width) : mmToPixels(paper.width);
      const canvasHeight = isSingle ? mmToPixels(standard.height) : mmToPixels(paper.height);

      canvas.width = canvasWidth;
      canvas.height = canvasHeight;

      // Fill the PAGE background with white (paper color)
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      // Photo Dimensions
      const photoW = mmToPixels(standard.width);
      const photoH = mmToPixels(standard.height);
      
      // Dynamic Settings (in pixels)
      const gapX = mmToPixels(gaps.x);
      const gapY = mmToPixels(gaps.y);
      const marginTop = mmToPixels(margins.top);
      const marginBottom = mmToPixels(margins.bottom);
      const marginLeft = mmToPixels(margins.left);
      const marginRight = mmToPixels(margins.right);

      // Prepare Single Photo Canvas
      const photoCanvas = document.createElement('canvas');
      photoCanvas.width = photoW;
      photoCanvas.height = photoH;
      const pCtx = photoCanvas.getContext('2d');
      if (pCtx) {
        // Clear canvas first to be safe
        pCtx.clearRect(0, 0, photoW, photoH);

        // Fill with selected color (User's choice from Editor)
        pCtx.fillStyle = bgColor;
        pCtx.fillRect(0, 0, photoW, photoH);
        
        // Draw the AI image (Transparent PNG) on top
        // The prompt now enforces strictly transparent background, so bgColor will show through.
        const scale = Math.max(photoW / img.width, photoH / img.height);
        const x = (photoW / scale - img.width) / 2;
        const y = (photoH / scale - img.height) / 2;
        pCtx.drawImage(img, x * scale, y * scale, img.width * scale, img.height * scale);
      }

      if (isSingle) {
        ctx.drawImage(photoCanvas, 0, 0);
      } else {
        // Tiling Logic
        const availableWidth = canvasWidth - marginLeft - marginRight;
        const availableHeight = canvasHeight - marginTop - marginBottom;

        let cols = 0;
        let rows = 0;

        if (availableWidth >= photoW && availableHeight >= photoH) {
             // Formula: cols * w + (cols-1) * gap <= available
             cols = Math.floor((availableWidth + gapX) / (photoW + gapX));
             rows = Math.floor((availableHeight + gapY) / (photoH + gapY));
        }

        const gridW = cols > 0 ? (cols * photoW + (cols - 1) * gapX) : 0;
        const gridH = rows > 0 ? (rows * photoH + (rows - 1) * gapY) : 0;
        
        // Center the grid within the SAFE AREA defined by margins
        const startX = marginLeft + (availableWidth - gridW) / 2;
        const startY = marginTop + (availableHeight - gridH) / 2;

        if (cols > 0 && rows > 0) {
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const dx = startX + c * (photoW + gapX);
                    const dy = startY + r * (photoH + gapY);
                    
                    ctx.drawImage(photoCanvas, dx, dy);
                    
                    // Light cut guides
                    if (gapX > 1 || gapY > 1) {
                        ctx.strokeStyle = '#e2e8f0';
                        ctx.lineWidth = 1;
                        ctx.strokeRect(dx, dy, photoW, photoH);
                    }
                }
            }
        }
      }

      resolve(canvas.toDataURL('image/png', 1.0));
    };

    img.onerror = (e) => reject(e);
    img.crossOrigin = "anonymous";
    img.src = imageSrc;
  });
};
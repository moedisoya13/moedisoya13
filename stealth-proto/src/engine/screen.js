// A fixed-resolution pixel canvas, scaled by a whole number of device pixels
// so the art never blurs.

export class Screen {
  constructor(canvas, w, h) {
    this.canvas = canvas;
    this.w = w;
    this.h = h;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
  }

  // Use the largest whole-number scale that fits the given CSS-pixel box.
  fit(availW, availH, dpr = window.devicePixelRatio || 1) {
    const k = Math.max(1, Math.floor(Math.min((availW * dpr) / this.w, (availH * dpr) / this.h)));
    this.scale = k;
    this.canvas.width = this.w * k;
    this.canvas.height = this.h * k;
    this.canvas.style.width = `${(this.w * k) / dpr}px`;
    this.canvas.style.height = `${(this.h * k) / dpr}px`;
    this.ctx.setTransform(k, 0, 0, k, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`could not load ${src}`));
    img.src = src;
  });
}

// A sheet of equally sized frames laid out in columns and rows.
export class Sheet {
  constructor(img, fw, fh) {
    this.img = img;
    this.fw = fw;
    this.fh = fh;
  }

  draw(ctx, col, row, x, y, flip = false) {
    const { fw, fh } = this;
    if (!flip) {
      ctx.drawImage(this.img, col * fw, row * fh, fw, fh, x, y, fw, fh);
      return;
    }
    ctx.save();
    ctx.translate(x + fw, y);
    ctx.scale(-1, 1);
    ctx.drawImage(this.img, col * fw, row * fh, fw, fh, 0, 0, fw, fh);
    ctx.restore();
  }
}

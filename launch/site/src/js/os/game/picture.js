// A picture of whole pixels as a canvas. The pixels of the pen are handed over as they are: nothing is allocated from picture to picture.
export const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function picture(pen, canvas = sheet(pen.w, pen.h)) {
  pen.image ??= new ImageData(new Uint8ClampedArray(pen.data.buffer, pen.data.byteOffset, pen.data.byteLength), pen.w, pen.h);
  canvas.getContext('2d').putImageData(pen.image, 0, 0);
  return canvas;
}

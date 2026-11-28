import { useEffect, useRef, useState } from "react";

const circumference = 40075016.686;
type Source = "IGN" | "EOX";
interface Layer { source: Source; z: number; x: number; y: number; width: number }

function layer(source: Source, z: number, lat: number, lon: number, pixelsPerMeter: number): Layer {
  const radians = Math.max(-85.05112878, Math.min(85.05112878, lat)) * Math.PI / 180;
  const n = 2 ** z;
  return {
    source, z, x: (lon + 180) / 360 * n, y: (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2 * n,
    width: circumference * Math.cos(radians) / n * pixelsPerMeter,
  };
}

function tileURL(source: Source, z: number, x: number, y: number) {
  const n = 2 ** z;
  const col = (x % n + n) % n;
  return source === "IGN"
    ? `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${col}&FORMAT=image/jpeg`
    : `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${col}.jpg`;
}

export function useWalkingImagery(lat: number, lon: number, zoom: number, enabled: boolean) {
  const layers: Layer[] = [];
  if (enabled) {
    const wanted = Math.round(Math.log2(circumference * Math.cos(lat * Math.PI / 180) * zoom * Math.min(devicePixelRatio, 2) / 256));
    layers.push(layer("EOX", Math.max(0, Math.min(14, wanted)), lat, lon, zoom));
    if (lat >= 41 && lat <= 51.4 && lon >= -5.6 && lon <= 9.8)
      layers.push(layer("IGN", Math.max(0, Math.min(19, wanted)), lat, lon, zoom));
  }
  const patches = layers.flatMap(l => {
    const tiles = [];
    // The plan has a 160 CSS pixel diameter. Rotation preserves its radius.
    const radius = 81 / l.width;
    for (let y = Math.max(0, Math.floor(l.y - radius)); y <= Math.min(2 ** l.z - 1, Math.floor(l.y + radius)); y++)
      for (let x = Math.floor(l.x - radius); x <= Math.floor(l.x + radius); x++)
        tiles.push({ url: tileURL(l.source, l.z, x, y), left: (x-l.x)*l.width, top: (y-l.y)*l.width, width: l.width });
    return tiles;
  });
  const urls = JSON.stringify(patches.map(p => p.url));
  const images = useRef(new Map<string, HTMLImageElement>());
  const [, refresh] = useState(0);
  useEffect(() => {
    const visible = new Set<string>(JSON.parse(urls));
    for (const [url, image] of images.current) {
      if (visible.has(url)) continue;
      image.onload = null;
      image.removeAttribute("src");
      images.current.delete(url);
    }
    for (const url of visible) {
      const existing = images.current.get(url);
      const image = existing ?? new Image();
      image.onload = () => refresh(v => v + 1);
      images.current.set(url, image);
      if (!existing) image.src = url;
    }
    const cache = images.current;
    return () => { for (const image of cache.values()) image.onload = null; };
  }, [urls]);
  // The HUD also repaints as position and heading change.
  return (ctx: CanvasRenderingContext2D, cx: number, cy: number) => {
    for (const patch of patches) {
      const image = images.current.get(patch.url);
      if (image?.complete && image.naturalWidth)
        ctx.drawImage(image, cx + patch.left, cy + patch.top, patch.width, patch.width);
    }
  };
}

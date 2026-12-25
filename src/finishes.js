import * as T from 'three';

// Map a print to one planar face only. Keep the remaining faces on a blank
// corner of the same swatch, avoiding extra decal meshes and depth fighting.
function printFace(mesh, axis, texture) {
  const { normal, uv } = mesh.geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    if (normal.getComponent(i, axis) < 0.99) uv.setXY(i, 0.004, 0.996);
  }
  mesh.material.map = texture;
  mesh.material.color.setHex(0xffffff);
}

function ink(c, text, x, y, size, color = '#f1f5ea') {
  c.font = 'bold ' + size + 'px Arial, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(text, x, y);
}

function sleeve(c, id) {
  c.fillStyle = '#132e51';
  c.fillRect(0, 0, 768, 256);
  c.fillStyle = '#375676';
  for (const y of [11, 237]) c.fillRect(0, y, 768, 6);
  // Repeat around the opposite side. Film capacitors have no polarity stripe.
  for (const x of [75, 459]) {
    ink(c, id, x, 101, 62);
    ink(c, 'DC LINK', x, 151, 24);
    c.fillStyle = '#96c4dd';
    c.fillRect(x - 50, 171, 100, 3);
    ink(c, 'FILM', x, 194, 19, '#b9dbed');
  }
}

function warning(c) {
  c.fillStyle = '#ebede9';
  c.fillRect(0, 0, 256, 256);
  c.lineJoin = 'round';
  c.lineWidth = 14;
  c.beginPath();
  c.moveTo(128, 24);
  c.lineTo(239, 222);
  c.lineTo(17, 222);
  c.closePath();
  c.fillStyle = '#ffbf18';
  c.fill();
  c.strokeStyle = '#15191c';
  c.stroke();
  c.fillStyle = '#15191c';
  c.beginPath();
  c.moveTo(140, 65);
  c.lineTo(95, 146);
  c.lineTo(130, 139);
  c.lineTo(115, 194);
  c.lineTo(164, 111);
  c.lineTo(126, 119);
  c.closePath();
  c.fill();
}

// The board drawing uses the same X/Z coordinates as the populated components.
// All marks are illustrative. No electrical connectivity is inferred here.
function board(c, surface, group) {
  const { width, depth } = surface.geometry.parameters;
  const control = group.userData.partId === 'control-card';
  const scale = c.canvas.width / width;
  c.scale(scale, c.canvas.height / depth);
  c.translate(width / 2, depth / 2 - surface.position.z);
  const back = surface.position.z - depth / 2;
  c.fillStyle = '#07533e';
  c.fillRect(-width / 2, back, width, depth);
  c.strokeStyle = '#39836c';
  c.lineWidth = 0.004;
  c.strokeRect(-width / 2 + 0.014, back + 0.014, width - 0.028, depth - 0.028);
  const via = (x, z) => {
    c.beginPath();
    c.arc(x, z, 0.008, 0, Math.PI * 2);
    c.fillStyle = '#b49554';
    c.fill();
    c.beginPath();
    c.arc(x, z, 0.0046, 0, Math.PI * 2);
    c.fillStyle = '#092b26';
    c.fill();
  };
  for (let i = 0; i < 25; i++) {
    const x = (i - 12) * 0.086;
    via(x, back + 0.033);
  }
  let ic = 0;
  for (const o of group.children) {
    const { x, z } = o.position;
    const { width: w, depth: d } = o.geometry.parameters;
    if (!w || o.position.y <= surface.position.y + 0.008) continue;
    if (o.name === 'IC' || o.name === 'Controller IC') {
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          const a = x + sign * (w / 2 + 0.01);
          const b = z + (j - 1.5) * d * 0.2;
          const end = a + sign * (0.051 + 0.009 * Math.min(j, 3 - j));
          c.beginPath();
          c.moveTo(a, b);
          c.lineTo(end, b);
          c.lineTo(end + sign * 0.025, b + (j < 2 ? -0.025 : 0.025));
          c.strokeStyle = '#227561';
          c.lineWidth = 0.007;
          c.stroke();
          via(end + sign * 0.025, b + (j < 2 ? -0.025 : 0.025));
        }
      }
      c.strokeStyle = '#c4dfc6';
      c.lineWidth = 0.003;
      c.strokeRect(x - w / 2 - 0.009, z - d / 2 - 0.009, w + 0.018, d + 0.018);
      ink(c, 'U' + ++ic, x, z + d / 2 + 0.033, 0.032);
    }
    // Only fixed details on this PCB contribute local contact shading.
    c.fillStyle = 'rgba(0,21,18,.37)';
    c.fillRect(x - w / 2 - 0.004, z - d / 2 - 0.004, w + 0.008, d + 0.008);
    if (o.material.name === 'solder') {
      c.fillStyle = '#c1bba2';
      c.fillRect(x - w / 2 - 0.003, z - d / 2 - 0.002, w + 0.006, d + 0.004);
    }
  }
  if (control) {
    ink(c, 'INVERTER CONTROL', -0.06, -0.211, 0.052);
    ink(c, 'MCU', -0.05, -0.717, 0.043);
  } else {
    for (const [i, x] of [-0.93, 0, 0.93].entries()) {
      ink(c, 'GATE  ' + 'UVW'[i], x, 0.381, 0.053);
      for (const s of [-1, 1]) {
        c.strokeStyle = '#83bfa7';
        c.lineWidth = 0.005;
        c.strokeRect(x + s * 0.28 - 0.037, 0.323, 0.074, 0.074);
      }
    }
  }
}

// Project one continuous casting texture across the split aperture walls.
// Only integral ribs and the upper lip get permanent contact darkening.
function castWall(o, group, map) {
  const { width, depth } = o.geometry.parameters;
  const side = width === 0.12 && depth > 2;
  if (!side && (depth !== 0.12 || Math.abs(o.position.z) !== 1.13)) return;
  const direction = Math.sign(side ? o.position.x : o.position.z);
  const span = side ? 2.38 : 3.28;
  const axis = side ? 'z' : 'x';
  const wall = side ? 'x' : 'z';
  const tex = map(wall + direction, 1024, 384, (c) => {
    c.scale(1024 / span, 384 / 1.17);
    c.translate(span / 2, 0);
    const tone = c.createLinearGradient(0, 0, 0, 1.17);
    tone.addColorStop(0, '#73777b');
    tone.addColorStop(0.06, '#c6cbd1');
    tone.addColorStop(0.2, '#ffffff');
    tone.addColorStop(0.76, '#e4e5e7');
    tone.addColorStop(1, '#b1b6bf');
    c.fillStyle = tone;
    c.fillRect(-span / 2, 0, span, 1.17);
    for (const rib of group.children) {
      if (rib.geometry.parameters.height !== 0.74 || direction * rib.position[wall] < 1) continue;
      c.filter = 'blur(10px)';
      c.fillStyle = 'rgba(10,20,32,.40)';
      c.fillRect(rib.position[axis] - 0.045, 0.26, 0.09, 0.74);
    }
  });
  const { position, normal, uv } = o.geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    if (normal.getComponent(i, side ? 0 : 2) * direction < 0.99) {
      uv.setXY(i, 0.01, 0.6);
      continue;
    }
    const x = o.position[axis] + position.getComponent(i, side ? 2 : 0);
    uv.setXY(i, 0.5 + x / span, (o.position.y + position.getY(i)) / 1.17);
  }
  o.material.map = tex;
}

// Per-viewer cache. Share all procedural artwork and dispose it on unmount.
export function finishInverter(parts) {
  const maps = new Map();
  function map(key, w, h, paint, data = false) {
    if (!maps.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      paint(canvas.getContext('2d'));
      const texture = new T.CanvasTexture(canvas);
      if (!data) texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = data ? 1 : 8;
      maps.set(key, texture);
    }
    return maps.get(key);
  }
  let seed = 127;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function finish(brushed) {
    return map(
      brushed ? 'brush' : 'cast',
      512,
      512,
      (c) => {
        const img = c.createImageData(512, 512);
        for (let y = 0; y < 512; y++) {
          let v = 0;
          for (let x = 0; x < 512; x++) {
            if (!brushed || x === 0 || random() < 0.016) v = 134 + random() * 86;
            const index = (512 * y + x) * 4;
            img.data.fill(v, index, index + 3);
            img.data[index + 3] = 255;
          }
        }
        c.putImageData(img, 0, 0);
      },
      true,
    );
  }
  const cast = finish(false),
    brushed = finish(true);
  const styles = {
    casting: [0x99a6b0, 0.78, 0.71, cast, 0.0019],
    edge: [0xb4c1ca, 0.89, 0.51, brushed, 0.00024],
    steel: [0xc3cbd3, 0.91, 0.41, brushed, 0.00018],
    silver: [0xd3dae0, 0.88, 0.33],
    darkMetal: [0x59626e, 0.83, 0.38],
    copper: [0xd66b34, 0.92, 0.42, brushed, 0.00016],
    bus: [0xef8644, 0.92, 0.38, brushed, 0.00016],
    seal: [0x15191b, 0, 0.83],
    black: [0x172029, 0.02, 0.53],
    dark: [0x222932, 0.12, 0.46],
    plastic: [0x23292e, 0.02, 0.76, cast, 0.00065],
    orange: [0xf25808, 0, 0.5, cast, 0.00052],
    orangeDark: [0xb73c0b, 0, 0.39],
    chip: [0x131920, 0.02, 0.62],
    solder: [0xc6cbd2, 0.86, 0.27],
    pcbEdge: [0x8e874f, 0.03, 0.61],
    pcb: [0x0b5343, 0.02, 0.38],
    lid: [0xa9c5d9, 0.28, 0.23],
  };
  for (const part of parts)
    part.group.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      o.castShadow = !m.transparent && part.id !== 'lid';
      o.receiveShadow = !m.transparent;
      if (styles[m.name]) {
        const [color, metalness, roughness, grain, strength] = styles[m.name];
        m.color.setHex(color);
        m.metalness = metalness;
        m.roughness = roughness;
        if (grain) {
          m.roughnessMap = grain;
          m.bumpMap = grain;
          m.bumpScale = strength;
        }
      }
      if (part.id === 'housing' && m.name === 'casting') castWall(o, part.group, map);
      if (m.name === 'lid') m.opacity = 0.19;
      const tag = (txt, w, h, bg, fg, size) =>
        map(txt, w, h, (c) => {
          c.fillStyle = bg;
          c.fillRect(0, 0, w, h);
          ink(c, txt, w / 2, h * 0.52, size, fg);
        });
      const phase = 'UVW'[Number(part.id.slice(-1)) - 1];
      if (o.name === 'Film capacitor case') {
        const id = o.userData.designator;
        m.color.setHex(0xffffff);
        m.roughness = 0.31;
        m.bumpMap = m.roughnessMap = null;
        m.map = map(id, 768, 256, (c) => sleeve(c, id));
        // Collapse end-cap UVs to an unprinted area of the sleeve.
        const { normal, uv } = o.geometry.attributes;
        for (let i = 0; i < uv.count; i++) if (Math.abs(normal.getY(i)) > 0.9) uv.setXY(i, 0.5, 0.99);
      } else if (o.name === 'Solder mask') {
        printFace(
          o,
          1,
          map(part.id, 2048, part.id === 'control-card' ? 544 : 368, (c) => board(c, o, part.group)),
        );
      } else if (o.name === 'Molded top') {
        printFace(
          o,
          1,
          map('module-' + phase, 384, 448, (c) => {
            c.fillStyle = '#20262c';
            c.fillRect(0, 0, 384, 448);
            ink(c, 'DC+', 108, 77, 29, '#d1d3d0');
            ink(c, 'DC−', 276, 77, 29, '#d1d3d0');
            ink(c, 'AC  ' + phase, 285, 342, 26, '#d1d3d0');
            c.fillStyle = '#49525b';
            c.fillRect(42, 101, 300, 2);
            c.fillRect(42, 300, 300, 2);
            ink(c, 'HALF BRIDGE', 192, 180, 25, '#8f989e');
          }),
        );
      } else if (o.name === 'Module identification area') {
        printFace(o, 1, tag(phase + ' PHASE', 320, 100, '#cbd2cd', '#132325', 60));
      } else if (o.name === 'Controller IC') {
        printFace(o, 1, tag('MCU', 256, 224, '#171c20', '#abab9c', 53));
      } else if (o.name.startsWith('Phase ')) {
        printFace(o, 2, tag(o.name.slice(-1), 192, 136, '#18232c', '#f4f0e6', 106));
      } else if (o.name === 'High voltage') {
        printFace(o, 0, map('warning', 256, 256, warning));
      } else if (o.name === 'Capacitor label area') {
        printFace(o, 1, tag('DC LINK', 320, 92, '#ced4ce', '#1d2a32', 63));
      }
    });
  return () => maps.forEach((texture) => texture.dispose());
}

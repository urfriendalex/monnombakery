/**
 * Canvas snowfall: three depth layers of six-armed crystals, each layer with
 * its own size, speed, opacity, sway and scroll parallax, so the snow reads as
 * depth rather than as one flat sheet of dots.
 *
 * Flake shapes are pre-rendered once into small offscreen canvases (sprites)
 * and then only blitted per frame, which keeps the per-frame cost to one
 * drawImage per flake.
 */

export type SnowfallConfig = {
  /** Size of the largest, nearest flakes, in CSS pixels. */
  maxSize: number;
  /** Flake count for a 1920x1080 viewport; smaller viewports scale down. */
  density: number;
  /** Hex colour of the flakes. */
  color: string;
  /** Falling speed multiplier, 1 = default. */
  speed: number;
  /** Sideways drift and sway multiplier, 1 = default, 0 = straight down. */
  wind: number;
};

export type SnowfallController = {
  start: () => void;
  stop: () => void;
  /** Halts the loop but keeps the flakes where they are. */
  pause: () => void;
  /** Picks the same flakes back up, with no fade-in replay. */
  resume: () => void;
};

type BlurPass = { blur: number; alpha: number };

type Layer = {
  /** Fraction of all flakes that belong to this layer. */
  share: number;
  /** Flake size as a fraction of config.maxSize. */
  size: [number, number];
  /** Fall speed in CSS pixels per second. */
  speed: [number, number];
  alpha: [number, number];
  /** Sway amplitude in pixels per second. */
  sway: number;
  /** How strongly the layer reacts to scrolling. */
  parallax: number;
  /** Stroke width as a fraction of the sprite radius. */
  stroke: number;
  passes: BlurPass[];
};

const LAYERS: Layer[] = [
  // Far: small, slow, soft and plentiful.
  {
    share: 0.45,
    size: [0.12, 0.24],
    speed: [20, 34],
    alpha: [0.5, 0.7],
    sway: 8,
    parallax: 0.08,
    stroke: 0.26,
    passes: [{ blur: 6, alpha: 1 }],
  },
  // Mid: the layer the eye focuses on, crisp and bright.
  {
    share: 0.47,
    size: [0.26, 0.55],
    speed: [35, 60],
    alpha: [0.8, 1],
    sway: 16,
    parallax: 0.18,
    stroke: 0.17,
    passes: [
      { blur: 5, alpha: 0.4 },
      { blur: 0.75, alpha: 1 },
    ],
  },
  // Near: a few large, fast, out-of-focus flakes drifting past the camera.
  {
    share: 0.08,
    size: [0.65, 1],
    speed: [80, 120],
    alpha: [0.45, 0.6],
    sway: 30,
    parallax: 0.4,
    stroke: 0.22,
    passes: [{ blur: 14, alpha: 1 }],
  },
];

/** Branch sets: [position along the arm, branch length], as fractions. */
const BRANCH_SETS: [number, number][][] = [
  [
    [0.35, 0.22],
    [0.62, 0.3],
    [0.82, 0.16],
  ],
  [
    [0.45, 0.38],
    [0.75, 0.2],
  ],
  [
    [0.28, 0.14],
    [0.5, 0.26],
    [0.7, 0.22],
    [0.88, 0.1],
  ],
  [
    [0.3, 0.32],
    [0.62, 0.18],
  ],
  [[0.5, 0.45]],
  [
    [0.2, 0.1],
    [0.4, 0.2],
    [0.6, 0.28],
    [0.8, 0.16],
  ],
];

const SPRITE_RADIUS = 48;
const REFERENCE_AREA = 1920 * 1080;
const MAX_DEVICE_PIXEL_RATIO = 1.5;
const FADE_IN_SECONDS = 2.5;
/** Longest frame step we integrate, so a backgrounded tab cannot teleport flakes. */
const MAX_FRAME_SECONDS = 0.05;

const randomBetween = ([min, max]: [number, number]) =>
  min + Math.random() * (max - min);

function pickLayer() {
  let roll = Math.random();

  for (const layer of LAYERS) {
    roll -= layer.share;

    if (roll <= 0) {
      return layer;
    }
  }

  return LAYERS[0];
}

/** Traces one six-armed crystal, centred on the current origin. */
function traceCrystal(
  ctx: CanvasRenderingContext2D,
  radius: number,
  branches: [number, number][],
) {
  const branchAngle = Math.PI / 3;

  for (let arm = 0; arm < 6; arm += 1) {
    ctx.save();
    ctx.rotate((arm * Math.PI) / 3);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);

    for (const [along, length] of branches) {
      const y = -radius * along;
      const dx = Math.sin(branchAngle) * radius * length;
      const dy = Math.cos(branchAngle) * radius * length;

      ctx.moveTo(0, y);
      ctx.lineTo(dx, y - dy);
      ctx.moveTo(0, y);
      ctx.lineTo(-dx, y - dy);
    }

    ctx.restore();
  }
}

/**
 * Renders one crystal sprite. Each pass draws the shape far off-canvas and
 * relies on the shadow (offset back into frame) to land on the sprite, which
 * gives a glow without the hard stroke underneath it.
 */
function renderSprite(
  branches: [number, number][],
  layer: Layer,
  color: string,
) {
  const maxBlur = Math.max(...layer.passes.map((pass) => pass.blur));
  const half = Math.ceil(SPRITE_RADIUS + maxBlur * 1.5 + 2);
  const canvas = document.createElement("canvas");
  canvas.width = half * 2;
  canvas.height = half * 2;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return canvas;
  }

  const offset = canvas.width * 2;

  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = SPRITE_RADIUS * layer.stroke;

  for (const pass of layer.passes) {
    ctx.save();
    ctx.globalAlpha = pass.alpha;
    ctx.shadowBlur = pass.blur;
    ctx.shadowOffsetX = offset;
    ctx.translate(half - offset, half);
    ctx.beginPath();
    traceCrystal(ctx, SPRITE_RADIUS, branches);
    ctx.stroke();
    ctx.restore();
  }

  return canvas;
}

type Flake = {
  layer: Layer;
  sprite: HTMLCanvasElement;
  x: number;
  y: number;
  radius: number;
  /** Half the size the sprite is drawn at; larger than radius because the
   *  sprite canvas is padded for its blur. Wrapping uses this so a flake is
   *  never recycled while part of it is still on screen. */
  half: number;
  speed: number;
  drift: number;
  alpha: number;
  angle: number;
  spin: number;
  tilt: number;
  tiltSpeed: number;
  phase: number;
};

export function createSnowfall(
  canvas: HTMLCanvasElement,
  config: SnowfallConfig,
): SnowfallController {
  const ctx = canvas.getContext("2d");
  const sprites = new Map<Layer, HTMLCanvasElement[]>(
    LAYERS.map((layer) => [
      layer,
      BRANCH_SETS.map((branches) => renderSprite(branches, layer, config.color)),
    ]),
  );

  let flakes: Flake[] = [];
  let viewportWidth = 0;
  let viewportHeight = 0;
  let pixelRatio = 1;
  let frame = 0;
  let lastFrameTime = 0;
  let elapsed = 0;
  let scrollKick = 0;
  let lastScrollY = 0;

  const createFlake = (y?: number): Flake => {
    const layer = pickLayer();
    const layerSprites = sprites.get(layer) ?? [];
    const sprite = layerSprites[Math.floor(Math.random() * layerSprites.length)];
    const radius = config.maxSize * randomBetween(layer.size);

    return {
      layer,
      sprite,
      x: Math.random() * viewportWidth,
      y: y ?? Math.random() * viewportHeight,
      radius,
      half: (radius * sprite.width) / 2 / SPRITE_RADIUS,
      // The exponential term spreads speeds within a layer so flakes never
      // travel in visible ranks.
      speed:
        randomBetween(layer.speed) * 2 ** randomBetween([-1.2, 1.2]) * config.speed,
      drift: randomBetween([-1, 1]) * layer.speed[0] * 0.5 * config.wind,
      alpha: randomBetween(layer.alpha),
      angle: Math.random() * Math.PI * 2,
      spin: randomBetween([-0.5, 0.5]),
      tilt: Math.random() * Math.PI * 2,
      tiltSpeed: randomBetween([0.3, 0.9]),
      phase: Math.random() * Math.PI * 2,
    };
  };

  const flakeCount = () => {
    const area = viewportWidth * viewportHeight;
    const scale = Math.min(1, Math.max(0.4, area / REFERENCE_AREA));

    return Math.round(config.density * scale);
  };

  const resize = () => {
    pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO);
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    canvas.width = Math.round(viewportWidth * pixelRatio);
    canvas.height = Math.round(viewportHeight * pixelRatio);

    const count = flakeCount();

    flakes = flakes.slice(0, count);

    while (flakes.length < count) {
      flakes.push(createFlake());
    }
  };

  const handleScroll = () => {
    const delta = window.scrollY - lastScrollY;

    lastScrollY = window.scrollY;
    scrollKick = Math.min(scrollKick + Math.abs(delta) * 0.5, 140);

    for (const flake of flakes) {
      flake.y -= delta * flake.layer.parallax;
    }
  };

  const drawFlake = (flake: Flake, fade: number) => {
    if (!ctx) {
      return;
    }

    // A slow pulse keeps flakes from looking like stamped copies.
    const twinkle = 0.8 + 0.2 * Math.sin(elapsed * 1.4 + flake.phase);

    ctx.globalAlpha = flake.alpha * twinkle * fade;

    // Squashing along one axis reads as a flat crystal turning in the air.
    const squash = 0.6 + 0.4 * Math.abs(Math.cos(flake.tilt));
    const cos = Math.cos(flake.angle) * pixelRatio;
    const sin = Math.sin(flake.angle) * pixelRatio;

    ctx.setTransform(
      cos * squash,
      sin * squash,
      -sin,
      cos,
      pixelRatio * flake.x,
      pixelRatio * flake.y,
    );

    const { half } = flake;

    ctx.drawImage(flake.sprite, -half, -half, half * 2, half * 2);
  };

  const render = (time: number) => {
    const step = Math.min((time - (lastFrameTime || time)) / 1000, MAX_FRAME_SECONDS);

    lastFrameTime = time;
    elapsed += step;
    scrollKick *= 1 - Math.min(step * 1.2, 1);

    // Two slow sine waves give a gust that never repeats on an obvious beat.
    const gust =
      (Math.sin(elapsed * 0.13) * 14 + Math.sin(elapsed * 0.047 + 1) * 8) *
      config.wind;
    const wind = gust + scrollKick * Math.sign(gust || 1);
    const fade = Math.min(elapsed / FADE_IN_SECONDS, 1);

    ctx?.setTransform(1, 0, 0, 1, 0, 0);
    ctx?.clearRect(0, 0, canvas.width, canvas.height);

    for (const flake of flakes) {
      const { layer, half } = flake;
      const sway =
        Math.sin(elapsed * flake.tiltSpeed + flake.phase) * layer.sway * config.wind;
      const bob = 1 + 0.3 * Math.sin(elapsed * flake.tiltSpeed * 1.7 + flake.phase);

      flake.y += flake.speed * bob * step;
      flake.x += (wind * (0.3 + layer.parallax * 2) + flake.drift + sway) * step;
      flake.angle += flake.spin * step;
      flake.tilt += flake.tiltSpeed * step;

      if (flake.y > viewportHeight + half) {
        Object.assign(flake, createFlake(-half));
      } else if (flake.y < -half * 2) {
        flake.y = viewportHeight + half;
      }

      if (flake.x > viewportWidth + half) {
        flake.x = -half;
      } else if (flake.x < -half) {
        flake.x = viewportWidth + half;
      }

      drawFlake(flake, fade);
    }

    frame = requestAnimationFrame(render);
  };

  let listeners: AbortController | null = null;

  // 0 means "no frame scheduled"; requestAnimationFrame ids start at 1.
  const stopLoop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  return {
    start: () => {
      if (listeners || !ctx) {
        return;
      }

      listeners = new AbortController();
      window.addEventListener("resize", resize, { signal: listeners.signal });
      window.addEventListener("scroll", handleScroll, {
        passive: true,
        signal: listeners.signal,
      });
      lastScrollY = window.scrollY;
      lastFrameTime = 0;
      elapsed = 0;
      scrollKick = 0;
      resize();
      canvas.hidden = false;
      frame = requestAnimationFrame(render);
    },
    stop: () => {
      listeners?.abort();
      listeners = null;
      stopLoop();
      ctx?.setTransform(1, 0, 0, 1, 0, 0);
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      canvas.hidden = true;
      flakes = [];
    },
    pause: stopLoop,
    resume: () => {
      if (!listeners || frame) {
        return;
      }

      // Drop the gap the pause left, so nothing jumps on the first frame back.
      lastFrameTime = 0;
      frame = requestAnimationFrame(render);
    },
  };
}

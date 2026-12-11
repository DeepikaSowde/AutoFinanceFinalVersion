// The sign-in page illustration, drawn from separate layers so each can move on
// its own: skyline, growth bars and arrow (SVG), then the building, loan board,
// coins, motorcycle, auto rickshaw and car (cut-outs in public/login/).
// Everything is placed on the artwork's own grid, so it scales as one picture.

import './LoginHero.css';

const VIEW = { x: 140, y: 170, w: 1430, h: 580 };

// [left, top, width, height] of each cut-out on that grid, back to front.
const LAYERS = [
  ['building', 566, 221, 593, 400],
  ['board', 294, 338, 253, 339],
  ['coins', 155, 556, 195, 127],
  ['bike', 424, 510, 298, 216],
  ['auto', 1147, 484, 239, 220],
  ['car', 636, 499, 542, 240],
];
// Soft ground shadows: [centre x, centre y, width, height].
const SHADOWS = [
  [252, 682, 230, 20],
  [572, 708, 290, 26],
  [1262, 699, 240, 26],
  [905, 722, 560, 36],
];
// Growth bars: [x, top]; they all stand on y = 650.
const BARS = [[1132, 450], [1192, 420], [1256, 342], [1322, 302], [1388, 262], [1452, 368], [1514, 452]];
const SKYLINE = [
  [150, 520, 34], [190, 465, 30], [226, 545, 40], [268, 440, 26], [300, 500, 34],
  [338, 560, 40], [470, 430, 30], [505, 360, 22], [532, 470, 34], [572, 410, 28],
  [606, 520, 30], [1190, 540, 40], [1480, 560, 36], [1522, 500, 28],
];

const place = (left, top, width, height) => ({
  left: `${((left - VIEW.x) / VIEW.w) * 100}%`,
  top: `${((top - VIEW.y) / VIEW.h) * 100}%`,
  width: `${(width / VIEW.w) * 100}%`,
  height: `${(height / VIEW.h) * 100}%`,
});

const LoginHero = () => (
  <div
    className="login-hero"
    role="img"
    aria-label="A modern building with a car, a motorcycle, an auto rickshaw, gold coins and an approved loan"
    style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}
  >
    <svg className="login-hero__back" viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
      <defs>
        <linearGradient id="heroBar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#a7f3d0" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id="heroSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5eb8a2" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#5eb8a2" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="heroArrow" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#009B67" />
        </linearGradient>
      </defs>
      {SKYLINE.map(([x, y, w]) => (
        <rect key={x} x={x} y={y} width={w} height={650 - y} rx="3" fill="url(#heroSky)" />
      ))}
      {BARS.map(([x, y], i) => (
        <rect
          key={x}
          className="login-hero__bar"
          style={{ animationDelay: `${0.15 + i * 0.12}s, ${2 + i * 0.35}s` }}
          x={x}
          y={y}
          width="40"
          height={650 - y}
          rx="3"
          fill="url(#heroBar)"
        />
      ))}
      <path
        className="login-hero__line"
        d="M1108 372 C1200 346 1262 306 1318 222"
        pathLength="1"
        fill="none"
        stroke="url(#heroArrow)"
        strokeWidth="20"
        strokeLinecap="round"
      />
      <path className="login-hero__head" d="M1346 180 L1346 254 L1319 238 L1281 224 Z" fill="#009B67" />
    </svg>

    {SHADOWS.map(([x, y, w, h]) => (
      <span key={x} className="login-hero__shadow" style={place(x - w / 2, y - h / 2, w, h)} />
    ))}

    {LAYERS.map(([name, ...box]) => (
      <div key={name} className={`login-hero__item login-hero__item--${name}`} style={place(...box)}>
        <img src={`/login/${name}.webp`} alt="" draggable="false" />
      </div>
    ))}
  </div>
);

export default LoginHero;

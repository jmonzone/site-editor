/**
 * The name-with-callouts block's chart look: faint drafting lines over its photo (a globe round the name with a
 * compass's ticks, and perspective lines), and a thin frame with small registration marks on its corners. All
 * decoration, hidden from screen readers.
 *
 * The lines are drawn on a 5:3 picture that covers the screen from its middle, as the photo under them does, so over
 * a 5:3 photo they keep their places on it at any size. Their middle is the name's: the circle rings it inside the
 * links, and the perspective lines keep below the links.
 */

const W = 1500;
const H = 900;
const CX = W / 2;
const CY = H / 2;
/** The circle round the name, inside the links over and under it. */
const RADIUS = 300;
/** Where the perspective lines meet, on their horizon, under the links. */
const VANISH = [520, 720] as const;
/** How far along the horizon the meeting point can follow the pointer (ChartPointer), keeping the rays under the links. */
export const VANISH_RANGE = [200, 1300] as const;
/** The perspective lines' far ends, past the edges: three to the left, two to the right, all under the links. */
const RAYS = [
  [-40, 610],
  [-40, 820],
  [260, 940],
  [900, 940],
  [1540, 900],
] as const;
/** The globe's lines inside the circle: its parallels this far over and under the middle, its meridians this wide. */
const PARALLEL = 150;
const MERIDIAN = 150;

const round = (n: number) => Math.round(n * 10) / 10;

/** Short ticks out from the circle every 10°, longer every 30°, as round a compass. */
export const TICKS = Array.from({ length: 36 }, (_, i) => i * 10)
  .map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const out = RADIUS + (degrees % 30 === 0 ? 14 : 7);
    return `M${round(CX + RADIUS * cos)} ${round(CY + RADIUS * sin)}L${round(CX + out * cos)} ${round(CY + out * sin)}`;
  })
  .join("");

/**
 * Animated, the globe turns: its meridians, 60° apart, rest at these angles from facing the viewer (so the still
 * drawing, and a Figma copy, shows them there), and the turning starts from them.
 */
export const TURNING = [15, 75, 135] as const;

/** How wide a meridian at that angle looks: its ellipse's horizontal radius. */
export const meridianWidth = (degrees: number) => round(RADIUS * Math.abs(Math.cos((degrees * Math.PI) / 180)));

/** The horizon, and the perspective lines meeting on it at `x`. */
export const goldPath = (x: number = VANISH[0]) => {
  const [vx, vy] = [round(x), VANISH[1]];
  return `M0 ${vy}H${W}${RAYS.map(([ex, ey]) => `M${vx} ${vy}L${ex} ${ey}`).join("")}`;
};

/** The picture's size and the globe's middle and radius, for ChartPointer. */
export const CHART = { width: W, height: H, cx: CX, cy: CY, radius: RADIUS, vanish: VANISH[0] } as const;

/**
 * Where a point is from the globe's middle, as a plotting cursor reads it: its bearing, clockwise from north (up),
 * and its distance in the globe's radii, e.g. "042° · 1.35".
 */
export function plotReadout(x: number, y: number): string {
  const bearing = Math.round((Math.atan2(x - CX, CY - y) * 180) / Math.PI + 360) % 360;
  const distance = Math.hypot(x - CX, y - CY) / RADIUS;
  return `${String(bearing).padStart(3, "0")}° · ${distance.toFixed(2)}`;
}

/**
 * Interactive, a place on the globe for each callout, on its link's side: over the name for the top links and under
 * it for the bottom ones (at ±42°, clear of it), a quarter of the way round from each other. Pointing at a link, or
 * tabbing to it, turns the globe until its place faces the viewer (ChartPointer).
 */
export const PLACES = [
  { at: "top-left", lat: 42, lon: -45 },
  { at: "bottom-left", lat: -42, lon: -135 },
  { at: "top-right", lat: 42, lon: 45 },
  { at: "bottom-right", lat: -42, lon: 135 },
] as const;

/**
 * Where a place shows on the globe turned `turn` degrees (as the meridians are: the front moves right as it grows),
 * and whether it's on the side facing the viewer.
 */
export function onGlobe(lat: number, lon: number, turn: number) {
  const [phi, lambda] = [lat, lon + turn].map((degrees) => (degrees * Math.PI) / 180) as [number, number];
  return { x: round(CX + RADIUS * Math.cos(phi) * Math.sin(lambda)), y: round(CY - RADIUS * Math.sin(phi)), front: Math.cos(lambda) >= -1e-9 };
}

/** The turn that brings a place at `lon` round to face the viewer, the shorter way from `turn`: how far to go. */
export const turnToFace = (lon: number, turn: number) => ((((-lon - turn) % 360) + 540) % 360) - 180;

/**
 * The lines. Animated (`motion`), each is drawn as one length (pathLength 1) for blocks.css to draw it in. When the
 * globe can turn (animated, or turned by dragging), it has three meridians to turn; interactive, it has the callouts'
 * places (`places`), each a dot in a ring, with room for its link's name while it's pointed at.
 */
export function ChartLines({ motion = false, turning = motion, places = false }: { motion?: boolean; turning?: boolean; places?: boolean }) {
  const chord = round(Math.sqrt(RADIUS ** 2 - PARALLEL ** 2));
  const drawn = motion ? { pathLength: 1 } : {};
  return (
    <svg className="t-callouts-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <path className="t-chart-gold" d={goldPath()} {...drawn} />
      <g className="t-chart-faint">
        <path className="t-chart-parallels" d={`M${CX - chord} ${CY - PARALLEL}H${CX + chord}M${CX - chord} ${CY + PARALLEL}H${CX + chord}`} {...drawn} />
        {turning ? (
          TURNING.map((degrees, index) => <ellipse key={degrees} className="t-chart-meridian" data-turn={index} cx={CX} cy={CY} rx={meridianWidth(degrees)} ry={RADIUS} {...drawn} />)
        ) : (
          <ellipse className="t-chart-meridian" cx={CX} cy={CY} rx={MERIDIAN} ry={RADIUS} />
        )}
      </g>
      <circle className="t-chart-circle" cx={CX} cy={CY} r={RADIUS} {...drawn} />
      <path className="t-chart-ticks" d={TICKS} {...drawn} />
      {places && (
        <g className="t-chart-places">
          {PLACES.map(({ at, lat, lon }) => {
            const { x, y, front } = onGlobe(lat, lon, 0);
            return (
              <g key={at} className="t-chart-place" data-at={at} data-back={front ? undefined : ""}>
                <circle className="t-chart-place-ring" cx={x} cy={y} r="9" />
                <circle className="t-chart-place-dot" cx={x} cy={y} r="3" />
                <text className="t-chart-place-name" x={x + 18} y={y} dy="0.35em" />
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}

const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;

/** A thin frame round the screen, and on its corners a crosshair in a small circle. */
export function ChartMarks() {
  return (
    <>
      <span className="t-chart-frame" aria-hidden="true" />
      {CORNERS.map((at) => (
        <svg key={at} className="t-chart-mark" data-at={at} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="5" />
          <path d="M12 0V24M0 12H24" />
        </svg>
      ))}
    </>
  );
}

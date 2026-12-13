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
const radians = (degrees: number) => (degrees * Math.PI) / 180;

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

/**
 * How a meridian at that angle looks with the globe tipped back `tilt` degrees (as onGlobe tips it, north kept up):
 * its ellipse's narrow radius (`rx`; the wide one is the globe's) and how far that's turned clockwise from across
 * (`turned`, -90 to 90). Untipped, upright, as wide as meridianWidth has it; tipped all the way, a line through the middle.
 */
export function meridianShape(degrees: number, tilt = 0) {
  const [delta, tau] = [radians(degrees), radians(tilt)];
  // Its plane's normal, tipped with the globe (x right, y up, z towards the viewer): the ellipse is narrowest along it.
  const [nx, ny, nz] = [Math.sin(delta), Math.cos(delta) * Math.sin(tau), Math.cos(delta) * Math.cos(tau)];
  const turned = round((((((Math.atan2(-ny, nx) * 180) / Math.PI + 90) % 180) + 180) % 180) - 90);
  return { rx: round(RADIUS * Math.abs(nz)), turned: turned === 0 ? 0 : turned };
}

/**
 * The two parallels, PARALLEL over and under the middle as the globe rests: straight across it, as seen edge on, or
 * with the globe tipped back `tilt` degrees (as onGlobe tips it), the rings they are, flattened, nearer each other.
 */
export function parallelsPath(tilt = 0) {
  const tau = radians(tilt);
  const rx = round(Math.sqrt(RADIUS ** 2 - PARALLEL ** 2));
  const ry = round(rx * Math.abs(Math.sin(tau)));
  return [CY - PARALLEL * Math.cos(tau), CY + PARALLEL * Math.cos(tau)]
    .map((y) => {
      const [left, right, cy] = [round(CX - rx), round(CX + rx), round(y)];
      return ry ? `M${left} ${cy}A${rx} ${ry} 0 1 0 ${right} ${cy}A${rx} ${ry} 0 1 0 ${left} ${cy}` : `M${left} ${cy}H${right}`;
    })
    .join("");
}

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
 * Where a place shows on the globe turned `turn` degrees (as the meridians are: the front moves right as it grows)
 * and then tipped back `tilt` degrees (its top away from the viewer, its middle line still upright: north kept up),
 * and whether it's on the side facing the viewer.
 */
export function onGlobe(lat: number, lon: number, turn: number, tilt = 0) {
  const [phi, lambda, tau] = [radians(lat), radians(lon + turn), radians(tilt)];
  const [x, y, z] = [Math.cos(phi) * Math.sin(lambda), Math.sin(phi), Math.cos(phi) * Math.cos(lambda)];
  return { x: round(CX + RADIUS * x), y: round(CY - RADIUS * (y * Math.cos(tau) + z * Math.sin(tau))), front: z * Math.cos(tau) - y * Math.sin(tau) >= -1e-9 };
}

/**
 * Scrolled through to the sections, the spot each section's place is brought to: on the globe's middle line, this
 * many degrees up it, where the top links' places face the viewer.
 */
export const SPOT = 42;

/** How far the globe tips back (forward if less than 0) to bring a place at `lat`, turned to face the viewer, to the spot. */
export const tiltToSpot = (lat: number) => SPOT - lat;

/** The turn that brings a place at `lon` round to face the viewer, the shorter way from `turn`: how far to go. */
export const turnToFace = (lon: number, turn: number) => ((((-lon - turn) % 360) + 540) % 360) - 180;

/** Eased in and out: slow off one stop, slow onto the next. */
const settle = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Scrolled through (Callouts `scroll`), the globe's turn `through` its stops: 0 at the top, where it was (`from`),
 * and at stop k (from 1) facing the place of the kth link (at `lons[k - 1]`), easing the shorter way from each to the
 * next, so it lingers at each. Still (for visitors who ask for less motion), straight to the nearest stop.
 */
export function scrollTurn(through: number, from: number, lons: readonly number[], still = false): number {
  return byStops(
    through,
    from,
    lons.map((lon) => -lon),
    (end, start) => turnToFace(-end, start),
    still,
  );
}

/**
 * Scrolled through to the sections, how far the globe's tipped `through` its stops, as scrollTurn turns it: not at
 * the top, and at stop k tipped to bring the kth link's place (at `lats[k - 1]`) to the spot, easing from each to the
 * next as it turns.
 */
export function scrollTilt(through: number, lats: readonly number[], still = false): number {
  return byStops(through, 0, lats.map(tiltToSpot), (end, start) => end - start, still);
}

/** `through` the stops, `from` at the top and `ends[k - 1]` at stop k, easing `by` (end, start) from each to the next. */
function byStops(through: number, from: number, ends: readonly number[], by: (end: number, start: number) => number, still: boolean): number {
  const stops = ends.length;
  if (!stops || through <= 0) return from;
  const at = Math.min(Math.floor(through), stops);
  const start = at === 0 ? from : ends[at - 1]!;
  if (at === stops) return start;
  const t = through - at;
  return start + by(ends[at]!, start) * (still ? (t < 0.5 ? 0 : 1) : settle(t));
}

/**
 * How much of stop `stop`'s card shows `through` the stops (as scrollTurn): all of it near its stop, fading out to
 * none halfway to the next. Still, all or nothing: the nearest stop's.
 */
export function cardShown(through: number, stop: number, still = false): number {
  if (still) return Math.round(through) === stop ? 1 : 0;
  return Math.min(1, Math.max(0, 1 - (Math.abs(through - stop) - 0.2) / 0.3));
}

/**
 * A section's drawing `drawn` (0 to 1) of the way, as the cartography's lines are drawn: a plotting line drawn across
 * the screen where its top shows (`across`), then sweeping down to where its bottom does (`down`, eased), uncovering
 * it, then fading (`line`). Drawn out, all of it backwards.
 */
export function plotted(drawn: number) {
  const part = (from: number, length: number) => Math.min(1, Math.max(0, (drawn - from) / length));
  return { across: part(0, 0.15), down: settle(part(0.15, 0.35)), line: 1 - part(0.5, 0.1) };
}

/**
 * How far the line from a section's heading to its place on the globe is drawn, its drawing `drawn` (0 to 1) of the
 * way: out from the heading once it's written, reaching the place as the section's drawn in full; drawn out, back in.
 */
export const leaderDrawn = (drawn: number) => settle(Math.min(1, Math.max(0, (drawn - 0.5) / 0.4)));

/**
 * How much of the `index`th of a section's `count` parts (its headings, paragraphs, items…) is written in, left to
 * right, its drawing `drawn` of the way: one after another as the line uncovers them, each over 30% of it, eased out,
 * the last done as it's drawn in full; drawn out, the last first.
 */
export function partDrawn(drawn: number, index: number, count: number): number {
  const start = 0.3 + (count > 1 ? (index / (count - 1)) * 0.4 : 0);
  const t = Math.min(1, Math.max(0, (drawn - start) / 0.3));
  return 1 - (1 - t) ** 3;
}

/**
 * The lines. Animated (`motion`), each is drawn as one length (pathLength 1) for blocks.css to draw it in. When the
 * globe can turn (animated, or turned by dragging), it has three meridians to turn; interactive, it has the callouts'
 * places (`places`), each a dot in a ring, with room for its link's name while it's pointed at.
 */
export function ChartLines({ motion = false, turning = motion, places = false }: { motion?: boolean; turning?: boolean; places?: boolean }) {
  const drawn = motion ? { pathLength: 1 } : {};
  return (
    <svg className="t-callouts-chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <path className="t-chart-gold" d={goldPath()} {...drawn} />
      <g className="t-chart-faint">
        <path className="t-chart-parallels" d={parallelsPath()} {...drawn} />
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

// Draws the person. Poses live in stretches.js; this file turns them into shapes on a 900 x 600 stage with the floor at y=497.

// The drawing's colors. The page's own colors are at the top of style.css.
const C = {
  bg: "#e6ebff",
  mat: "#5f78e6",
  matEdge: "#4159c4",
  skin: "#eab08f",
  skinFar: "#d3916f",
  neck: "#dd9f7d",
  top: "#3a51c6",
  sleeve: "#4560dc",
  topFar: "#2b3d9c",
  shorts: "#1f2a63",
  shortsFar: "#161e4b",
  hair: "#3a2822",
  shoe: "#fff",
  shoeFar: "#d3daf6",
  sole: "#ff8a5c",
  soleFar: "#d97452",
  hot: "#ff5a36",
  wall: "#c5cff6",
  wallEdge: "#a9b7ee",
};
// The line that shows what is in front of what, in a deeper shade of each colour. A part's shapes are first drawn a little fatter in that shade,
// so the arm, leg or head gets one edge all round and none at its own joints.
const EDGE = {
  [C.skin]: "#b06c4a",
  [C.skinFar]: "#a3603f",
  [C.neck]: "#b06c4a",
  [C.top]: "#25378f",
  [C.sleeve]: "#25378f",
  [C.topFar]: "#1d2c78",
  [C.shorts]: "#0d143a",
  [C.shortsFar]: "#0d143a",
  [C.hair]: "#1f1410",
  [C.shoe]: "#8f9ccf",
  [C.shoeFar]: "#8f9ccf",
  [C.sole]: "#c4552c",
  [C.soleFar]: "#a9502f",
};
const LEN = { back: 136, neck: 67, thigh: 117, shin: 108, upper: 80, fore: 66 };
const solve = (() => {
  const R = Math.PI / 180,
    go = (p, a, l) => [p[0] + Math.cos(a * R) * l, p[1] + Math.sin(a * R) * l];
  const ik = (a, b, A, B, k) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 0.01,
      d = Math.max(Math.abs(A - B) + 0.01, Math.min(A + B - 0.01, l)),
      x = (d * d + A * A - B * B) / (2 * d),
      h = Math.sqrt(Math.max(0, A * A - x * x)) * k,
      u = dx / l,
      v = dy / l;
    return [
      [a[0] + u * x + v * h, a[1] + v * x - u * h],
      [a[0] + u * d, a[1] + v * d],
    ];
  };
  return (p) => {
    const q = { ...p },
      fr = p.view === "front",
      sw = p.sw ?? 1;
    q.hip = p.hip.length > 2 ? go(p.hip, p.hip[2], LEN.thigh) : p.hip;
    q.sh = go(q.hip, p.back, LEN.back * (p.tl ?? 1));
    q.head = go(q.sh, p.neck, LEN.neck * (p.nl ?? 1));
    q.tilt = p.neck + (fr ? 90 : 82) + (p.nod || 0);
    const c = Math.cos(p.back * R),
      s = Math.sin(p.back * R),
      w = p.wide ?? 1;
    for (const [n, sd] of [
      ["near", -1],
      ["far", 1],
    ]) {
      const i = p[n],
        o = { ...i };
      q[n] = o;
      o.hip = fr ? [q.hip[0] - s * 18 * sd * w, q.hip[1] + c * 18 * sd * w] : q.hip;
      o.sh = fr
        ? [q.sh[0] - s * 40 * sd * sw - c * 11, q.sh[1] + c * 40 * sd * sw - s * 11]
        : n === "far" && p.farSh
          ? [q.sh[0] + p.farSh[0], q.sh[1] + p.farSh[1]]
          : q.sh;
      if (i.knee) o.ankle = i.a || go(i.knee, i.s, LEN.shin);
      else if (i.a) [o.knee, o.ankle] = ik(o.hip, i.a, LEN.thigh, LEN.shin, i.k ?? 1);
      else {
        o.knee = go(o.hip, i.t, LEN.thigh);
        o.ankle = go(o.knee, i.s, LEN.shin);
      }
      if (i.foot) {
        const [a, k] = i.foot,
          f = (x, y) => [
            o.ankle[0] + Math.cos(a * R) * x - Math.sin(a * R) * y * k,
            o.ankle[1] + Math.sin(a * R) * x + Math.cos(a * R) * y * k,
          ];
        o.heel = f(-6, 11);
        o.toe = f(48, 13);
        o.tuck = i.foot[2];
      }
    }
    q.at = (v) => {
      if (typeof v[0] === "number") return v;
      const j = v[0].split(".").reduce((o, k) => o?.[k], q);
      if (Array.isArray(j)) return [j[0] + v[1], j[1] + v[2]];
      const [a, b] = q.bone(v[0]),
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        x = (b[0] - a[0]) / l,
        y = (b[1] - a[1]) / l,
        o = v[2] || 0;
      return [a[0] + (b[0] - a[0]) * v[1] - y * o, a[1] + (b[1] - a[1]) * v[1] + x * o];
    };
    q.bone = (b) => {
      if (b === "torso") return [q.hip, q.sh];
      if (b === "neck") return [q.sh, q.head];
      const [s, n] = b.split("."),
        l = q[s];
      return {
        thigh: [l.hip, l.knee],
        shin: [l.knee, l.ankle],
        upper: [l.sh, l.elbow],
        fore: [l.elbow, l.hand],
        sole: [l.heel, l.toe],
      }[n];
    };
    for (const n of p.armOrder || ["near", "far"]) {
      const i = { ...p[n] },
        o = q[n];
      if (i.lift) o.sh = [o.sh[0], o.sh[1] - i.lift];
      if (i.elbow) {
        o.elbow = i.elbow;
        o.hand = q.at(i.h);
      } else if (i.h)
        [o.elbow, o.hand] = ik(o.sh, q.at(i.h), LEN.upper * (i.ul ?? 1), LEN.fore * (i.fl ?? 1), i.ek || -1);
      else {
        o.elbow = go(o.sh, i.u, LEN.upper * (i.ul ?? 1));
        o.hand = go(o.elbow, i.f, LEN.fore * (i.fl ?? 1));
      }
      if (i.tip !== undefined) o.tip = go(o.hand, i.tip, i.fingers ?? 31);
    }
    return q;
  };
})();
const drawFigure = (() => {
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
    n = (x) => x.toFixed(2);
  // Every shape is [tag, attributes], always in the same order, so an animation only moves shapes that already exist.
  const path = (fill, d, more) => ["path", { fill, d, ...more }];
  // Local axes from a to b: along (0..1 of the length) and across (pixels, + is to the right of travel).
  const axes = (a, b) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    return (t, o) => [a[0] + dx * t - (dy / l) * o, a[1] + dy * t + (dx / l) * o];
  };
  const P = (q) => n(q[0]) + " " + n(q[1]);
  // Smooth closed outline through points.
  const blob = (fill, q, k = 0.5) => {
    const m = q.length,
      g = (i) => q[(i + m) % m];
    let d = "M" + P(q[0]);
    for (let i = 0; i < m; i++) {
      const [a, b, c, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)],
        s = k / 3;
      d +=
        "C" +
        P([b[0] + (c[0] - a[0]) * s, b[1] + (c[1] - a[1]) * s]) +
        " " +
        P([c[0] - (e[0] - b[0]) * s, c[1] - (e[1] - b[1]) * s]) +
        " " +
        P(c);
    }
    return path(fill, d + "Z");
  };
  // Tapered limb with round ends. l and r swell the left and right side, for calves and thighs. flat cuts the far end straight, for hems.
  const limb = (fill, a, ra, b, rb, l = 0, r = 0, flat) => {
    const at = axes(a, b),
      s = (o, t) => P(at(t, o)),
      m = (ra + rb) / 2;
    return path(
      fill,
      `M${s(-ra, 0)}C${s(-ra - l, 0.3)} ${s(-m - l, 0.6)} ${s(-rb, 1)}` +
        (flat ? `L${s(rb, 1)}` : `A${n(rb)} ${n(rb)} 0 0 1 ${s(rb, 1)}`) +
        `C${s(m + r, 0.6)} ${s(ra + r, 0.3)} ${s(ra, 0)}A${n(ra)} ${n(ra)} 0 0 1 ${s(-ra, 0)}Z`,
    );
  };
  // Trainer: a flat sole from heel to toe, with the upper rising to the ankle.
  const shoe = (l, far) => {
    const at = axes(l.heel, l.toe),
      A = l.ankle,
      k = Math.sign((l.toe[0] - l.heel[0]) * (A[1] - l.heel[1]) - (l.toe[1] - l.heel[1]) * (A[0] - l.heel[0])) || 1,
      s = (t, o) => P(at(t, o * k));
    const up = far ? C.shoeFar : C.shoe,
      so = far ? C.soleFar : C.sole;
    // Toes tucked under: heel up, standing on the ball of the foot, toes bent forward along the floor.
    if (l.tuck)
      return [
        path(
          up,
          `M${s(-0.16, -3)}C${s(-0.26, 8)} ${s(-0.2, 18)} ${s(-0.12, 25)}L${s(0.3, 25)}C${s(0.5, 17)} ${s(0.66, 17)} ${s(0.7, 26)}C${s(0.72, 34)} ${s(0.76, 46)} ${s(0.9, 48)}L${s(1.04, 48)}L${s(1.04, 6)}L${s(0.9, -3)}Z`,
        ),
        path(
          so,
          `M${s(-0.17, -2)}L${s(0.86, -2)}C${s(0.98, -1)} ${s(1.03, 3)} ${s(1.03, 12)}L${s(1.03, 46)}C${s(1.05, 50)} ${s(1.14, 49)} ${s(1.14, 44)}L${s(1.14, 10)}C${s(1.14, -3)} ${s(1.04, -8)} ${s(0.88, -8)}L${s(-0.1, -8)}C${s(-0.17, -8)} ${s(-0.18, -5)} ${s(-0.17, -2)}Z`,
        ),
      ];
    return [
      path(
        up,
        `M${s(-0.16, -3)}C${s(-0.26, 8)} ${s(-0.2, 18)} ${s(-0.12, 25)}L${s(0.3, 25)}C${s(0.42, 15)} ${s(0.72, 13)} ${s(0.98, 9)}C${s(1.14, 6)} ${s(1.16, 0)} ${s(1.12, -3)}Z`,
      ),
      path(
        so,
        `M${s(-0.17, -2)}L${s(1.14, -2)}C${s(1.15, -7)} ${s(1.1, -8)} ${s(1.04, -8)}L${s(-0.1, -8)}C${s(-0.17, -8)} ${s(-0.18, -5)} ${s(-0.17, -2)}Z`,
      ),
    ];
  };
  // Trainer seen from the toes.
  const shoeFront = (l, sd) => {
    const transform = `translate(${P(l.ankle)}) rotate(${n(l.toeTurn || 0)}) scale(${sd} 1)`;
    return [
      path(C.shoe, "M-10-6C-14 2-18 9-17 17H17C17 9 13 2 9-6C5-10-6-10-10-6Z", { transform }),
      path(C.sole, "M-18 14H18C19 19 18 21 15 21H-15C-18 21-19 19-18 14Z", { transform }),
    ];
  };
  // Trainer seen from below: the whole sole, for a foot that rests on its top. l.sole is the way the toes point.
  const shoeSole = (l, sd) => {
    const transform = `translate(${P(l.ankle)}) rotate(${n(l.sole)}) scale(1 ${sd})`;
    return [
      path(
        C.shoe,
        "M-13 0C-13-12-2-14 10-12C24-11 34-17 48-17C62-17 70-9 70 1C70 11 61 16 49 15C35 14 24 12 10 12C-2 13-13 11-13 0Z",
        { transform },
      ),
      path(
        C.sole,
        "M-9 0C-9-9-1-10 10-8.5C24-7.5 34-13 48-13C59-13 66-7 66 1C66 8 59 12 49 11C35 10 24 8 10 8.5C-1 9-9 8-9 0Z",
        { transform },
      ),
      path(EDGE[C.sole], "M36-10L38 9L41 9L39-10.5ZM45-11.5L47 10L50 10L48-11.5ZM0-7L1 7L4 7L3-7Z", { transform }),
    ];
  };
  const rim = (list) => [
    ...list
      .filter(([, a]) => !a.opacity)
      .map(([g, a]) => [
        g,
        { ...a, fill: EDGE[a.fill], stroke: EDGE[a.fill], "stroke-width": 5, "stroke-linejoin": "round" },
      ]),
    ...list,
  ];
  const leg = (l, far, f, front, sd, part) => {
    const dim = far && !front,
      s = dim ? C.skinFar : C.skin,
      c = dim ? C.shortsFar : C.shorts,
      b = front ? 0 : f * 6;
    const lower = [
        limb(s, l.knee, 16.5, l.ankle, 8.5, front ? 4 : b > 0 ? 0 : 8, front ? 4 : b > 0 ? 8 : 0),
        ...(l.sole !== undefined ? shoeSole(l, sd) : l.heel ? shoe(l, dim) : shoeFront(l, sd)),
      ],
      upper = [limb(s, l.hip, 27, l.knee, 16.5, 2, 2), limb(c, l.hip, 30, mix(l.hip, l.knee, 0.58), 25, 2, 2, 1)];
    if (part) return rim(part === "thigh" ? upper : lower);
    return rim(l.shinTop ? [...upper, ...lower] : [...lower, ...upper]);
  };
  // A mitten: a flat palm from the wrist running into long fingers, and a thumb. With no tip given, the hand carries on straight from the forearm.
  const hand = (fill, l, side, shown) => {
    const e =
        l.tip || axes(l.elbow, l.hand)(1 + 27 / (Math.hypot(l.hand[0] - l.elbow[0], l.hand[1] - l.elbow[1]) || 1), 0),
      at = axes(l.hand, e),
      k = (l.thumb ?? shown) * side;
    return [
      blob(fill, [
        at(-0.12, -6),
        at(0.2, -7.6),
        at(0.55, -7),
        at(1.06, -4.6),
        at(1.27, 0),
        at(1.06, 4.6),
        at(0.55, 7),
        at(0.2, 7.6),
        at(-0.12, 6),
      ]),
      limb(fill, at(0.1, -3 * k), 4.4, at(0.66, -13.5 * k), 2.9),
    ];
  };
  const arm = (l, far, front, flat) => {
    const dim = far && !front,
      s = dim ? C.skinFar : C.skin;
    return rim([
      limb(s, l.sh, 13, l.elbow, 10, 1, 1),
      limb(s, l.elbow, 10, l.hand, 6.2, 2, 2),
      ...hand(s, l, far && front ? -1 : 1, flat || l.tip || l.h ? 0 : 1),
      limb(dim ? C.topFar : C.sleeve, l.sh, 17, mix(l.sh, l.elbow, 0.5), 14.5, 1, 1, 1),
    ]);
  };
  // farHook in a pose's order draws the forearm and hand again, on top: for an arm that hooks round the other one, upper arm behind it and forearm in front.
  const hook = (l, far, front) => {
    const m = arm(l, far, front),
      n = m.length / 2,
      part = m.slice(n + 1, n * 2 - 1); // the shapes come as edges, then fills: upper arm, forearm, hand, thumb, sleeve
    return [...rim(part), limb(part[0][1].fill, mix(l.sh, l.elbow, 0.82), 10.2, l.elbow, 9.6)];
  };
  const head = (p) => {
    const h = mix(p.sh, p.head, 0.9),
      transform = `translate(${P(h)}) rotate(${n(p.tilt || 0)}) scale(1.08 1.08)`;
    return [
      path(
        C.skin,
        "M-22-4C-22-26-8-33 3-33C17-33 25-23 25-11C25-7 25-5 26-3C27.5 0 29 3 28.5 5C28 7 26 7 25.5 8.5C26 11 25 12 25 14C25 21 21 27 13 27C5 27-3 22-8 15C-16 12-22 6-22-4Z",
        { transform },
      ),
      path(
        C.hair,
        "M-9 17C-20 16-28 5-28-8C-28-27-14-39 4-39C18-39 28-31 27-20C18-19 9-20 3-23C2-16-1-11-5-8C-4 0-6 6-9 17Z",
        { transform },
      ),
      path(C.skin, "M-9-3C-9-8-1-8-1-2C-1 3-4 6-7 5C-9 4-9 1-9-3Z", { transform }),
    ];
  };
  // Head from the front, or from behind with rear (all hair). turn (0..1) brings it round to the profile of the side view; dip (0..1) tips it down. Both outlines have the same number of points, so one flows into the other.
  const FACE = [
      [-22, -10],
      [0, -28],
      [22, -12],
      [23.5, -3],
      [24, 1],
      [23.5, 5],
      [22.5, 10],
      [20, 15],
      [13, 24.5],
      [0, 28.5],
      [-13, 24.5],
      [-21, 13],
      [-24, 0],
    ],
    PROFILE = [
      [-20, -8],
      [0, -32],
      [22, -22],
      [25, -8],
      [30, 4],
      [25.5, 8],
      [25.5, 11.5],
      [25, 16],
      [20.5, 25],
      [11, 27.5],
      [0, 21],
      [-8, 14],
      [-19, 4],
    ],
    CROWN = [
      [-25, 1],
      [-27.5, -18],
      [-17, -35],
      [0, -39],
      [17, -35],
      [27.5, -18],
      [25, 1],
      [22, -8],
      [18.5, -15.5],
      [8, -20.5],
      [-8, -20.5],
      [-18.5, -15.5],
      [-22, -8],
    ],
    NAPE = [...CROWN.slice(0, 7), [20, 14], [13, 19], [5, 21], [-5, 21], [-13, 19], [-20, 14]],
    CROWNSIDE = [
      [-10, 17],
      [-27, 2],
      [-26, -24],
      [0, -39],
      [18, -36],
      [27.5, -24],
      [26.5, -19],
      [20, -20],
      [12, -21],
      [3, -22.5],
      [1, -15],
      [-4, -8],
      [-5, 2],
    ];
  const headFront = (p) => {
    const h = mix(p.sh, p.head, 0.9),
      r = p.turn || 0,
      d = p.dip || 0,
      transform = `translate(${P(h)}) rotate(${n(p.tilt)}) scale(1.08)`,
      to = (A, B) => A.map((a, i) => mix(a, B[i], r));
    const skin = to(FACE, PROFILE).map(([x, y], i) => [x, y - (i > 7 && i < 11 ? d * 4 : 0)]),
      hair = to(p.rear ? NAPE : CROWN, CROWNSIDE).map(([x, y], i) => [x, y + (i > 6 ? d * (i > 11 ? 5 : 11) : 0)]);
    // The ear on the near side slides across the head; the other one goes behind the face.
    const near = mix([-23, 0], [-5, -2], r),
      far = mix([23, 0], [17, 0], r);
    return [
      path(
        C.hair,
        `M${n(-25 + r)} 2C-30-20-22-39 0-39C22-39 30-20 ${n(25 - r * 22)} 2C${n(22 - r * 24)} 10-22 ${n(10 + r * 7)} ${n(-25 + r)} 2Z`,
        { transform },
      ),
      path(C.skin, "M0-8C6-9 7-2 5 3C3 8 0 8-2 6Z", {
        transform: transform + ` translate(${P(far)}) scale(${n(1 - r * 0.95)} 1)`,
      }),
      ["path", { ...blob(C.skin, skin)[1], transform }],
      ["path", { ...blob(C.hair, hair)[1], transform }],
      path(C.skin, "M0-8C6-9 7-2 5 3C3 8 0 8-2 6Z", {
        transform: transform + ` translate(${P(near)}) scale(${n(-1 + r * 0.1)} 1)`,
      }),
      path(C.neck, "M-2-4C-4 3-5 7-4 9C-2 11 3 11 4 9C5 7 3 3 2-4Z", {
        transform: transform + ` translate(${n(r * 22)} ${n(d * 7)})`,
        opacity: n(p.rear ? 0 : Math.max(0, 1 - r * 1.6)),
      }),
    ];
  };
  // Head from behind: hair, ears and the nape.
  const headBack = (p) => {
    const transform = `translate(${P(mix(p.sh, p.head, 0.9))}) rotate(${n(p.tilt)}) scale(1.08)`;
    return [
      path(C.skin, "M-22-6C-29-9-30 6-22 9H22C30 6 29-9 22-6Z", { transform }),
      path(C.skin, "M-20 4C-18 20-12 27-10 30H10C12 27 18 20 20 4Z", { transform }),
      path(C.hair, "M-24 2C-30-22-20-39 0-39C20-39 30-22 24 2C22 14 14 20 0 20C-14 20-22 14-24 2Z", { transform }),
    ];
  };
  const box = (fill, x, y, w, h, rx = 0) => ["rect", { fill, x, y, width: w, height: h, rx }];
  const scenes = {
    wall: (x) => [box(C.wall, x, -900, 1400, 1397), box(C.wallEdge, x, -900, 8, 1397)],
    wallLeft: (x) => [box(C.wall, x - 1400, -900, 1400, 1397), box(C.wallEdge, x - 8, -900, 8, 1397)],
    door: (w) => [
      box(C.wall, -900, -900, 1350 - w, 1397),
      box(C.wall, 450 + w, -900, 1400, 1397),
      box(C.wallEdge, 450 - w - 14, -900, 14, 1397),
      box(C.wallEdge, 450 + w, -900, 14, 1397),
    ],
  };
  return (p, t = 1) => {
    const m = p.mid ?? 450,
      front = p.view === "front",
      { hip, sh } = p,
      at = axes(hip, sh),
      L = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]),
      nx = -(sh[1] - hip[1]) / L,
      ny = (sh[0] - hip[0]) / L,
      bend = front ? 0 : p.bend || 0;
    const s = (h, o) => {
      const q = at(h, o),
        k = 4 * h * (1 - h) * bend;
      return [q[0] + nx * k, q[1] + ny * k];
    };
    const arrow = (out) => {
      if (p.push) {
        const [j, dx, dy, a] = p.push,
          o = p.at([j, dx, dy]),
          st = {
            stroke: C.hot,
            opacity: n(p.arrow ?? 1),
            "stroke-width": 9,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
          };
        out.push(
          path("none", "M0 0H72m-20-17l20 17l-20 17", { ...st, transform: `translate(${P(o)}) rotate(${n(a)})` }),
        );
      }
      return out;
    };
    const out = [["rect", { x: -900, y: -900, width: 2700, height: 2400, fill: C.bg }]];
    if (p.scene && p.scene[0] !== "above") out.push(...scenes[p.scene[0]](p.scene[1]));
    if (p.scene && p.scene[0] === "above")
      out.push(
        box(C.matEdge, p.scene[1], p.scene[2] + 7, p.scene[3], p.scene[4], 22),
        box(C.mat, p.scene[1], p.scene[2], p.scene[3], p.scene[4], 22),
      );
    else
      out.push(
        path(C.mat, `M${m - 276} 497h552a9 9 0 0 1 0 18h-552a9 9 0 0 1 0-18Z`),
        path(C.matEdge, `M${m - 284} 509h568a9 9 0 0 1-8 6h-552a9 9 0 0 1-8-6Z`),
      );
    const feel = (on) =>
      (p.feel || [])
        .filter(
          (f) => front || (!p.feelOver && /^far.(thigh|shin|sole)/.test(f[0]) ? "far" : /upper|fore/.test(f[0])) === on,
        )
        .flatMap(([b, h, o, rx, ry]) => {
          const [A, B] = p.bone(b),
            c = b === "torso" ? s(h, o) : p.at([b, h, o]),
            transform = `translate(${P(c)}) rotate(${n((Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI)})`,
            v = 0.15 + 0.85 * t;
          return [
            ["ellipse", { rx: rx + 9, ry: ry + 9, fill: C.hot, opacity: n(v * 0.35), transform }],
            ["ellipse", { rx, ry, fill: C.hot, opacity: n(v), transform }],
          ];
        });
    if (front) {
      const flat = p.scene?.[0] === "above";
      const neck = limb(C.neck, s(0.98, 0), 17, mix(p.sh, p.head, 0.75), 14.5),
        w = p.wide ?? 1,
        z = p.sw ?? 1,
        torso = blob(C.top, [
          s(-0.09, -27 * w),
          s(-0.06, -41 * w),
          s(0.28, -35),
          s(0.62, (-41 * (1 + z)) / 2),
          s(0.86, -52 * z),
          s(0.98, -41 * z),
          s(1.06, -17),
          s(1.06, 17),
          s(0.98, 41 * z),
          s(0.86, 52 * z),
          s(0.62, (41 * (1 + z)) / 2),
          s(0.28, 35),
          s(-0.06, 41 * w),
          s(-0.09, 27 * w),
        ]);
      const legOf = (k, part) => leg(p[k], k === "far", 1, 1, k === "far" ? -1 : 1, part),
        legs = (part) => (p.legOrder || ["near", "far"]).flatMap((k) => legOf(k, part));
      const parts = {
        neck: () => rim([neck]),
        torso: () => rim([torso]),
        head: () => rim(p.rear && p.turn === undefined ? headBack(p) : headFront(p)),
        near: () => arm(p.near, 0, 1, flat),
        far: () => arm(p.far, 1, 1, flat),
        farHook: () => hook(p.far, 1, 1),
        legs: () => legs(),
        thighs: () => legs("thigh"),
        nearShin: () => legOf("near", "shin"),
        farShin: () => legOf("far", "shin"),
        feel,
      };
      for (const k of (p.order || "legs neck torso head feel near far").split(" ")) out.push(...parts[k]());
    } else {
      const T = Math.atan2(p.sh[1] - p.hip[1], p.sh[0] - p.hip[0]),
        U = Math.atan2(p.hip[1] - p.near.knee[1], p.hip[0] - p.near.knee[0]);
      let d = ((U - T + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
      // The shirt's hem turns part of the way with the thigh, so it lies flat on the hips.
      const hem = T + (p.legTop ? 0 : Math.sin(d) * 0.4),
        hs = (h, o) => [
          p.hip[0] + Math.cos(hem) * h - Math.sin(hem) * o,
          p.hip[1] + Math.sin(hem) * h + Math.cos(hem) * o,
        ];
      const torso = blob(C.top, [
          hs(-7, -28),
          hs(0, -31),
          s(0.2, -27),
          s(0.42, -24),
          s(0.7, -28),
          s(0.93, -25),
          s(1.08, -14),
          s(1.13, 3),
          s(1.05, 17),
          s(0.8, 30),
          s(0.55, 28),
          s(0.3, 26),
          hs(-1, 30),
          hs(-7, 28),
          hs(-8, 0),
        ]),
        near = leg(p.near, 0, 1);
      out.push(
        ...arm(p.far, 1),
        ...leg(p.far, 1, 1),
        ...feel("far"),
        ...rim([limb(C.neck, s(0.98, 1), 16, mix(p.sh, p.head, 0.75), 12.5)]),
        ...rim(head(p)),
        ...(p.legTop ? [...rim([torso]), ...near] : [...near, ...rim([torso])]),
        ...feel(false),
        ...arm(p.near),
        ...feel(true),
      );
    }
    return arrow(out);
  };
})();
// Draw into an <svg>: build the shapes once, then change only the attributes that moved. The scenery is made of rects and stays put; the person goes in a group that mirror can turn.
const paintFigure = (svg, p, t, mirror = "") => {
  const shapes = drawFigure(p, t),
    NS = "http://www.w3.org/2000/svg";
  if (!svg.shapes) {
    svg.replaceChildren();
    const g = document.createElementNS(NS, "g");
    g.setAttribute("transform", mirror);
    svg.shapes = shapes.map(([tag]) => ({
      el: (tag === "rect" ? svg : g).appendChild(document.createElementNS(NS, tag)),
      was: {},
    }));
    svg.append(g);
  }
  shapes.forEach(([, at], i) => {
    const { el, was } = svg.shapes[i];
    for (const k in at) if (was[k] !== at[k]) el.setAttribute(k, (was[k] = at[k]));
  });
};
// Mix two poses: numbers move, names stay.
const mixPose = (a, b, t) =>
  Array.isArray(a)
    ? a.map((v, i) => mixPose(v, b[i], t))
    : typeof a === "number"
      ? a + (b - a) * t
      : a && typeof a === "object"
        ? Object.fromEntries(Object.keys(a).map((k) => [k, mixPose(a[k], b[k] ?? a[k], t)]))
        : a;
// Everything outside from and to (view, scene, feel ...) is shared by the whole movement. to only lists what changes.
const jointsAt = (P, t) => {
  const { from, to, ...rest } = P,
    join = (a, b) => {
      const o = { ...a };
      for (const k in b)
        o[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) ? join(a[k] || {}, b[k]) : b[k];
      return o;
    };
  P.full ??= join(from, to);
  return solve({ ...rest, ...mixPose(from, P.full, t) });
};
// Zoom so the whole movement fills the picture, from above the head to below the mat.
const viewOf = (P) => {
  if (P.view4) return P.view4;
  let l = 1e9,
    t = 1e9,
    r = -1e9,
    b = 530;
  const add = (q, d) => {
    if (q) {
      l = Math.min(l, q[0] - d);
      r = Math.max(r, q[0] + d);
      t = Math.min(t, q[1] - d);
      if (P.scene?.[0] === "above") b = Math.max(b, q[1] + d);
    }
  };
  if (P.scene?.[0] === "above") {
    b = 0;
    const [, x, y, w, h] = P.scene;
    add([x, y], 16);
    add([x + w, y + h], 24);
  }
  if (P.scene?.[0] === "wallLeft") add([P.scene[1], 400], 34);
  for (const u of [0, 0.25, 0.5, 0.75, 1]) {
    const q = jointsAt(P, u);
    add(q.sh, 44);
    add(q.hip, 38);
    const h = [q.sh[0] + (q.head[0] - q.sh[0]) * 0.9, q.sh[1] + (q.head[1] - q.sh[1]) * 0.9];
    add(h, 52);
    for (const s of [q.near, q.far])
      for (const k of ["knee", "ankle", "heel", "toe", "elbow", "hand", "tip"]) add(s[k], 24);
    if (q.push) {
      const [j, dx, dy, a] = q.push,
        o = q.at([j, dx, dy]);
      add(o, 18);
      add([o[0] + 72 * Math.cos((a * Math.PI) / 180), o[1] + 72 * Math.sin((a * Math.PI) / 180)], 24);
    }
  }
  if (P.view === "front" && P.scene?.[0] !== "above") {
    const w = Math.max(450 - l, r - 450);
    l = 450 - w;
    r = 450 + w;
  } // the same room on both sides, for the other side's turn
  P.mid = (l + r) / 2;
  return (P.view4 = (P.crop || [l, t, r - l, b - t]).map((v) => +v.toFixed(1)).join(" "));
};
const poseAt = (P, t) => {
  viewOf(P);
  return { ...jointsAt(P, t), mid: P.scene?.[0] === "door" ? 450 : P.mid };
};
// The other side: same person, same way round, using the other leg or arm. Seen from the side, the two sides trade places;
// seen from the front or from above, the person is mirrored about their own middle.
const trade = (v) =>
  typeof v === "string"
    ? v.replace(/^(near|far)(?=\.|$)/, (s) => (s === "near" ? "far" : "near"))
    : Array.isArray(v)
      ? v.map(trade)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [trade(k), trade(x)]))
        : v;
const otherOf = (P) => {
  if (P.view === "front")
    return [
      P,
      P.scene?.[0] === "above" ? `translate(0 ${2 * P.from.hip[1]}) scale(1 -1)` : "translate(900 0) scale(-1 1)",
    ];
  if (!P.other) {
    viewOf(P);
    const { full, view4, mid, alt, otherSide, tweak, ...rest } = P;
    P.other = { armOrder: ["far", "near"], ...trade(rest), view4, mid, ...P.otherSide };
    for (const k in P.tweak) for (const s in P.tweak[k]) Object.assign(P.other[k][s], P.tweak[k][s]);
  }
  return [P.other, ""];
};
// One loop, in seconds: ease in, hold still, ease out, rest. Speed and acceleration both start and end at zero.
const LOOP = [2.4, 2, 2.2, 0.6];
const loopAt = (sec) => {
  const [i, h, o, r] = LOOP,
    e = (x) => x * x * x * (x * (6 * x - 15) + 10);
  let s = sec % (i + h + o + r);
  if (s < i) return { t: e(s / i), arrow: Math.min(1, s * 2) };
  s -= i;
  if (s < h) return { t: 1, arrow: Math.max(0, 1 - s * 2) };
  s -= h;
  return { t: s < o ? 1 - e(s / o) : 0, arrow: 0 };
};

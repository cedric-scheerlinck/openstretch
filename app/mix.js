// Which stretches a routine holds.
// Every stretch and the area it counts as, or two when it really stretches both. The areas take turns, so any few in a row cover the whole body.
const TURNS = `
kneeling-hip-flexor Legs/Hips, lying-hamstring Hips/Legs, childs-pose Back, cat-cow Back, doorway-chest Arms, side-neck-tilt Neck,
heel-out-hamstring Legs, downward-dog Legs, lying-figure-four Hips, lying-twist Back/Hips, wall-calf Legs, wrist-flexors Arms, chin-tuck Neck,
butterfly Hips/Legs, standing-quad Legs, puppy-stretch Back, cross-body-shoulder Arms,
pigeon Legs/Hips, neck-turn Neck, deep-squat Hips/Legs, seated-fold Legs, side-bend Back, wrist-extensors Arms,
ninety-ninety Hips, frog Legs/Hips, thread-the-needle Back, overhead-triceps Arms, toes-on-wall Legs, press-up Back,
floor-twist Hips, armpit-look Neck, lunge-hamstring Legs, upper-back-round Back, back-scratch Arms, happy-baby Hips,
side-lunge Legs/Hips, knees-to-chest Back/Hips, look-up Neck, knee-drop-in Hips, straddle-fold Legs, wall-biceps Arms,
side-childs-pose Back, crossed-leg-lean Hips/Back, kneeling-toes Legs, standing-backbend Back, seated-hamstring Legs, kneeling-shin Legs`
  .trim()
  .split(/,\s*/)
  .map((x) => x.split(/[ /]/))
  .map(([id, ...areas]) => [id, areas]);
const AREA = Object.fromEntries(TURNS),
  AREAS = ["Legs", "Hips", "Back", "Arms", "Neck"];
// How long these take in a row, in seconds, with the time to get into each one.
const lengthOf = (list) =>
  list.reduce(
    (sum, s, i) => sum + (i ? moveSecs(list[i - 1], s) : MOVE.up) + s.plan.reduce((n, p) => n + p.secs, 0),
    0,
  );
// Oldest first, meaning gone longest without, by day: first one for every area, then whatever still fits. They play in the usual order.
// So the oldest one of all is always in, and nothing is left out for long. On a first day they are all as old, and TURNS decides.
// all: the ones that may be picked. areas: the ones to cover. minutes: 0 for no limit. done: the day each stretch was last finished.
const mixOf = (all, areas, minutes, done) => {
  if (!minutes) return all;
  const list = TURNS.map(([id]) => all.find((s) => s.id === id))
      .filter(Boolean)
      .sort((a, b) => (done[a.id] || 0) - (done[b.id] || 0)),
    secs = (s) => lengthOf([s]),
    // The shortest one of each area holds its place until its turn comes, so a long stretch can't push an area out.
    short = (a) => list.filter((s) => AREA[s.id].includes(a)).reduce((x, s) => (secs(s) < secs(x) ? s : x)),
    fits = (mix) => lengthOf(all.filter((s) => mix.includes(s))) < (minutes + 0.5) * 60; // so it still rounds to these minutes
  let mix = [],
    open = areas;
  for (const s of list) {
    const rest = open.filter((a) => !AREA[s.id].includes(a));
    if (rest.length < open.length && fits([...mix, s, ...rest.map(short)])) {
      mix.push(s);
      open = rest;
    }
  }
  for (const s of list) if (!mix.includes(s) && fits([...mix, s])) mix.push(s);
  return all.filter((s) => mix.includes(s));
};

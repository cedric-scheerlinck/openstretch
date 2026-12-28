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
// The core: about 5 minutes that is in every routine, so people can learn it by heart. If one is hidden, another of its area takes its place.
const CORE = {
  Floor: ["kneeling-hip-flexor", "downward-dog", "butterfly", "lying-figure-four", "childs-pose", "cat-cow"],
  Standing: [
    "standing-quad",
    "deep-squat",
    "heel-out-hamstring",
    "upper-back-round",
    "doorway-chest",
    "side-neck-tilt",
  ],
  Both: ["kneeling-hip-flexor", "lying-hamstring", "childs-pose", "cat-cow", "doorway-chest", "side-neck-tilt"],
};
// How long these take in a row, in seconds, with the time to get into each one.
const lengthOf = (list) =>
  list.reduce(
    (sum, s, i) => sum + (i ? moveSecs(list[i - 1], s) : MOVE.up) + s.plan.reduce((n, p) => n + p.secs, 0),
    0,
  );
// The core, then each of the stretches gone longest without, by day, that still fits. They play in the usual order.
// all: the ones that may be picked. ids: their core. minutes: 0 for no limit. done: the day each stretch was last finished.
const mixOf = (all, ids, minutes, done) => {
  if (!minutes) return all;
  const list = TURNS.map(([id]) => all.find((s) => s.id === id)).filter(Boolean),
    core = [];
  for (const id of ids) {
    const spare = (s) => AREA[s.id][0] === AREA[id][0] && !ids.includes(s.id) && !core.includes(s),
      s = list.find((s) => s.id === id) || list.find(spare);
    if (s) core.push(s);
  }
  const rest = list.filter((s) => !core.includes(s)).sort((a, b) => (done[a.id] || 0) - (done[b.id] || 0));
  let mix = [];
  for (const s of [...core, ...rest]) {
    const more = all.filter((x) => x === s || mix.includes(x));
    if (core.includes(s) || lengthOf(more) <= minutes * 60) mix = more;
  }
  return mix;
};

// What the timer counts for one stretch. "30": hold for 30 seconds. "5 x3": hold 5 seconds, 3 times. "10 loops": 10 rounds of the drawing.
// "each side" does it all twice, with the drawing using the other leg or arm the second time.
const LET_GO = 3,
  SWITCH = 3,
  ROUND = LOOP.reduce((a, b) => a + b);
const planOf = (time) => {
  const [, n, loops, x] = time.match(/^(\d+)( loops)?(?: x(\d+))?/),
    two = time.endsWith("each side"),
    reps = +x || 1,
    plan = [];
  for (let side = 0; side < (two ? 2 : 1); side++) {
    if (side) plan.push({ kind: "switch", secs: SWITCH, side });
    for (let r = 1; r <= reps; r++) {
      if (r > 1) plan.push({ kind: "relax", secs: LET_GO, side, r, reps });
      plan.push(
        loops ? { kind: "move", secs: n * ROUND, side, two, reps: +n } : { kind: "hold", secs: +n, side, two, r, reps },
      );
    }
  }
  return plan;
};
const ALL = STRETCHES.map((s) => ({ ...s, plan: planOf(s.time) }));
const $ = (i) => document.getElementById(i),
  deck = $("deck"),
  calm = matchMedia("(prefers-reduced-motion:reduce)");
// S holds the stretches being shown: all of them, less the ones this person has hidden. Hidden ones are kept by id in this browser.
let S = [],
  parts = [],
  svgs = [],
  hidden = new Set();
try {
  hidden = new Set(JSON.parse(localStorage.hidden || "[]").filter((id) => ALL.some((s) => s.id === id)));
  if (hidden.size >= ALL.length) hidden.clear();
} catch {}
// Put the shown stretches on the page, opening at the given one, or at the one that has taken its place.
const build = (id) => {
  others.clear();
  turning = null;
  S = ALL.filter((s) => !hidden.has(s.id));
  parts = [...new Set(S.map((s) => s.part))];
  deck.innerHTML = S.map(
    (s) =>
      `<section class="slide" aria-label="${s.title}"><figure><svg viewBox="${viewOf(s.pose)}" role="img" aria-label="${s.pose.alt}"></svg></figure><div class="txt"><h2>${s.title}</h2><p>${s.how}</p></div></section>`,
  ).join("");
  $("parts").innerHTML = parts.map((p) => `<button>${p}</button>`).join("");
  svgs = [...deck.children].map((x) => x.querySelector("svg"));
  S.forEach((s, i) => rest(i));
  const from = ALL.findIndex((s) => s.id === id),
    i = S.findIndex((s) => ALL.indexOf(s) >= from);
  cur = loaded = -1;
  go(i < 0 ? S.length - 1 : i, true);
};
let cur = -1,
  clock = 0;
const show = (i) => {
  if (i === cur) return;
  cur = i;
  clock = 0;
  $("part").textContent = S[i].part;
  for (const b of $("parts").children) b.setAttribute("aria-current", b.textContent === S[i].part);
  try {
    history.replaceState(null, "", "#" + S[i].id);
  } catch {}
};
const measure = () => deck.getBoundingClientRect().height; // one slide
let settle,
  own = false, // the page is on its way to the timer's stretch by itself; a finger or the wheel takes over
  size = measure();
// Go to stretch i and set the timer to it. auto: the timer itself moved on, so it keeps running.
const go = (i, jump, auto) => {
  i = Math.max(0, Math.min(S.length - 1, i));
  own = !jump;
  deck.scrollTo({ top: i * size, behavior: jump || calm.matches ? "instant" : "smooth" });
  if (jump) show(i);
  if (i !== loaded) load(i, auto);
  settleSoon();
};
const pos = () => deck.scrollTop / size,
  at = () => Math.max(0, Math.min(S.length - 1, Math.round(pos())));
deck.addEventListener(
  "scroll",
  () => {
    if (measure() !== size) return; // mid-resize: the observer below puts us back
    show(at());
    settleSoon();
  },
  { passive: true },
);
// Once the scrolling has stopped and no finger is down: if a person moved the page to another stretch, the timer goes there and stops.
// If the page isn't on the timer's stretch then (a touch can halt it, and phones can leave it between two slides), it goes there.
let touching = false,
  startY;
const between = (slack = 0.02) => Math.abs(pos() - loaded) > slack;
const land = () => {
  if (!own && cur !== loaded) load(cur);
};
const settleSoon = () => {
  clearTimeout(settle);
  if (touching) return;
  settle = setTimeout(() => {
    land();
    if (between(0.002)) settle = setTimeout(() => go(loaded), 250);
    else {
      own = false;
      rest(cur - 1);
      rest(cur + 1);
    }
  }, 150);
};
for (const type of ["touchstart", "touchend", "touchcancel"])
  deck.addEventListener(
    type,
    (e) => {
      touching = e.touches.length > 0;
      startY = e.touches[0]?.clientY;
      settleSoon();
    },
    { passive: true },
  );
deck.addEventListener(
  "touchmove",
  (e) => {
    if (Math.abs(e.touches[0].clientY - startY) > 8) own = false;
  },
  { passive: true },
);
const step = (d) => go(loaded + d);
// A click or tap anywhere starts and pauses the timer; swipes and the wheel scroll natively.
const finger = matchMedia("(pointer:coarse)"),
  tap = () => (finger.matches ? "Tap" : "Click");
$("app").onclick = (e) => {
  const was = popped();
  if (was) {
    if (!e.target.closest(".pop,#pick")) menu();
    if (!e.target.closest("button")) return;
  }
  if (!e.target.closest("button") && !String(getSelection())) press();
  // After a mouse click the keys go back to the page; with the keyboard, focus stays on the button.
  if (e.detail && e.target.closest("#parts,#first,#reset")) deck.focus({ preventScroll: true });
};
// Sideways, by swipe or trackpad, the page moves with the finger and the first stretch of the next or previous body part comes in beside it.
// drag: which way (d), that stretch (j, or -1 past the ends), its picture (el), and whether it has been let go.
let drag = null;
const follow = (x) => {
  const d = x < 0 ? 1 : -1;
  if (drag?.d !== d) {
    drag?.el?.remove();
    const next = parts[parts.indexOf(S[cur].part) + d],
      j = S.findIndex((s) => s.part === next);
    drag = { d, j };
    if (j >= 0 && !still()) {
      rest(j);
      $("app").append((drag.el = deck.children[j].cloneNode(true)));
    }
  }
  if (!still()) shift(drag.j < 0 ? x / (3 + Math.abs(x) / 60) : x);
};
const shift = (x) => {
  deck.style.transform = x ? `translateX(${x}px)` : "";
  if (drag.el) drag.el.style.transform = `translateX(${x + drag.d * deck.clientWidth}px)`;
};
// Let go: carry on to that body part, or spring back.
const drop = (on) => {
  const { d, j, el } = drag,
    was = [deck, el].map((x) => x?.style.transform || "none"),
    end = () => {
      if (on && j >= 0) go(j, true);
      shift(0);
      el?.remove();
      drag = null;
    };
  drag.done = true;
  if (still()) return end();
  shift(on && j >= 0 ? -d * deck.clientWidth : 0);
  const move = [deck, el].map((x, i) =>
    x?.animate({ transform: [was[i], x.style.transform || "none"] }, { duration: 220, easing: "ease-out" }),
  );
  move[0].onfinish = end;
};
let from = null; // where the finger went down, then how far and how fast it has gone sideways
$("app").addEventListener(
  "touchstart",
  (e) => {
    const t = e.touches[0];
    if (e.touches.length === 1 && !drag && !between() && !e.target.closest(".pop"))
      from = { x: t.clientX, y: t.clientY, dx: 0, v: 0 };
  },
  { passive: true },
);
$("app").addEventListener(
  "touchmove",
  (e) => {
    if (!from) return;
    const t = e.touches[0],
      dx = t.clientX - from.x;
    if (!drag) {
      const dy = Math.abs(t.clientY - from.y);
      if (Math.max(Math.abs(dx), dy) < 8) return;
      if (Math.abs(dx) <= dy) return (from = null);
    }
    if (e.cancelable) e.preventDefault();
    from.v = (dx - from.dx) / Math.max(1, e.timeStamp - (from.at || 0));
    from.dx = dx;
    from.at = e.timeStamp;
    follow(dx);
  },
  { passive: false },
);
const lift = (e) => {
  if (from && drag && !drag.done) {
    const v = e.timeStamp - from.at < 80 ? -drag.d * from.v : 0; // px per ms, toward the next body part
    drop(e.type === "touchend" && (v > 0.4 || (v > -0.4 && Math.abs(from.dx) > deck.clientWidth / 3)));
  }
  from = null;
};
$("app").addEventListener("touchend", lift);
$("app").addEventListener("touchcancel", lift);
// A trackpad has no finger to lift: it carries on after a clear push, and springs back if the push stops short.
// One swipe sends a long run of wheel events, so after acting, wait for a pause or a clearly new push.
let sum = 0,
  fired = 0,
  was = 0,
  quiet;
$("app").addEventListener(
  "wheel",
  (e) => {
    const unit = e.deltaMode ? 30 : 1,
      x = e.deltaX * unit,
      a = Math.abs(x);
    if (Math.abs(e.deltaY * unit) > 8) own = false;
    if (a <= Math.abs(e.deltaY) || e.ctrlKey || e.target.closest(".pop")) return;
    e.preventDefault();
    clearTimeout(quiet);
    quiet = setTimeout(() => {
      sum = fired = was = 0;
      if (drag && !drag.done) drop();
    }, 140);
    if (fired && e.timeStamp - fired > 450 && a > was * 1.6 + 8) sum = fired = 0;
    was = a;
    if (fired || drag?.done || between()) return;
    follow(-(sum += x));
    if (Math.abs(sum) > 150) {
      fired = e.timeStamp;
      drop(true);
    }
  },
  { passive: false },
);
const panel = () => document.querySelector("dialog[open]");
addEventListener("keydown", (e) => {
  if (panel()) return;
  const was = popped();
  if (was) {
    if (e.key === "Escape") {
      menu();
      $("pick").focus();
    }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key,
    d =
      k === " "
        ? e.shiftKey
          ? -1
          : 1
        : { ArrowRight: 1, ArrowDown: 1, PageDown: 1, f: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, b: -1 }[k];
  if (k === "p" || (k === "Enter" && e.target === deck)) {
    e.preventDefault();
    press();
    return;
  }
  if (d) {
    e.preventDefault();
    step(d);
  } else if (k === "Home" || k === "End") {
    e.preventDefault();
    go(k === "Home" ? 0 : S.length - 1);
  }
});
// Space moves on even when a button was the last thing clicked (Enter still presses it).
addEventListener("keyup", (e) => {
  if (e.key === " " && !popped() && !panel()) e.preventDefault();
});
// On a computer, show the guide at phone size.
const phone = (on) => {
  document.body.classList.toggle("phone", on);
  $("phone").textContent = on ? "Computer view" : "Phone view";
  try {
    localStorage.phone = on ? 1 : "";
  } catch {}
};
$("phone").onclick = () => {
  phone(!document.body.classList.contains("phone"));
  deck.focus({ preventScroll: true });
};
try {
  if (localStorage.phone) phone(true);
} catch {}
const fromHash = () => S.findIndex((s) => "#" + s.id === location.hash);
addEventListener("hashchange", () => {
  const i = fromHash();
  if (i >= 0) go(i, true);
});
new ResizeObserver(() => {
  size = measure();
  if (cur >= 0) go(own ? loaded : cur, true);
}).observe(deck);
// Animate only the slide on screen. With reduced motion on, start paused at the full stretch.
const others = new Set(); // the slides now drawn on their other side
const paint = (i, f) => {
  if (!svgs[i]) return;
  const [P, mirror] = others.has(i) ? otherOf(S[i].pose) : [S[i].pose, ""];
  paintFigure(svgs[i], { ...poseAt(P, f.t), arrow: f.arrow }, f.t, mirror);
};
// Change sides the way a person does: come out of the stretch, swap the leg or arm in use, and go back in. Only that limb fades across, so nobody turns around.
let turning = null; // [slide, seconds since, how deep the stretch was]
const swap = (i, other, quick) => {
  if (!svgs[i]) return;
  if (others.has(i) === other) {
    if (quick || turning?.[0] === i) turning = null;
    return;
  }
  if (!quick && !still()) {
    if (turning?.[0] !== i) turning = [i, 0, loopAt(clock)];
    return;
  }
  turning = null;
  others[other ? "add" : "delete"](i);
  svgs[i].shapes = null;
  if (still()) paint(i, { t: 1, arrow: 1 });
};
const turn = (dt) => {
  const [i, , f] = turning,
    u = Math.min(1, (turning[1] += dt) / 0.8);
  paint(i, { t: f.t * (1 - u * u * (3 - 2 * u)), arrow: f.arrow * (1 - u) });
  if (u < 1) return;
  const svg = svgs[i],
    was = svg.cloneNode(true);
  swap(i, !others.has(i), true);
  clock = 0;
  paint(i, loopAt(0));
  was.classList.add("was");
  was.setAttribute("aria-hidden", "true");
  svg.after(was);
  was.animate({ opacity: [1, 0] }, { duration: 350 }).onfinish = () => was.remove();
};
const still = () => calm.matches;
// Slides off screen wait on their first side, in the pose they will start from, so nothing jumps as they come in.
const rest = (i) => {
  if (!svgs[i]) return;
  swap(i, false, true);
  paint(i, still() ? { t: 1, arrow: 1 } : loopAt(0));
};
calm.addEventListener?.("change", () => S.forEach((s, i) => rest(i)));

// ---- The timer ----
// Get ready, stretch, switch sides, scroll on, and again to the end.
const GAP = { same: 3, turn: 4.5, upDown: 6 },
  isUp = (s) => s.place === "standing" || s.place === "chair"; // seconds to get into place: same position, a new one, and up from or down to the floor
let sound = true,
  running = false,
  loaded = -1,
  steps = [],
  k = 0,
  left = 0,
  over = false;
try {
  sound = localStorage.sound !== "off";
} catch {}
const keep = (key, v) => {
  try {
    localStorage[key] = v;
  } catch {}
};
const gapFor = (i, from) => ({
  kind: "ready",
  secs:
    !S[from] || from === i
      ? GAP.turn
      : S[i].place === S[from].place
        ? GAP.same
        : isUp(S[i]) === isUp(S[from])
          ? GAP.turn
          : GAP.upDown,
});
const stepsOf = (i, from) => [gapFor(i, from), ...S[i].plan];
// The one sound: a chime as each hold ends. chimes.js works out the wave, and it is played as a sound file, because a phone's silent switch mutes the web's other sound tools.
// Browsers only allow sound that starts from a tap, so the first tap plays a moment of silence to unlock the player.
const RATE = 44100,
  files = {},
  player = new Audio();
let chime = "Soft bell",
  ready = false;
const wav = (x) => {
  const n = x.length * 2,
    v = new DataView(new ArrayBuffer(44 + n));
  [0x46464952, 36 + n, 0x45564157, 0x20746d66, 16, 0x10001, RATE, RATE * 2, 0x100002, 0x61746164, n].forEach((w, i) =>
    v.setUint32(i * 4, w, true),
  );
  x.forEach((s, i) => v.setInt16(44 + i * 2, s * 32767, true));
  return URL.createObjectURL(new Blob([v], { type: "audio/wav" }));
};
const fileOf = (c) => (files[c] ??= wav(c ? chimeWave(c, RATE) : new Float32Array(4410)));
const play = (c) => {
  player.src = fileOf(c);
  return player
    .play()
    .then(() => {
      ready = true;
    })
    .catch((e) => {
      if (e.name !== "AbortError") ready = false;
    });
};
const ring = () => play(chime);
const wakeSound = () => {
  if (!ready) play("");
};
// Keep the screen on while the timer runs, where the browser allows it.
let lock = null,
  asking = false;
const awake = async () => {
  const want = running && document.visibilityState === "visible";
  if (!want) {
    lock?.release().catch(() => {});
    lock = null;
    return;
  }
  if (lock || asking || !navigator.wakeLock) return;
  asking = true;
  try {
    lock = await navigator.wakeLock.request("screen");
    lock.addEventListener("release", () => (lock = null));
  } catch {}
  asking = false;
  if (!running) awake();
};
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    last = 0;
    if (running) wakeSound();
    awake();
  }
});
const put = (el, t) => {
  if (el.textContent !== t) el.textContent = t;
};
const draw = () => {
  const x = steps[k],
    s = S[loaded];
  if (!x) return;
  const fresh = !running && !over && k === 0 && left === x.secs,
    first = s.plan[0],
    lead = x.kind === "ready";
  $("foot").dataset.kind = over || fresh ? "idle" : x.kind;
  const side = x.two ? (x.side ? "Other side" : "First side") : "",
    rep =
      x.kind === "move"
        ? `${Math.min(x.reps, 1 + Math.floor((x.secs - left) / ROUND + 1e-6))} of ${x.reps}`
        : x.reps > 1
          ? `${x.r} of ${x.reps}`
          : "";
  put($("num"), over ? "" : String(Math.ceil((fresh ? first.secs : left) - 1e-6)));
  put(
    $("say"),
    over
      ? "All done"
      : fresh
        ? tap() + " to start"
        : !running
          ? "Paused"
          : { ready: "Get ready", hold: "Hold", move: "Keep moving", switch: "Switch sides", relax: "Let go" }[x.kind],
  );
  put(
    $("sub"),
    over
      ? tap() + " to start again"
      : !running && !fresh
        ? tap() + " to resume"
        : lead || fresh
          ? s.plan.some((p) => p.side)
            ? "Both sides"
            : x.kind === "ready" && first.reps > 1
              ? `${first.reps} times`
              : ""
          : [side, rep].filter(Boolean).join(" · "),
  );
  $("left").style.transform =
    `scaleX(${!over && !fresh && (x.kind === "hold" || x.kind === "move") ? 1 - left / x.secs : 0})`;
  put($("play"), running ? "Pause timer" : fresh ? "Start timer" : over ? "Start again" : "Resume timer");
  swap(loaded, !!x.side && !over);
};
// Set the timer to the start of stretch i. It keeps running when the timer itself moved on; moving by hand stops it until the next tap.
function load(i, auto) {
  if (!auto && loaded >= 0) running = false;
  steps = stepsOf(i, loaded);
  loaded = i;
  over = false;
  k = 0;
  left = steps[0].secs;
  awake();
  draw();
}
const enter = () => {
  const x = steps[k];
  left += x.secs;
  if (x.kind === "move" && !still()) clock = 0;
};
const finish = () => {
  if (loaded < S.length - 1) {
    go(loaded + 1, false, true);
    return;
  }
  running = false;
  over = true;
  left = 0;
  awake();
};
const count = (dt) => {
  left -= dt;
  if (left <= 0) {
    if (sound && ["hold", "move"].includes(steps[k].kind)) ring();
    if (++k < steps.length) enter();
    else {
      k--;
      finish();
    }
  }
  draw();
};
const press = () => {
  wakeSound();
  land();
  if (over) {
    go(0, true);
    load(0);
  }
  running = !running;
  // Starting means you are in position, so the stretch begins at once.
  if (running && k === 0 && left === steps[0].secs) {
    left = steps[++k].secs;
    clock = 0;
  }
  awake();
  draw();
};
$("play").onclick = press;
const pause = () => {
  running = false;
  awake();
  draw();
};
// Back to the start of this stretch. A running timer goes on from there, a paused one waits.
const reset = () => {
  over = false;
  k = running ? Math.min(k, 1) : 0;
  left = steps[k].secs;
  clock = 0;
  rest(loaded);
  draw();
};
$("reset").onclick = reset;
$("first").onclick = () => {
  go(0, true);
  load(0);
  reset();
};
const setSound = (on) => {
  sound = on;
  keep("sound", on ? "on" : "off");
  $("mute").setAttribute("aria-pressed", on);
};
$("mute").onclick = () => {
  setSound(!sound);
  if (sound) wakeSound();
};
// Choosing a chime plays it, turns the sound on, and leaves the menu open to try others.
const setChime = (c) => {
  chime = c;
  for (const b of $("chimes").querySelectorAll("button")) b.setAttribute("aria-pressed", b.textContent === c);
};
// The chime menu.
const popped = () => !$("chimes").hidden;
function menu(open = false) {
  $("chimes").hidden = !open;
  $("pick").setAttribute("aria-expanded", open);
}
$("pick").onclick = () => menu(!popped());
$("parts").onclick = (e) => {
  const i = S.findIndex((s) => s.part === e.target.textContent);
  if (i >= 0) go(i, true);
};
$("chimes").insertAdjacentHTML(
  "afterbegin",
  Object.keys(CHIMES)
    .map((c) => `<button>${c}</button>`)
    .join(""),
);
$("chimes").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  setChime(b.textContent);
  keep("chime", chime);
  setSound(true);
  ring();
};
try {
  if (CHIMES[localStorage.chime]) chime = localStorage.chime;
} catch {}
setChime(chime);
setSound(sound);
setTimeout(() => fileOf(chime), 900); // made ahead, so the first one is not late
let last = 0;
const tick = (now) => {
  const dt = last ? Math.min(1, (now - last) / 1000) : 0;
  last = now;
  // The timer waits while a person is moving the page, and does not move on while a finger is down or the page is still moving.
  if (running && (own || !between()) && (left > dt || k < steps.length - 1 || !(touching || drag || own))) count(dt);
  if (turning) turn(dt);
  else if (!still() && svgs[cur]) {
    clock += Math.min(0.1, dt);
    paint(cur, loopAt(clock));
  }
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
// ---- Hiding stretches ----
const save = () => keep("hidden", JSON.stringify([...hidden]));
let gone;
const toast = (t) => {
  clearTimeout(gone);
  $("toast").hidden = !t;
  if (t) {
    $("toast").firstElementChild.textContent = t;
    gone = setTimeout(toast, 7000);
  }
};
let lately;
$("never").onclick = () => {
  menu();
  if (S.length === 1) return choose();
  const s = S[cur];
  lately = s.id;
  hidden.add(s.id);
  save();
  build(s.id);
  toast(s.title + " hidden");
};
$("undo").onclick = () => {
  hidden.delete(lately);
  save();
  build(lately);
  toast();
};
// The checklist: ticked ones are shown. A body part's own box ticks or clears all of it.
$("list").innerHTML = [...new Set(ALL.map((s) => s.part))]
  .map(
    (p) =>
      `<div><label class="group"><input type="checkbox">${p}</label>${ALL.filter((s) => s.part === p)
        .map((s) => `<label><input type="checkbox" value="${s.id}">${s.title}</label>`)
        .join("")}</div>`,
  )
  .join("");
const boxes = [...$("list").querySelectorAll("[value]")];
const tally = () => {
  for (const d of $("list").children) {
    const [g, ...b] = d.querySelectorAll("input"),
      n = b.filter((x) => x.checked).length;
    g.checked = n === b.length;
    g.indeterminate = n > 0 && n < b.length;
  }
  const n = boxes.filter((x) => x.checked).length;
  $("done").disabled = !n;
  $("done").textContent = n ? "Done" : "Pick one";
};
function choose() {
  menu();
  toast();
  pause();
  boxes.forEach((b) => (b.checked = !hidden.has(b.value)));
  tally();
  $("menu").showModal();
  $("menu").scrollTop = 0;
}
$("choose").onclick = choose;
$("list").onchange = (e) => {
  if (!e.target.value || e.target.closest(".group"))
    e.target
      .closest("div")
      .querySelectorAll("[value]")
      .forEach((b) => (b.checked = e.target.checked));
  tally();
};
$("every").onclick = () => {
  boxes.forEach((b) => (b.checked = true));
  tally();
};
$("none").onclick = () => {
  boxes.forEach((b) => (b.checked = false));
  tally();
};
$("done").onclick = () => $("menu").close();
$("menu").oncancel = (e) => {
  if ($("done").disabled) e.preventDefault();
};
$("menu").onclick = (e) => {
  if (e.target === $("menu") && !$("done").disabled) $("menu").close();
};
$("menu").onclose = () => {
  const now = boxes.filter((b) => !b.checked).map((b) => b.value);
  if (
    now.length >= ALL.length ||
    now.join() ===
      ALL.filter((s) => hidden.has(s.id))
        .map((s) => s.id)
        .join()
  )
    return;
  const at = S[cur].id;
  hidden = new Set(now);
  save();
  build(at);
};
// Get the app: puts the page on the home screen, from phones and tablets only. Android gives the page its own install box to open; Apple only lets it say how.
const apple = "standalone" in navigator && navigator.maxTouchPoints > 1,
  added = navigator.standalone || matchMedia("(display-mode:standalone)").matches;
let install;
$("get").hidden = !apple || added;
const inApp = !/Safari/.test(navigator.userAgent); // the browser inside another app
$("steps").hidden = inApp;
$("safari").hidden = !inApp;
addEventListener("beforeinstallprompt", (e) => {
  if (!finger.matches) return;
  e.preventDefault();
  install = e;
  $("get").hidden = false;
});
addEventListener("appinstalled", () => ($("get").hidden = true));
$("get").onclick = () => {
  menu();
  pause();
  if (!install) return $("how").showModal();
  install.prompt();
  install = null; // it opens once; the browser sends another if it can be asked again
  $("get").hidden = true;
};
$("how").onclick = (e) => {
  if (e.target === $("how")) $("how").close();
};
build(location.hash.slice(1));
deck.focus({ preventScroll: true });

navigator.serviceWorker?.register("sw.js").catch(() => {}); // keeps a copy, so it opens offline

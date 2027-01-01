// What the timer counts for one stretch. "30": hold for 30 seconds. "30 moving": keep moving slowly for 30 seconds.
// A pose with a second lean holds that one too, straight after.
// "each side" does it all twice, with the drawing using the other leg or arm the second time.
// Seconds to get from one stretch into the next: a small move, a change in the same position, a new position, or getting up from the floor.
// Two hamstring stretches in a row count as a new position, to let the muscle rest. Switching sides counts as moving from a stretch to itself.
const MOVE = { small: 4, change: 6, big: 8, up: 10 };
const moveSecs = (a, b) => {
  const tired = a !== b && [a, b].every((s) => s.pose.feel.includes("hamstring"));
  if (!a.pose.stand && b.pose.stand) return MOVE.up;
  if (a.place !== b.place || tired) return MOVE.big;
  return a.near && a.near === b.near ? MOVE.small : MOVE.change;
};
const planOf = (s) => {
  const { time } = s,
    [, n, moving] = time.match(/^(\d+)( moving)?/),
    two = time.endsWith("each side"),
    reps = s.pose.second ? 2 : 1, // a second lean gets a hold of its own
    plan = [];
  for (let side = 0; side < (two ? 2 : 1); side++) {
    if (side) plan.push({ kind: "switch", secs: moveSecs(s, s), side });
    for (let r = 1; r <= reps; r++) {
      if (r > 1) plan.push({ kind: "lean", secs: MOVE.small, side, r, reps });
      plan.push({ kind: moving ? "move" : "hold", secs: +n, side, two, r, reps });
    }
  }
  return plan;
};
const ALL = STRETCHES.map((s) => ({ ...s, plan: planOf(s) }));
const TIMES = [5, 10, 15, 20, 30, 0], // minutes; 0 is all of it
  PLACES = ["Floor", "Standing", "Both"];
const $ = (i) => document.getElementById(i),
  deck = $("deck"),
  calm = matchMedia("(prefers-reduced-motion:reduce)");
// S holds what can be scrolled through: the start card, then today's stretches, less the ones this person has hidden.
// Hidden ones, the picks on the start card and the day each stretch was last finished are kept in this browser.
let S = [],
  today = [],
  picks = { minutes: 10, place: "Both", focus: [] }, // no minutes: all of it. No focus: every area
  done = {},
  parts = [],
  pics = [], // the canvas of each slide
  hidden = new Set();
try {
  hidden = new Set(JSON.parse(localStorage.hidden || "[]").filter((id) => ALL.some((s) => s.id === id)));
  if (hidden.size >= ALL.length) hidden.clear();
} catch {}
try {
  const { minutes, place, focus } = JSON.parse(localStorage.picks);
  if (TIMES.includes(minutes) && PLACES.includes(place))
    picks = { minutes, place, focus: AREAS.filter((a) => focus.includes(a)) };
} catch {}
try {
  done = JSON.parse(localStorage.done) || {};
} catch {}
const dayNow = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const card = deck.firstElementChild, // the start card
  START = { id: "start" };
// Work out today's stretches from the picks. What holds no stretches, like the neck on the floor or an area that is all hidden, can't be picked.
const deal = () => {
  const inPlace = (p) =>
      ALL.filter((s) => !hidden.has(s.id) && (p === "Both" || (p === "Standing") === !!s.pose.stand)),
    places = PLACES.filter((p) => inPlace(p).length);
  if (!places.includes(picks.place)) picks.place = "Both";
  const shown = inPlace(picks.place),
    open = AREAS.filter((a) => shown.some((s) => AREA[s.id].includes(a)));
  picks.focus = picks.focus.filter((a) => open.includes(a));
  const inFocus = (id) => !picks.focus.length || AREA[id].some((a) => picks.focus.includes(a));
  today = mixOf(
    shown.filter((s) => inFocus(s.id)),
    picks.focus.length ? picks.focus : open,
    picks.minutes,
    done,
  );
  for (const x of $("picks").elements) {
    if (x.name === "time") x.checked = +x.value === picks.minutes;
    if (x.name === "place") {
      x.checked = x.value === picks.place;
      x.disabled = !places.includes(x.value);
    }
    if (x.name === "focus") {
      x.checked = x.value ? picks.focus.includes(x.value) : !picks.focus.length;
      x.disabled = !!x.value && !open.includes(x.value);
    }
  }
};
// Put the shown stretches on the page, opening at the given one, or at the one that has taken its place.
const build = (id) => {
  ways = [];
  turning = null;
  const list = today.filter((s) => !hidden.has(s.id));
  S = [START, ...list];
  parts = [...new Set(list.map((s) => s.part))];
  while (deck.children[1]) deck.children[1].remove(); // the start card stays, and so does the focus on its buttons
  card.insertAdjacentHTML(
    "afterend",
    list
      .map(
        (s) =>
          `<section class="slide" aria-label="${s.title}"><figure><canvas role="img" aria-label="${s.pose.alt}"></canvas></figure><div class="txt"><h2>${s.title}</h2><p>${s.how}</p></div></section>`,
      )
      .join(""),
  );
  $("parts").innerHTML = parts.map((p) => `<button>${p}</button>`).join("");
  pics = [...deck.children].map((x) => x.querySelector("canvas"));
  due.clear();
  const from = ALL.findIndex((s) => s.id === id),
    i = S.findIndex((s) => ALL.indexOf(s) >= from);
  cur = loaded = -1;
  go(from < 0 ? 0 : i < 0 ? S.length - 1 : i, true);
};
let cur = -1,
  clock = 0;
const revealSection = () => {
  $("parts").querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
};
new ResizeObserver(revealSection).observe($("parts"));
const show = (i) => {
  if (i === cur) return;
  const previousPart = S[cur]?.part;
  cur = i;
  clock = 0;
  near();
  $("part").textContent = S[i].part || "OpenStretch";
  $("top").classList.toggle("home", !i);
  $("sub").ariaLive = i ? "off" : "polite"; // there it says what the picks add up to
  if (S[i].part !== previousPart) {
    for (const b of $("parts").children) b.setAttribute("aria-current", b.textContent === S[i].part);
    revealSection();
  }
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
// Back at the start card: what was finished since then makes way for the next stretches.
const home = () => {
  running = false;
  spent = peeking = 0;
  run = null;
  deal();
  build();
};
// Once the scrolling has stopped and no finger is down: if a person moved the page to another stretch, the timer goes there and stops.
// If the page isn't on the timer's stretch then (a touch can halt it, and phones can leave it between two slides), it goes there.
let touching = false,
  startY;
const between = (slack = 0.02) => Math.abs(pos() - loaded) > slack;
const land = () => {
  if (!own && cur !== loaded) cur ? load(cur) : home();
};
const settleSoon = () => {
  clearTimeout(settle);
  if (touching) return;
  settle = setTimeout(() => {
    land();
    if (between(0.002)) settle = setTimeout(() => go(loaded), 250);
    else {
      own = false;
      near(true);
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
// The bar isn't part of what scrolls, but on the start card it asks for a swipe, so one there works too.
let low = 0;
$("foot").addEventListener("touchstart", (e) => (low = e.touches[0].clientY), { passive: true });
$("foot").addEventListener("touchend", (e) => {
  if (!loaded && low - e.changedTouches[0].clientY > 30) step(1);
});
// A click or tap anywhere starts and pauses the timer; swipes and the wheel scroll natively.
const finger = matchMedia("(pointer:coarse)"),
  tap = () => (finger.matches ? "Tap" : "Click");
$("app").onclick = (e) => {
  const was = popped();
  if (was) {
    if (!e.target.closest(".pop,#pick")) menu();
    if (!e.target.closest("button,a")) return;
  }
  if (!e.target.closest("button,a,#picks") && !String(getSelection())) press();
  // After a mouse click the keys go back to the page; with the keyboard, focus stays on the button.
  if (e.detail && e.target.closest("#parts,#first,#name,#reset")) deck.focus({ preventScroll: true });
};
// Sideways, by swipe or trackpad, the page moves with the finger and the first stretch of the next or previous section comes in beside it.
// drag: which way (d), that stretch (j, or -1 past the ends), its picture (el), and whether it has been let go.
let drag = null;
const follow = (x) => {
  const d = x < 0 ? 1 : -1;
  if (drag?.d !== d) {
    drag?.el?.remove();
    const next = parts[parts.indexOf(S[cur].part) + d],
      j = next ? S.findIndex((s) => s.part === next) : d < 0 && cur ? 0 : -1; // before the first section is the start card
    drag = { d, j };
    if (j >= 0 && !still()) {
      rest(j, true);
      drag.el = deck.children[j].cloneNode(true);
      if (j) drag.el.querySelector("canvas").replaceWith(copyOf(pics[j]));
      $("app").append(drag.el);
    }
  }
  if (!still()) shift(drag.j < 0 ? x / (3 + Math.abs(x) / 60) : x);
};
const shift = (x) => {
  deck.style.transform = x ? `translateX(${x}px)` : "";
  if (drag.el) drag.el.style.transform = `translateX(${x + drag.d * deck.clientWidth}px)`;
};
// Let go: carry on to that section, or spring back.
const drop = (on) => {
  const { d, j, el } = drag,
    was = [deck, el].map((x) => x?.style.transform || "none"),
    end = () => {
      if (on && j >= 0) j ? go(j, true) : home();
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
    if (e.touches.length === 1 && !drag && !between() && !e.target.closest(".pop, #parts"))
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
    const v = e.timeStamp - from.at < 80 ? -drag.d * from.v : 0; // px per ms, toward the next section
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
    if (a <= Math.abs(e.deltaY) || e.ctrlKey || e.target.closest(".pop, #parts")) return;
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
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest("#picks")) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key,
    d =
      k === " "
        ? e.shiftKey
          ? -1
          : 1
        : { ArrowRight: 1, ArrowDown: 1, PageDown: 1, f: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, b: -1 }[k];
  if (k === "d") showSpeed();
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
  if (e.key === " " && !popped() && !panel() && !e.target.closest("#picks")) e.preventDefault();
});
new ResizeObserver(() => {
  size = measure();
  if (cur >= 0) go(own ? loaded : cur, true);
}).observe(deck);
// Only the slide on screen moves, and only it and its neighbors hold a picture, to spare the phone's memory.
let ways = []; // how each slide is drawn now: 0 the usual way, 1 on the other side, and 2 more for the second lean
const due = new Map(); // pictures still to draw: one is drawn per frame, so the page keeps moving
let seen; // the slide drawn live, and how
const paint = (i, f, live = i === cur) => {
  if (!pics[i]) return;
  const way = ways[i] || 0,
    lean = way > 1 ? secondOf(S[i].pose) : S[i].pose,
    P = way % 2 ? otherOf(lean) : lean;
  if (live) {
    if (seen && seen[0] !== i && pics[seen[0]]?.nextSibling === stage) paint(...seen, false); // the slide left behind keeps what it showed
    seen = [i, f];
  }
  if (paintFigure(pics[i], P, f.t, f.arrow, live)) due.delete(i);
  else if (!live) due.set(i, f);
};
const near = (again) =>
  pics.forEach((c, i) => {
    if (!c) return; // the start card has no picture
    const far = Math.abs(i - cur);
    if (far > 1 && c.key) clear(c);
    else if (far === 1 && (again || !c.key)) rest(i);
  });
const clear = (c) => {
  c.width = c.height = 0;
  c.key = "";
};
const copyOf = (c) => {
  const copy = c.cloneNode();
  if (c.width) copy.getContext("2d").drawImage(c, 0, 0);
  return copy;
};
// Change sides the way a person does: come out of the stretch, swap the leg or arm in use, and go back in. The two sides fade across, so nobody turns around.
// A second lean starts the same way, with the legs where they are.
let turning = null; // [slide, seconds since, how deep the stretch was, the way it goes to]
const swap = (i, way, quick) => {
  if (!pics[i]) return;
  if ((ways[i] || 0) === way) {
    if (quick || turning?.[0] === i) turning = null;
    return;
  }
  if (!quick && !still()) {
    if (turning?.[0] !== i) turning = [i, 0, seen ? seen[1] : loopAt(0)];
    turning[3] = way;
    return;
  }
  turning = null;
  ways[i] = way;
};
const turn = (dt) => {
  const [i, , f, way] = turning,
    u = Math.min(1, (turning[1] += dt) / 0.8);
  paint(i, { t: f.t * (1 - u * u * (3 - 2 * u)), arrow: f.arrow * (1 - u) });
  if (u < 1) return;
  paint(i, { t: 0, arrow: 0 }, false);
  const was = copyOf(pics[i]);
  swap(i, way, true);
  clock = 0;
  paint(i, loopAt(0));
  was.classList.add("was");
  was.setAttribute("aria-hidden", "true");
  stage.after(was);
  was.animate({ opacity: [1, 0] }, { duration: 350 }).onfinish = () => was.remove();
};
const still = () => calm.matches || paintFigure.slow; // drawings hold still, for people who prefer that and on devices too slow to move them
// What the person on screen does now is what you should be doing: move in once and stay there for a hold, and go in and out the rest of the time.
const moment = () => {
  if (still()) return { t: 1, arrow: 1 };
  if (own && cur !== loaded) return seen?.[1] || loopAt(0); // on the way out
  const x = steps[k];
  return cur && cur === loaded && x.kind === "hold" ? enter(x.secs - left) : loopAt(clock);
};
// Slides off screen wait on their first side, in the pose they will start from, so nothing jumps as they come in.
const rest = (i, now) => {
  if (!pics[i]) return;
  swap(i, 0, true);
  const f = still() ? { t: 1, arrow: 1 } : loopAt(0);
  if (now) paint(i, f);
  else due.set(i, f);
};

// ---- The timer ----
// Get ready, stretch, switch sides, scroll on, and again to the end.
let sound = true,
  endingSound = false,
  running = false,
  loaded = -1,
  steps = [],
  k = 0,
  left = 0,
  over = false;
try {
  sound = localStorage.sound !== "off";
  endingSound = localStorage.endingSound === "on";
} catch {}
const keep = (key, v) => {
  try {
    localStorage[key] = v;
  } catch {}
};
// The first stretch waits for a tap, which skips its get-ready time, so it only needs a number there.
const stepsOf = (i, from) =>
  i ? [{ kind: "ready", secs: from > 0 ? moveSecs(S[from], S[i]) : MOVE.up }, ...S[i].plan] : [];
// The sound: a chime as each hold ends. chimes.js works out the wave, and it is played as a sound file, because a phone's silent switch mutes the web's other sound tools.
// Browsers only allow sound that starts from a tap, so the first tap plays a moment of silence to unlock the player.
const RATE = 44100,
  files = {},
  player = new Audio();
let chime = Object.keys(CHIMES)[0],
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
// Keep the screen on while the timer runs, where the browser allows it. A phone that is saving power can say no or let go, so each step asks again.
let lock = null,
  asking = false;
const awake = async () => {
  const want = (running || treat || showing()) && document.visibilityState === "visible";
  if (!want) {
    lock?.release().catch(() => {});
    lock = null;
    return;
  }
  if (lock || asking || !navigator.wakeLock) return;
  asking = true;
  try {
    lock = await navigator.wakeLock.request("screen");
    lock.addEventListener("release", () => {
      lock = null;
      setTimeout(awake, 1000);
    });
  } catch {}
  asking = false;
  if (!running && !treat && !showing()) awake();
};
document.addEventListener("visibilitychange", () => {
  if (showing()) player.pause();
  if (document.visibilityState === "visible") {
    last = 0;
    if (running) wakeSound();
    awake();
    if (!loaded) draw(); // a new day may have begun
  }
});
const put = (el, t) => {
  if (el.textContent !== t) el.textContent = t;
};
const draw = () => {
  if (treat?.on) return; // the bar fades out just as it is
  const x = steps[k],
    s = S[loaded];
  if (!x) {
    const n = today.length,
      m = Math.round(lengthOf(today) / 60);
    $("foot").dataset.kind = "start";
    put($("num"), "0");
    put($("say"), finger.matches ? "Swipe up to start" : "Click to start");
    put($("sub"), `${n} stretch${n === 1 ? "" : "es"}, ${m} minute${m === 1 ? "" : "s"}`);
    put($("play"), "Start");
    $("left").style.transform = "scaleX(0)";
    drawStar();
    return;
  }
  const fresh = !running && !over && k === 0 && left === x.secs,
    first = s.plan[0],
    lead = x.kind === "ready";
  $("foot").dataset.kind = over || fresh ? "idle" : x.kind;
  const side = x.two ? (x.side ? "Other side" : "First side") : "",
    rep = x.reps > 1 ? `${x.r} of ${x.reps}` : "";
  put($("num"), over ? "" : String(Math.ceil((fresh ? first.secs : left) - 1e-6)));
  put(
    $("say"),
    over
      ? "All done"
      : fresh
        ? tap() + " to start"
        : !running
          ? "Paused"
          : {
              ready: "Get ready",
              hold: "Hold",
              move: "Keep moving",
              switch: "Switch sides",
              lean: "Switch lean",
            }[x.kind],
  );
  put(
    $("sub"),
    over
      ? tap() + " for the next ones"
      : !running && !fresh
        ? tap() + " to resume"
        : lead || fresh
          ? s.plan.some((p) => p.side)
            ? "Both sides"
            : ""
          : [side, rep].filter(Boolean).join(" · "),
  );
  $("left").style.transform =
    `scaleX(${!over && !fresh && (x.kind === "hold" || x.kind === "move") ? 1 - left / x.secs : 0})`;
  put($("play"), running ? "Pause timer" : fresh ? "Start timer" : over ? "Start again" : "Resume timer");
  swap(loaded, over ? 0 : (x.side || 0) + (x.r > 1 ? 2 : 0));
};
// Set the timer to the start of stretch i. It keeps running when the timer itself moved on. Moving by hand, from the start card too, stops it until the next tap.
function load(i, auto) {
  if (!auto && loaded >= 0) running = false;
  treat = null;
  steps = stepsOf(i, loaded);
  loaded = i;
  over = false;
  k = 0;
  left = i ? steps[0].secs : 0;
  prime();
  awake();
  draw();
}
const finish = () => {
  if (loaded < S.length - 1) {
    go(loaded + 1, false, true);
    return;
  }
  running = false;
  over = true;
  left = 0;
  celebrate();
  awake();
};
// The treat after the last stretch: a longer routine gets a better one. ending.js and its files come in as the last stretch begins, and it is made ready meanwhile.
const EXTRA = ["sky.js", "stars.js", "holds.js", "moves.js", "tune.js", "ending.js"],
  VERSION = document.currentScript.src.split("?")[1] || "";
let spent = 0, // seconds the timer has run since the start card
  peeking = 0, // an ending is only being looked at, so nothing is remembered
  treat = null, // from the end of the last stretch until the start card is back. on: the ending has begun
  made = {},
  extras;
const fetchEnding = () =>
  (extras ??= Promise.all(
    ["ending.css", ...EXTRA].map(
      (f) =>
        new Promise((onload, onerror) => {
          const url = "ending/" + f + "?" + VERSION,
            css = f.endsWith("css"),
            el = document.createElement(css ? "link" : "script");
          document.head.append(
            Object.assign(el, css ? { rel: "stylesheet", href: url } : { src: url, async: false }, { onload, onerror }),
          );
        }),
    ),
  ));
// The stars that this ending adds to the sky, one for each day that has none yet: [before, after, the streak]
let newStars = () => {
  const { stars, n } = withToday();
  return peeking || stars === streak.shown ? null : [streak.shown, stars, n];
};
const endingOf = (secs) => {
  const name = endingFor(secs / 60),
    stars = newStars(),
    key = [name, sound && chime, endingSound, still(), stars].join();
  if (name && (made.key !== key || made.used)) {
    const e = ending(name, {
        box: $("app"),
        play: playFile,
        still: still(),
        dark: home,
        stars,
        hasSound: sound,
        heard: endingSound,
        onHear: (on) => {
          endingSound = on;
          keep("endingSound", on ? "on" : "off");
        },
        first: sound && endingSound ? chimeWave(chime, RATE) : null,
      }),
      it = (made = { key, e, name });
    e.prepare().then(() => (it.ready = true));
  }
  return name && made;
};
// Get it ready during the last stretch, and again if the chime or the sound changes meanwhile.
const prime = () => {
  if (loaded < 1 || loaded < S.length - 1 || over) return;
  fetchEnding()
    .then(
      () =>
        loaded === S.length - 1 && !over && endingOf(spent + left + steps.slice(k + 1).reduce((n, x) => n + x.secs, 0)),
    )
    .catch(() => {});
};
const playFile = async (url) => {
  if (!sound || !url) return null;
  player.src = url;
  await Promise.race([player.play().catch(() => {}), new Promise((ok) => setTimeout(ok, 500))]);
  return player;
};
// It starts as the last hold ends, and leads back to the start card. Its sound file begins with the chime. If it isn't ready by then, the chime rings by itself first.
const celebrate = async () => {
  const mine = (treat = {});
  try {
    let it = typeof endingFor === "function" && endingOf(spent);
    if (!it?.ready) {
      if (sound) ring();
      const chimed = new Promise((ok) => setTimeout(ok, 1700));
      await fetchEnding();
      it = endingOf(spent);
      if (it) await Promise.all([chimed, it.e.prepare()]);
    } else if (sound && (still() || !endingSound)) ring(); // the still or muted ending has no sound of its own
    if (treat !== mine) return;
    if (it) {
      if (seen) paint(loaded, seen[1], false); // he stays as he is while it gets dark
      since = performance.now();
      treat.on = true;
      it.used = true;
      if (!peeking) {
        streak.shown = streak.stars;
        keepStreak();
      }
      await it.e.play();
    }
  } catch {} // no connection and no saved copy: then there is none
  if (treat === mine) treat = null;
  clock = 0;
  awake();
  draw();
};
// Like a cutscene: any tap, swipe, scroll or key ends it, and does nothing else. In the first half second nothing does, as people tap when the last hold ends.
const showing = () => !!made.e?.playing;
let since = 0, // when it began
  held = 0, // when the last touch or key that was meant for it came
  shut = "";
for (const type of ["touchstart", "touchend", "pointerdown", "mousedown", "click", "wheel", "keydown"])
  addEventListener(
    type,
    (e) => {
      if (type === "keydown" && (e.metaKey || e.ctrlKey || e.altKey || /Volume/.test(e.key))) return;
      // A long swipe on a trackpad, or a key held down, can outlast it.
      const rest = shut === type && (type === "wheel" ? e.timeStamp - held < 250 : e.repeat);
      if (!showing() && !rest) return (shut = "");
      if (showing() && e.target.closest?.(".ending .hear")) return;
      shut = type;
      held = e.timeStamp;
      e.stopImmediatePropagation();
      if (e.cancelable) e.preventDefault();
      if (showing() && performance.now() - since > 500) made.e.stop();
    },
    { capture: true, passive: false },
  );
const count = (dt) => {
  left -= dt;
  spent += dt;
  if (!peeking) stretched(dt);
  if (left <= 0) {
    const end = loaded === S.length - 1 && k === steps.length - 1; // then the ending rings it
    if (sound && !end && ["hold", "move"].includes(steps[k].kind)) ring();
    awake();
    if (++k < steps.length) left += steps[k].secs;
    else {
      k--;
      if (!peeking) {
        done[S[loaded].id] = dayNow();
        keep("done", JSON.stringify(done));
        if (loaded === S.length - 1) stretched(0, true);
        keepStreak();
      }
      finish();
    }
  }
  draw();
};
const press = () => {
  wakeSound();
  land();
  if (over) return home();
  if (!loaded) return step(1); // the first stretch waits there for a tap of its own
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
setInterval(() => loaded || drawStar(), 6e4); // a new day can begin while the start card is open, too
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
$("first").onclick = $("name").onclick = home;
$("picks").onchange = ({ target: x }) => {
  if (x.name === "time") picks.minutes = +x.value;
  else if (x.name === "place") picks.place = x.value;
  else picks.focus = !x.value ? [] : AREAS.filter((a) => (a === x.value ? x.checked : picks.focus.includes(a)));
  wakeSound();
  home();
  keep("picks", JSON.stringify(picks));
  if (!x.matches(":focus-visible")) deck.focus({ preventScroll: true }); // after a click the keys go back to the page
};
const setSound = (on) => {
  sound = on;
  keep("sound", on ? "on" : "off");
  $("mute").setAttribute("aria-pressed", on);
  prime();
};
$("mute").onclick = () => {
  setSound(!sound);
  if (sound) wakeSound();
};
// Choosing a chime plays it, turns the sound on, and leaves the menu open to try others.
const setChime = (c) => {
  chime = c;
  for (const b of $("chimes").querySelectorAll("button")) b.setAttribute("aria-pressed", b.textContent === c);
  prime();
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
// How smoothly it moves, over the last 40 pictures. A device that can't keep up gets fewer dots, and in the end a still drawing.
let drawnAt = 0,
  work = 0,
  times = [];
const pace = (ms, from) => {
  if (stage.count === drawnAt || !ms || ms > 900) return;
  drawnAt = stage.count;
  times.push(ms);
  if (!$("speed").hidden) {
    gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // waits until the picture is finished
    work += performance.now() - from;
  }
  if (times.length < 40) return;
  const mean = times.reduce((a, b) => a + b) / 40;
  $("speed").textContent =
    `${stage.width} x ${stage.height} dots, ${Math.round(1000 / mean)} pictures a second, slowest ${Math.round(Math.max(...times))} ms, one takes ${(work / 40).toFixed(1)} ms to draw`;
  work = 0;
  times = [];
  if (mean > 42) slower(mean);
};
const showSpeed = () => {
  $("speed").hidden = !$("speed").hidden;
  $("speed").textContent = "";
  work = 0;
  times = [];
};
// Three taps on the section's name, or the d key, show those numbers.
let taps = [];
$("part").onclick = (e) => {
  taps = [...taps.filter((t) => e.timeStamp - t < 900), e.timeStamp];
  if (taps.length < 3) return;
  taps = [];
  e.stopPropagation();
  pause();
  showSpeed();
};
let last = 0;
const tick = (now) => {
  const dt = last ? Math.min(1, (now - last) / 1000) : 0;
  last = now;
  // The timer waits while a person is moving the page, and does not move on while a finger is down or the page is still moving.
  if (running && (own || !between()) && (left > dt || k < steps.length - 1 || !(touching || drag || own))) count(dt);
  if (showing()) return requestAnimationFrame(tick); // the ending draws the figure now
  for (const [i, f] of due) {
    paint(i, f, false);
    break;
  }
  const from = performance.now();
  if (turning) turn(dt);
  else {
    clock += Math.min(0.1, dt);
    paint(cur, moment());
  }
  pace(dt * 1000, from);
  $("app").classList.toggle("plain", gl === null);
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
  if (S.length === 2) return choose();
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
// The checklist: ticked ones are shown. A section's own box ticks or clears all of it.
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
  if (!cur || !picks.minutes || S.length === 2) deal();
  build(at);
};
// Get the app: puts the page on the home screen, from phones and tablets only. Some Android browsers give the page an install box to open; the others, and Apple, only let it say how.
// The browser inside another app, like Facebook or TikTok, can't do it, so there the button opens the page in the real one, which then says how.
const ua = navigator.userAgent,
  apple = "standalone" in navigator && navigator.maxTouchPoints > 1,
  android = finger.matches && /Android/.test(ua),
  // Such a browser also has no sharing (Android) or no offline part (iPhone). The Safari and Chrome views that some apps open links in have both, and can add the page themselves.
  inApp = /FBA[NV]|FB_IAB|MetaIAB|Instagram|; wv\)/.test(ua) || !((android ? "share" : "serviceWorker") in navigator),
  added = navigator.standalone || matchMedia("(display-mode:standalone)").matches,
  LIVE = "www.cedricscheerlinck.com/openstretch/?get",
  real = android
    ? `intent://${LIVE}#Intent;scheme=https;end`
    : /Instagram/.test(ua)
      ? "instagram://extbrowser/?url=" + encodeURIComponent("https://" + LIVE)
      : "x-safari-https://" + LIVE;
let install; // Android's box, when the browser has one ready
const getting = () => {
  $("get").hidden = added || !(apple || android);
  $("ios").hidden = !apple || inApp;
  $("android").hidden = !android || inApp || !!install;
  $("now").hidden = !inApp && !install;
  $("now").textContent = install ? "Install" : android ? "Open in your browser" : "Open in Safari";
  $("stuck").hidden = !inApp;
  $("why").hidden = $("source").hidden = !!install; // then it is only the button
};
getting();
if (/CriOS/.test(ua)) $("where").textContent = ", next to the address";
addEventListener("beforeinstallprompt", (e) => {
  if (!android) return;
  e.preventDefault();
  install = e;
  getting();
});
addEventListener("appinstalled", () => ($("get").hidden = true));
const now = () => {
  if (!install) return (location.href = real);
  $("how").close();
  install.prompt();
  install = null; // it opens once; the browser sends another if it can be asked again
  getting();
};
$("now").onclick = now;
$("get").onclick = () => {
  menu();
  pause();
  if (!install) $("how").showModal();
  if (install || inApp) now();
};
// The code that someone beside you can scan. A tap anywhere closes it.
$("share").onclick = () => $("qr").showModal();
$("qr").onclick = () => $("qr").close();
$("how").onclick = (e) => {
  if (e.target === $("how")) $("how").close();
};
$("groups").innerHTML = [
  ["Time", "radio", "time", TIMES.map((n) => [n, n || "All", n ? n + " minutes" : "All"])],
  ["Position", "radio", "place", PLACES.map((p) => [p, p, p])],
  ["Body", "checkbox", "focus", [...AREAS, ""].map((a) => [a, a || "All", a || "All"])],
]
  .map(
    ([title, type, name, list]) =>
      `<div role="${type === "radio" ? "radiogroup" : "group"}" aria-labelledby="by-${name}"><b id="by-${name}">${title}</b>${list.map(([v, t, say]) => `<label><input type="${type}" name="${name}" value="${v}" aria-label="${say}"><span>${t}</span></label>`).join("")}</div>`,
  )
  .join("");
home();
// Sent here from inside another app to get the app: say how. Android first gets a moment to have its box ready, which only a tap can open.
if (location.search === "?get" && !$("get").hidden && !inApp)
  setTimeout(() => cur || $("how").open || $("how").showModal(), android ? 1500 : 0);
// A link that ends in a stretch's id, like #cat-cow, opens at that one.
if (ALL.some((s) => "#" + s.id === location.hash)) {
  today = ALL;
  build(location.hash.slice(1));
}
// ?ending=30 at the end of the address waits at the last seconds of a 30 minute routine, to look at its ending.
const peek = (minutes) => {
  go(S.length - 1, true);
  peeking = 1;
  k = steps.length - 1;
  left = 4;
  spent = minutes * 60 - left;
  prime();
  draw();
};
const asked = +new URLSearchParams(location.search).get("ending");
if (asked > 0) peek(asked);
deck.focus({ preventScroll: true });

navigator.serviceWorker?.register("sw.js").catch(() => {}); // keeps a copy, so it opens offline

// Counts a visit when the page is opened, on the web or from the home screen, but not when the browser asks not to be tracked.
// It says which of the two it was and which page led here; GoatCounter works out the browser and the country, and counts someone who comes back within 8 hours once.
// If it fails, nothing happens and it isn't tried again. It is a POST because sw.js leaves those alone, so it is never saved. Copies at another address send nothing.
const COUNTER = "cedrics"; // the GoatCounter site code. Empty: nothing is sent
if (
  COUNTER &&
  location.hostname === "www.cedricscheerlinck.com" &&
  navigator.doNotTrack !== "1" &&
  !navigator.globalPrivacyControl
)
  fetch(`https://${COUNTER}.goatcounter.com/count?p=/openstretch${added ? "-app" : ""}&r=${encodeURIComponent(document.referrer)}`, {
    method: "POST",
    mode: "no-cors",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { "Accept-Language": "*" }, // instead of the person's own languages
    keepalive: true,
  }).catch(() => {});

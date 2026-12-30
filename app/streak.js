// The streak: how many days in a row someone has stretched. It is kept in this browser only.
// Every stretch gives 24 hours to do the next one, or it is back to 0. Each day gives one star at most; more stretching only starts the 24 hours again.
const DAY = {
  secs: 4.5 * 60, // a routine this long counts; like the endings, nine tenths of five minutes is enough
  short: 60, // so does a whole one that is shorter, from this long
  lasts: 24 * 36e5,
  grace: 2 * 36e5, // a routine that began in time still counts when it ends a little late. After a longer pause it is a new one
  ends: 3 * 36e5, // a new day begins at three in the morning, so a late evening belongs to that evening
};
// n: the number in the star. at: the last time they stretched. star: when the last star came.
// stars: all of them ever, which a missed day doesn't take away. shown: how many of them have been in an ending.
let streak = { n: 0, at: 0, star: 0, stars: 0, shown: 0 },
  run = null; // this routine: when it began, when its timer last ran, for how many seconds, and whether it has given its star
try {
  const saved = JSON.parse(localStorage.streak);
  for (const k in streak) if (Number.isSafeInteger(saved[k]) && saved[k] >= 0) streak[k] = saved[k]; // anything else would break the star
} catch {}
const keepStreak = () => keep("streak", JSON.stringify(streak));
const dayOf = (time) => Math.floor((time - new Date(time).getTimezoneOffset() * 6e4 - DAY.ends) / 864e5);
// How much of the 24 hours is left, from 1 to 0. If the clock was ahead and has been put right, they start now.
const fresh = () => {
  const now = Date.now();
  streak.at = Math.min(streak.at, now);
  streak.star = Math.min(streak.star, now);
  return Math.max(0, 1 - (now - streak.at) / DAY.lasts);
};
// The streak with this routine in it.
const withToday = () => {
  const now = Date.now(),
    on = fresh() || (run?.began - streak.at < DAY.lasts && now - streak.at < DAY.lasts + DAY.grace);
  if (run?.starred || (on && dayOf(now) === dayOf(streak.star))) return { ...streak, at: now };
  return { ...streak, n: on ? streak.n + 1 : 1, at: now, star: now, stars: streak.stars + 1 };
};
// The timer ran for so many seconds. end: that was the end of the routine.
const stretched = (secs, end) => {
  const now = Date.now();
  if (!run || now - run.last > DAY.grace) run = { began: now, secs: 0, starred: false };
  run.last = now;
  run.secs += secs;
  if (run.secs < DAY.secs && !(end && run.secs >= DAY.short)) return;
  streak = withToday();
  run.starred = true;
};
// The star with the number in it: gold when they have just stretched, fading to grey over the 24 hours.
// path: in a box of 100. at: the middle of the number. size: of its letters, for one to four digits.
const STAR = {
  path: "M44.5 10.8Q50.0 3.0 55.5 10.8L65.3 24.8Q68.2 28.9 73.1 30.4L89.4 35.4Q98.5 38.2 92.8 45.8L82.5 59.5Q79.5 63.6 79.6 68.6L79.8 85.8Q80.0 95.3 71.0 92.2L54.8 86.6Q50.0 85.0 45.2 86.6L29.0 92.2Q20.0 95.3 20.2 85.8L20.4 68.6Q20.5 63.6 17.5 59.5L7.2 45.8Q1.5 38.2 10.6 35.4L26.9 30.4Q31.8 28.9 34.7 24.8Z",
  at: [50, 54],
  size: [46, 42, 33, 26],
};
const drawStar = () => {
  const f = fresh(),
    n = f ? streak.n : 0,
    el = $("streak");
  el.style.setProperty("--fresh", `${n ? f * 100 : 0}%`);
  el.setAttribute("aria-label", `${n} day${n === 1 ? "" : "s"} in a row`);
  el.innerHTML = `<path d="${STAR.path}"/><text x="${STAR.at[0]}" y="${STAR.at[1]}" font-size="${STAR.size[Math.min(4, String(n).length) - 1]}" dy=".355em">${n}</text>`;
};

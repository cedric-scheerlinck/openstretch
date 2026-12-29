// Loads the drawing and the scripts outside a browser, for the tools here.
const fs = require("fs"),
  at = __dirname + "/../",
  read = (f) => (fs.existsSync(at + f) ? fs.readFileSync(at + f, "utf8") : "");
module.exports = (holds = true) =>
  new Function(
    "requestAnimationFrame",
    read("figure.js").replace(/document\.createElement\("canvas"\)/, "{addEventListener(){}}") +
      (holds ? read("holds.js") : "") +
      read("moves.js") +
      ";return {MOVES,keepOn,solve,sub,add,mix,dot,unit,mul,cross,legSkin,legCloth,headSkin,trunk,armSkin,inHand}",
  )(() => 0);

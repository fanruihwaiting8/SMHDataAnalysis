// 「回到前高推演」冒烟测试：切出 app.js 里的 btp 代码块，注入真实回测引擎后跑。
var window = this;
load("data.js");
load("backtest.js");
var BT = window.SMH_BT;

var srcAll = readFile("app.js");
try { new Function(srcAll); print("SYNTAX OK app.js"); }
catch (e) { print("SYNTAX FAIL app.js: " + e); throw e; }

var i = srcAll.indexOf("const BTP_TIER_MIN");
var j = srcAll.indexOf("// ---- 「历史上哪一天");
if (i < 0 || j < 0 || j < i) throw new Error("cannot locate btp block");
var block = srcAll.slice(i, j);

var DD = BT.DRAWDOWN_LEVELS, RB = BT.REBOUND_LEVELS;
var ADVICE_W_STEP = 5, HOLD_RATIO = 1;
function holdDaysNow() { return 0; }
function median(a) {
  var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length;
  if (!n) return 0;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}
function fmtPrice(v) { return "$" + Number(v).toFixed(2); }
function fmtMoney(v) { return "$" + Math.round(Number(v)); }
function T(k, p) {
  if (!p) return "[" + k + "]";
  var s = "[" + k;
  Object.keys(p).forEach(function (x) { s += " " + x + "=" + p[x]; });
  return s + "]";
}

var factory = new Function("BT", "DD", "RB", "ADVICE_W_STEP", "HOLD_RATIO",
  "holdDaysNow", "median", "T", "fmtPrice", "fmtMoney",
  block + "\nreturn { btpAnalysis: btpAnalysis, renderBackToPeak: renderBackToPeak, ladderWeight: ladderWeight };");
var M = factory(BT, DD, RB, ADVICE_W_STEP, HOLD_RATIO,
  holdDaysNow, median, T, fmtPrice, fmtMoney);
print("BLOCK OK");

var dd = { 15: 0, 25: 25, 35: 75, 45: 90, 50: 50 };
var rb = { 50: 0, 100: 0, 200: 100 };

function run(name, a, b) {
  var src = { a: a, b: b, na: a, nb: b };
  var st = BT.computeLiveState(a, b, { drawdowns: dd, rebounds: rb });
  var r = M.btpAnalysis(src, st, dd, rb);
  if (!r) { print(name + ": no projection (ok if near highs)"); return; }
  if (!(r.n >= 2)) throw new Error(name + ": too few samples");
  if (!(r.medAmp > 0.5 && r.medAmp < 8)) throw new Error(name + ": amp out of range " + r.medAmp);
  if (!(r.loAmp <= r.medAmp + 1e-9 && r.medAmp <= r.hiAmp + 1e-9)) throw new Error(name + ": quantiles unsorted");
  if (!(r.minAmp <= r.loAmp + 1e-9 && r.hiAmp <= r.maxAmp + 1e-9)) throw new Error(name + ": extremes inside iqr");
  var html = M.renderBackToPeak(src, st, dd, rb, 10000);
  if (html.indexOf("adv.btp.sec") < 0) throw new Error(name + ": no section title");
  if (html.indexOf("{") >= 0) throw new Error(name + ": unresolved placeholder");
  print(name + " tier=" + r.tier + " n=" + r.n + " pending=" + r.pending
    + " need=" + (r.needA * 100).toFixed(1) + "%"
    + " amp med=" + r.medAmp.toFixed(2) + " [" + r.loAmp.toFixed(2) + "~" + r.hiAmp.toFixed(2) + "]"
    + " ext=[" + r.minAmp.toFixed(2) + "~" + r.maxAmp.toFixed(2) + "]"
    + " mult=" + (1 + r.medAmp * r.needA).toFixed(2) + "x"
    + " years med=" + r.medYears.toFixed(2)
    + " | " + r.firstDate + "~" + r.lastDate + " htmlLen=" + html.length);
}

run("SMH/SOXL", "SMH", "SOXL");
run("QQQ/TQQQ", "QQQ", "TQQQ");
print("BTP SMOKE OK");
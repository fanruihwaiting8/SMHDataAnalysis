// 账户追踪模块冒烟测试：切出 app.js 的账户代码块，配上假 DOM + 真实回测引擎跑一遍。
var window = this;
load("data.js");
load("backtest.js");
var BT = window.SMH_BT;

var srcAll = readFile("app.js");
try { new Function(srcAll); print("SYNTAX OK app.js"); }
catch (e) { print("SYNTAX FAIL app.js: " + e); throw e; }

var i = srcAll.indexOf("// ---- 账户追踪（高级模式）----");
var j = srcAll.indexOf("// ---- 事件绑定 ----");
if (i < 0 || j < 0 || j < i) throw new Error("cannot locate acct block");
var block = srcAll.slice(i, j);

// ---- 依赖桩 ----
var SOURCES = {
  SMH: { a: "SMH", b: "SOXL", na: "SMH", nb: "SOXL" },
  QQQ: { a: "QQQ", b: "TQQQ", na: "QQQ", nb: "TQQQ" },
  USD: { a: "SMH", b: "USD", na: "SMH", nb: "USD" },
};
var REC_BY_SOURCE = {
  SMH: { dd: { 15: 0, 25: 25, 35: 75, 45: 90, 50: 50 }, rb: { 50: 0, 100: 0, 200: 100 } },
  QQQ: { dd: { 15: 60, 25: 10, 35: 25, 45: 50, 50: 50 }, rb: { 50: 0, 100: 100, 200: 0 } },
  USD: { dd: { 15: 0, 25: 25, 35: 75, 45: 100, 50: 50 }, rb: { 50: 0, 100: 0, 200: 100 } },
};
var REC_SAFE_BY_SOURCE = {
  SMH: { dd: { 15: 0, 25: 0, 35: 50, 45: 90, 50: 50 }, rb: { 50: 20, 100: 20, 200: 100 } },
  QQQ: { dd: { 15: 0, 25: 25, 35: 75, 45: 50, 50: 50 }, rb: { 50: 20, 100: 100, 200: 100 } },
  USD: { dd: { 15: 0, 25: 0, 35: 50, 45: 100, 50: 50 }, rb: { 50: 0, 100: 0, 200: 100 } },
};
var HOLD_RATIO = 1;

function hashPw(s) {
  var h = 0x811c9dc5;
  for (var i2 = 0; i2 < s.length; i2++) { h ^= s.charCodeAt(i2); h = (h * 0x01000193) >>> 0; }
  var g = 5381;
  for (var j2 = 0; j2 < s.length; j2++) g = ((g * 33) ^ s.charCodeAt(j2)) >>> 0;
  return (h >>> 0).toString(16) + "-" + (g >>> 0).toString(16) + "-" + s.length;
}
function fmtMoney(v) { return "$" + Math.round(Number(v)); }
function fmtPct(v) { return (v * 100).toFixed(1) + "%"; }
function fmtBigPct(v) { return (v * 100).toFixed(1) + "%"; }
function T(k, p) {
  var s = "[" + k;
  if (p) Object.keys(p).forEach(function (x) { s += " " + x + "=" + p[x]; });
  return s + "]";
}
var _ls = {};
function lsGet(k) { return _ls[k] === undefined ? null : _ls[k]; }
function lsSet(k, v) { _ls[k] = String(v); }

// 极简假 DOM
var _els = {};
function mkEl(id) {
  return {
    id: id, value: "", innerHTML: "", textContent: "", className: "",
    classList: { toggle: function () { } }, focus: function () { },
    addEventListener: function () { },
  };
}
["acctSel", "acctPw", "acctMsg", "acctOut", "acctSub", "acctForm",
  "acctFName", "acctFSrc", "acctFDate", "acctFTotal", "acctFLev", "acctFPw"]
  .forEach(function (id) { _els[id] = mkEl(id); });
function $(id) { return _els[id] || null; }

var factory = new Function(
  "BT", "SOURCES", "REC_BY_SOURCE", "REC_SAFE_BY_SOURCE", "HOLD_RATIO",
  "hashPw", "fmtMoney", "fmtPct", "fmtBigPct", "T", "lsGet", "lsSet", "$", "window",
  block + "\nreturn { compute: acctCompute, render: acctRender, unlock: acctUnlock,"
  + " fill: acctFillSel, setList: function (l) { _acctList = l; } };");
var M = factory(BT, SOURCES, REC_BY_SOURCE, REC_SAFE_BY_SOURCE, HOLD_RATIO,
  hashPw, fmtMoney, fmtPct, fmtBigPct, T, lsGet, lsSet, $, window);
print("BLOCK OK");

function run(name, srcKey, date, total, lev) {
  var acc = { id: "t1", name: name, src: srcKey, date: date, total: total, lev: lev, pw: hashPw("1234") };
  var c = M.compute(acc);
  if (c.capA + c.capB !== total) throw new Error(name + ": capA+capB != total");
  M.render(acc);
  var html = _els.acctOut.innerHTML;
  if (!html || html.indexOf("<table>") < 0) throw new Error(name + ": no table rendered");
  if (html.indexOf("{") >= 0) throw new Error(name + ": unresolved placeholder");
  var rows = html.split("<tr").length - 2; // 减掉表头那一行
  if (rows !== 4) throw new Error(name + ": expect 4 rows, got " + rows);
  if (html.indexOf('class="best"') < 0) throw new Error(name + ": no best row");
  var d = c.aggr.equityDates;
  var fin = function (eq) { return eq[eq.length - 1]; };
  print(name + " " + srcKey + " " + date + " cap=" + c.capA + "/" + c.capB
    + " " + d[0] + "~" + d[d.length - 1] + " n=" + d.length
    + " | aggr=" + Math.round(fin(c.aggr.equityStrategy))
    + " safe=" + Math.round(fin(c.safe.equityStrategy))
    + " holdA=" + Math.round(fin(c.aggr.equityHoldA))
    + " holdB=" + Math.round(fin(c.aggr.equityHoldB)));
}

run("牛市起点", "SMH", "2020-01-02", 100000, 50);
run("熊市起点", "SMH", "2022-01-03", 100000, 30);
run("纳指组", "QQQ", "2021-06-01", 50000, 100);
run("USD组", "USD", "2023-01-03", 80000, 0);

// 解锁路径：错密码不出结果，对密码出结果
M.setList([{ id: "t1", name: "ACC", src: "SMH", date: "2022-01-03", total: 100000, lev: 50, pw: hashPw("abcd") }]);
_els.acctSel.value = "t1";
_els.acctOut.innerHTML = "";
_els.acctPw.value = "wrong";
M.unlock();
if (_els.acctOut.innerHTML) throw new Error("wrong password should not render");
if (_els.acctMsg.textContent.indexOf("wrongPw") < 0) throw new Error("no wrongPw message");
_els.acctPw.value = "abcd";
M.unlock();
if (_els.acctOut.innerHTML.indexOf("<table>") < 0) throw new Error("correct password should render");
if (lsGet("smh_acct_last") !== "t1") throw new Error("last account not persisted");
print("UNLOCK OK");
print("ACCT SMOKE OK");
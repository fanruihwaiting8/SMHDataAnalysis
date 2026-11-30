// 建仓日期三段下拉冒烟：切出 app.js 的 DateSel 实现，配假 DOM 验证
// 填充/联动/取值都正常（原生 input[type=date] 在部分浏览器点不开，已改用这套下拉）。
var window = this;
load("data.js");
load("backtest.js");
var BT = window.SMH_BT;

var srcAll = readFile("app.js");
var i = srcAll.indexOf("function DateSel(");
var j = srcAll.indexOf("let startSel, endSel;");
if (i < 0 || j < 0 || j < i) throw new Error("cannot locate DateSel block");
var block = srcAll.slice(i, j);

function T(k, p) {
  if (k === "date.year") return p.y + "年";
  if (k === "date.month") return p.m + "月";
  if (k === "date.day") return p.d + "日";
  return k;
}

function mkSel(cls) {
  return {
    cls: cls, value: "", innerHTML: "", _h: [],
    addEventListener: function (t, f) { if (t === "change") this._h.push(f); },
    fire: function () { this._h.forEach(function (f) { f(); }); },
    count: function () { return this.innerHTML.split("<option").length - 1; },
  };
}
var ys = mkSel("d-y"), ms = mkSel("d-m"), ds = mkSel("d-d");
var box = { querySelector: function (s) { return { ".d-y": ys, ".d-m": ms, ".d-d": ds }[s]; } };
var hidden = { value: "" };
function $(id) { return id === "acctDateSel" ? box : (id === "acctFDate" ? hidden : null); }

var factory = new Function("T", "$", block + "\nreturn DateSel;");
var DateSel = factory(T, $);

var changed = 0;
var sel = DateSel("acctDateSel", "acctFDate", function () { changed++; });

var all = BT.commonDates("SMH", "SOXL");
if (!all.length) throw new Error("no common dates");
var last = all[all.length - 1];

// 1) 初次填充：默认停在最后一个交易日，三段下拉都要有选项
sel.setDates(all, last, false);
if (hidden.value !== last) throw new Error("init value != last: " + hidden.value);
if (ys.count() < 2 || ms.count() < 1 || ds.count() < 1) throw new Error("empty option list");
print("init " + hidden.value + " years=" + ys.count() + " months=" + ms.count() + " days=" + ds.count());

// 2) 换年：月/日跟着重填，取值落到该年第一个有效交易日
ys.value = "2022"; ys.fire();
if (hidden.value.indexOf("2022-") !== 0) throw new Error("year switch failed: " + hidden.value);
if (all.indexOf(hidden.value) < 0) throw new Error("year switch -> invalid date");
print("pick year 2022 -> " + hidden.value);

// 3) 换月
ms.value = "06"; ms.fire();
if (hidden.value.indexOf("2022-06-") !== 0) throw new Error("month switch failed: " + hidden.value);
if (all.indexOf(hidden.value) < 0) throw new Error("month switch -> invalid date");
print("pick month 06 -> " + hidden.value);

// 4) 换日：必须精确命中用户选的那一天
var days = all.filter(function (d) { return d.indexOf("2022-06-") === 0; });
var want = days[days.length - 1];
ds.value = want.slice(8, 10); ds.fire();
if (hidden.value !== want) throw new Error("day switch failed: " + hidden.value + " want " + want);
print("pick day " + ds.value + " -> " + hidden.value);

// 5) 换组合(QQQ)后保留旧值：旧值在新集合里就不动
var qqq = BT.commonDates("QQQ", "TQQQ");
sel.setDates(qqq, qqq[qqq.length - 1], true);
if (qqq.indexOf(hidden.value) >= 0 && hidden.value !== want) throw new Error("kept value changed unexpectedly");
if (qqq.indexOf(hidden.value) < 0) throw new Error("value not in new set: " + hidden.value);
print("switch source -> " + hidden.value + " (changes=" + changed + ")");

print("ACCTDATE SMOKE OK");
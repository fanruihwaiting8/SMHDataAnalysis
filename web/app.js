// 页面交互：表单渲染、回测触发、图表 / 指标 / 交易表更新
(function () {
  const BT = window.SMH_BT;
  const DD = BT.DRAWDOWN_LEVELS, RB = BT.REBOUND_LEVELS;

  // 数据源 -> (基准key, 杠杆key, 显示名)
  const SOURCES = {
    SMH: { a: "SMH", b: "SOXL", na: "SMH", nb: "SOXL" },
    QQQ: { a: "QQQ", b: "TQQQ", na: "QQQ", nb: "TQQQ" },
    USD: { a: "SMH", b: "USD", na: "SMH", nb: "USD" },
  };
  // 推荐参数（tools/optimize_robust_bands.py 三段式搜索结果：
  //   Phase 1 带护栏的全网格（最大回撤上限 + 深档留弹药额度）
  //   Phase 2 多起点鲁棒性评估（17 个年初起点的中位/最差）
  //   Phase 3 近优鲁棒集合 -> 每档取值区间 + 区间中心
  // 取「区间中心」作为推荐单点，并在页面上同时展示整个推荐区间。
  // 与早期「收益最大化单点」相比，末值略降但多起点最差情形大幅改善
  //（SMH 组：2065.7x/最差 0.87x -> 1893.3x/最差 9.02x）。
  // 与 main.py 的 DATA_SOURCES 推荐值保持一致。
  const REC_DD = { 15: 0, 25: 25, 35: 75, 45: 90, 50: 50 };
  const REC_RB = { 50: 0, 100: 0, 200: 100 };
  // 按数据源区分的推荐参数（未列出的源回退到上面的 REC_DD/REC_RB）
  const REC_BY_SOURCE = {
    // SMH/SOXL（全量 2010-03-11 起，护栏 cap 82%）：
    // 全窗 1893.3x / -78.7%，多起点中位 391.7x、最差 9.02x
    SMH: {
      dd: { 15: 0, 25: 25, 35: 75, 45: 90, 50: 50 },
      rb: { 50: 0, 100: 0, 200: 100 },
    },
    // QQQ/TQQQ（全量 2010-02-11 起，护栏 cap 75%）：
    // 全窗 234.5x / -68.5%，多起点中位 26.1x、最差 1.84x
    QQQ: {
      dd: { 15: 60, 25: 10, 35: 25, 45: 50, 50: 50 },
      rb: { 50: 0, 100: 100, 200: 0 },
    },
    // SMH/USD（近 10 年窗口，护栏 cap 60%）：
    // 10 年 116.7x / -57.9%，多起点中位 44.5x、最差 5.81x
    USD: {
      dd: { 15: 0, 25: 25, 35: 75, 45: 100, 50: 50 },
      rb: { 50: 0, 100: 0, 200: 100 },
    },
  };
  // 推荐区间：[下限, 上限, 中心]（单位 %）。
  // 区间含义 = 护栏约束下，末值仍在最优值 85% 以上、且多起点最差情形不低于
  // 最优组最差值 70% 的全部近优鲁棒方案在该档上出现过的取值范围。
  // 上下限相等表示该档在所有近优方案里取值一致（强约束档）。
  const REC_BANDS = {
    SMH: {
      dd: { 15: [0, 0], 25: [0, 25], 35: [50, 75], 45: [50, 100], 50: [25, 75] },
      rb: { 50: [0, 0], 100: [0, 0], 200: [100, 100] },
    },
    QQQ: {
      dd: { 15: [50, 75], 25: [0, 25], 35: [0, 50], 45: [25, 75], 50: [25, 75] },
      rb: { 50: [0, 0], 100: [100, 100], 200: [0, 0] },
    },
    USD: {
      dd: { 15: [0, 0], 25: [0, 25], 35: [50, 75], 45: [75, 100], 50: [25, 75] },
      rb: { 50: [0, 0], 100: [0, 0], 200: [100, 100] },
    },
  };

  // ---- 稳健档推荐（tools/optimize_robust_bands.py 的 robust 口径）----
  // 与上面的「激进档」同一套三段式搜索，区别有两点：
  //   1) 回撤护栏收紧（SMH 82%->60%，QQQ 75%->55%，USD 60%->52%）
  //   2) 排序目标从「多起点中位倍数」换成「倍数 / 最大回撤」的风险调整口径
  // 只收紧护栏是不够的——目标仍是收益最大时，「尽量晚减、一次减完」永远胜出，
  // 减仓档会退化成 0/0/100。换成风险调整口径后，渐进减仓（如 20/20/100）才
  // 被选出来：回撤明显下降，最差情形几乎不变，代价是中位收益下降。
  const REC_SAFE_BY_SOURCE = {
    // SMH/SOXL 近 10 年：全窗 133.5x / -56.8%，多起点中位 39.3x、最差 7.21x
    SMH: {
      dd: { 15: 0, 25: 0, 35: 50, 45: 90, 50: 50 },
      rb: { 50: 20, 100: 20, 200: 100 },
    },
    // QQQ/TQQQ 近 10 年：全窗 23.4x / -54.9%，多起点中位 7.7x、最差 2.08x
    QQQ: {
      dd: { 15: 0, 25: 25, 35: 75, 45: 50, 50: 50 },
      rb: { 50: 20, 100: 100, 200: 100 },
    },
    // SMH/USD 近 10 年：全窗 102.2x / -51.7%，多起点中位 39.9x、最差 5.62x
    // 该组杠杆端只有 2 倍、本身回撤就小，风险调整口径下减仓档仍停在 0/0/100。
    USD: {
      dd: { 15: 0, 25: 0, 35: 50, 45: 100, 50: 50 },
      rb: { 50: 0, 100: 0, 200: 100 },
    },
  };
  const REC_SAFE_BANDS = {
    SMH: {
      dd: { 15: [0, 0], 25: [0, 0], 35: [50, 50], 45: [75, 100], 50: [25, 75] },
      rb: { 50: [20, 20], 100: [20, 20], 200: [100, 100] },
    },
    QQQ: {
      dd: { 15: [0, 0], 25: [25, 25], 35: [75, 75], 45: [25, 75], 50: [25, 75] },
      rb: { 50: [20, 40], 100: [80, 100], 200: [100, 100] },
    },
    USD: {
      dd: { 15: [0, 0], 25: [0, 0], 35: [25, 50], 45: [75, 100], 50: [25, 75] },
      rb: { 50: [0, 0], 100: [0, 20], 200: [100, 100] },
    },
  };
  // 两档在「近 10 年、一次性投入、默认 50:50 起步」口径下的历史表现，
  // 用于切换时给一句直观对比（倍数 / 最大回撤）。
  const REC_STATS = {
    SMH: { aggr: [318.3, -72.7], safe: [133.5, -56.8] },
    QQQ: { aggr: [21.6, -60.9], safe: [23.4, -54.9] },
    USD: { aggr: [116.7, -57.9], safe: [102.2, -51.7] },
  };

  // 每月定投比例（占「基准端+杠杆端」起始资金之和的百分比）。
  // 勾上页面的「每月定投」后，每月第一个交易日注入 起始资金 × DCA_PCT%，
  // 注入额全部买入基准端（是否换成杠杆端仍由回撤档位规则决定）。
  const DCA_PCT = 1;
  // 定投口径下重新做的网格搜索结果（optimize_group_10y.py 的定投模式，
  // 全量历史窗口、起始 20000+20000、每月注入 400，目标同样是末日总资金最大化）。
  // 该脚本跑的是 21^5=4,084,101 组补仓档位全网格 × 3 个减仓起点 × 迭代收敛，
  // 并与逐日实现对拍一致（差值 0），不会像早期 tools/optimize_dca.js 的
  // 「粗搜→细搜→单次收敛」那样陷入局部最优。
  // 与一次性投入相比，主要差别是深档（-45%/-50%）的价值上升：
  // 持续有新钱流入基准端，深跌时仍有弹药可换，故深档被激活为 100%。
  const REC_DCA_BY_SOURCE = {
    // SMH/SOXL：2010-03-11 起全量，final 143,701,997（同口径不调仓 3,834,582）
    SMH: {
      dd: { 15: 0, 25: 60, 35: 100, 45: 100, 50: 0 },
      rb: { 50: 0, 100: 0, 200: 100 },
    },
    // QQQ/TQQQ：2010-02-11 起全量，final 21,905,670（同口径不调仓 6,343,827）
    QQQ: {
      dd: { 15: 90, 25: 0, 35: 100, 45: 0, 50: 0 },
      rb: { 50: 0, 100: 100, 200: 0 },
    },
    // SMH/USD：2007-02-01 起全量，final 31,480,328（同口径不调仓 3,962,385）
    USD: {
      dd: { 15: 0, 25: 100, 35: 0, 45: 0, 50: 100 },
      rb: { 50: 0, 100: 0, 200: 100 },
    },
  };

  const $ = (id) => document.getElementById(id);
  const chart = echarts.init($("chart"), "dark");
  const dcaOn = () => !!($("dca") && $("dca").checked);
  // 当前生效的每月注入金额（未勾选定投时为 0）
  function monthlyPctNow() { return dcaOn() ? DCA_PCT : 0; }

  // 时间兜底（默认关闭）：连续持有杠杆端满 N 个交易日仍未触发任何反弹减仓档时，
  // 强制把杠杆端全部换回基准端。它只是风险上限工具——历史回测中是纯成本
  // （末值明显下降），所以不写进推荐参数，只在用户主动勾选时生效。
  const HOLD_RATIO = 1;     // 触发时的换回比例（1 = 全撤）
  function holdDaysNow() {
    if (!$("holdOn") || !$("holdOn").checked) return 0;
    const n = Math.floor(+($("holdDays") && $("holdDays").value) || 0);
    return n > 0 ? n : 0;
  }

  function numOf(id, dflt, min, max) {
    const el = $(id);
    let v = el ? +el.value : NaN;
    if (!isFinite(v)) v = dflt;
    if (min != null) v = Math.max(min, v);
    if (max != null) v = Math.min(max, v);
    return v;
  }

  // ---- 下拉式日期选择器：年/月/日三段下拉 <-> 隐藏 input(YYYY-MM-DD) 双向同步 ----
  // 用可选交易日集合(setDates)约束：只列出区间内真实存在数据的年/月/日，
  // 选年即可一键跳转，无需像原生日历那样逐月点箭头。
  function DateSel(selId, hiddenId, onChange) {
    const box = $(selId);
    const ys = box.querySelector(".d-y");
    const ms = box.querySelector(".d-m");
    const ds = box.querySelector(".d-d");
    const hidden = $(hiddenId);
    let all = [];          // 有效日期字符串数组(升序)
    let set = new Set();   // 快速判定某 YYYY-MM-DD 是否有效

    const pad = (n) => String(n).padStart(2, "0");
    const opt = (v, t) => `<option value="${v}">${t}</option>`;

    // 找 >= wanted 的最近有效日；没有则取 <= wanted 的最近有效日
    function nearest(wanted) {
      if (set.has(wanted)) return wanted;
      let up = null, down = null;
      for (const d of all) { if (d >= wanted) { up = d; break; } down = d; }
      return up || down || (all[0] || "");
    }

    function years() {
      const seen = new Set();
      return all.map((d) => d.slice(0, 4)).filter((y) => !seen.has(y) && seen.add(y));
    }
    function monthsOf(y) {
      const seen = new Set();
      return all.filter((d) => d.startsWith(y + "-"))
        .map((d) => d.slice(5, 7)).filter((m) => !seen.has(m) && seen.add(m));
    }
    function daysOf(y, m) {
      return all.filter((d) => d.startsWith(`${y}-${m}-`)).map((d) => d.slice(8, 10));
    }

    function fillYears() { ys.innerHTML = years().map((y) => opt(y, T("date.year", { y: y }))).join(""); }
    function fillMonths(y) { ms.innerHTML = monthsOf(y).map((m) => opt(m, T("date.month", { m: +m }))).join(""); }
    function fillDays(y, m) { ds.innerHTML = daysOf(y, m).map((d) => opt(d, T("date.day", { d: +d }))).join(""); }

    // 把三段下拉对齐到某个有效日期
    function setValue(dateStr) {
      const v = nearest(dateStr);
      if (!v) { hidden.value = ""; return; }
      const [y, m, d] = v.split("-");
      fillYears(); ys.value = y;
      fillMonths(y); ms.value = m;
      fillDays(y, m); ds.value = d;
      hidden.value = v;
    }

    function current() { return `${ys.value}-${ms.value}-${ds.value}`; }

    ys.addEventListener("change", () => {
      const y = ys.value;
      fillMonths(y); const m = ms.value = monthsOf(y)[0];
      fillDays(y, m); ds.value = daysOf(y, m)[0];
      hidden.value = nearest(current()); onChange && onChange();
    });
    ms.addEventListener("change", () => {
      const y = ys.value, m = ms.value;
      fillDays(y, m); ds.value = daysOf(y, m)[0];
      hidden.value = nearest(current()); onChange && onChange();
    });
    ds.addEventListener("change", () => {
      hidden.value = nearest(current()); onChange && onChange();
    });

    return {
      // 重设可选日期集合；keepVal=true 时尽量保留旧值(切数据源且旧值仍在区间内)
      setDates(dates, fallback, keepVal) {
        all = dates.slice(); set = new Set(all);
        const old = hidden.value;
        setValue(keepVal && old && set.has(old) ? old : fallback);
      },
      get value() { return hidden.value; },
      set value(v) { setValue(v); },
    };
  }

  let startSel, endSel;

  // ---- 动态生成补仓/减仓输入框 ----
  function buildInputs() {
    $("ddRow").innerHTML = DD.map((lv) =>
      `<div class="field"><label>${T("inp.ddLabel", { lv: lv })}</label>
       <input class="dd" data-lv="${lv}" type="number" value="${REC_DD[lv]}" />
       <div class="band" id="ddBand-${lv}"></div>
       <div class="trig" id="ddTrig-${lv}"></div>
       <div class="hist" id="ddHist-${lv}"></div></div>`
    ).join("");
    $("rbRow").innerHTML = RB.map((lv) =>
      `<div class="field"><label>${T("inp.rbLabel", { lv: lv })}</label>
       <input class="rb" data-lv="${lv}" type="number" value="${REC_RB[lv]}" />
       <div class="band" id="rbBand-${lv}"></div>
       <div class="trig" id="rbTrig-${lv}"></div>
       <div class="hist" id="rbHist-${lv}"></div></div>`
    ).join("");
    updateBands();
  }

  // 在每个档位输入框下方显示该档的「推荐区间」，并在当前值越界时变橙提示。
  // 区间按一次性投入口径搜索得到；勾选每月定投时推荐单点会变，区间仅作参考。
  function updateBands() {
    const src = $("source") ? $("source").value : "SMH";
    const tbl = recStyle() === "safe" ? REC_SAFE_BANDS : REC_BANDS;
    const band = tbl[src] || tbl.SMH || REC_BANDS.SMH;
    const rec = recOf(src, false);
    [["dd", DD], ["rb", RB]].forEach(([kind, levels]) => {
      levels.forEach((lv) => {
        const el = $(`${kind}Band-${lv}`);
        if (!el) return;
        const b = band[kind] && band[kind][lv];
        if (!b) { el.innerHTML = ""; return; }
        const c = rec[kind][lv];
        el.innerHTML = T("band." + kind, { lo: b[0], hi: b[1], c: c });
        const inp = document.querySelector(`.${kind}[data-lv="${lv}"]`);
        const v = inp ? (+inp.value || 0) : c;
        const out = v < b[0] || v > b[1];
        el.classList.toggle("out", out);
        el.title = out ? T("band.out", { lo: b[0], hi: b[1] }) : "";
      });
    });
  }

  function readParams() {
    const dd = {}, rb = {};
    document.querySelectorAll(".dd").forEach((el) => dd[+el.dataset.lv] = +el.value || 0);
  document.querySelectorAll(".rb").forEach((el) => rb[+el.dataset.lv] = +el.value || 0);
    return { dd, rb };
  }

  // 把当前数据源的推荐档位填入补仓/减仓输入框（与桌面 GUI 行为一致）
  // 勾上「每月定投」时改用定投口径重新优化出的推荐参数。
  // 一次性投入口径下还分「激进 / 稳健」两套（见 REC_BY_SOURCE / REC_SAFE_BY_SOURCE），
  // 由页面上的推荐风格下拉决定；定投口径只有一套，不随该下拉变化。
  function recStyle() {
    const el = $("recStyle");
    return el && el.value === "safe" ? "safe" : "aggr";
  }
  function recOf(srcKey, dca) {
    if (dca) {
      return REC_DCA_BY_SOURCE[srcKey]
        || REC_BY_SOURCE[srcKey] || { dd: REC_DD, rb: REC_RB };
    }
    const table = recStyle() === "safe" ? REC_SAFE_BY_SOURCE : REC_BY_SOURCE;
    return table[srcKey] || REC_BY_SOURCE[srcKey] || { dd: REC_DD, rb: REC_RB };
  }
  // 推荐风格切换后的提示：两档在近 10 年口径下的倍数 / 最大回撤对比
  function renderRecStyleNote() {
    const el = $("recStyleNote");
    if (!el) return;
    const srcKey = $("source") ? $("source").value : "SMH";
    const st = REC_STATS[srcKey];
    if (!st) { el.textContent = ""; return; }
    // 定投口径的推荐只有一套，此时下拉不生效，直接说明一句
    if (dcaOn()) { el.textContent = T("rec.style.dcaNote"); return; }
    const style = recStyle();
    const cur = st[style], other = st[style === "safe" ? "aggr" : "safe"];
    el.textContent = T("rec.style.note", {
      name: T("rec.style." + style),
      mult: cur[0].toLocaleString(undefined, { maximumFractionDigits: 1 }),
      mdd: cur[1].toFixed(1),
      omult: other[0].toLocaleString(undefined, { maximumFractionDigits: 1 }),
      omdd: other[1].toFixed(1),
    });
  }
  function fillRecommend() {
    const rec = recOf($("source").value, dcaOn());
    document.querySelectorAll(".dd").forEach((el) => el.value = rec.dd[+el.dataset.lv]);
    document.querySelectorAll(".rb").forEach((el) => el.value = rec.rb[+el.dataset.lv]);
    updateBands();
    renderRecStyleNote();
  }
  // ---- 起始日在历史价格空间中的位置 ----
  // phaseTimeline 的 peak / activeTrough 是从数据最早一天累积的，正好能回答
  // 「我选的起始日，当时价格处在历史的什么位置」。
  const _tlCache = {};
  function timelineOf(src) {
    const k = src.a + "|" + src.b;
    if (!_tlCache[k]) _tlCache[k] = BT.phaseTimeline(src.a, src.b) || [];
    return _tlCache[k];
  }
  function startPosition(src) {
    const tl = timelineOf(src);
    if (!tl.length) return null;
    const sd = $("startDate").value || null;
    let rec = null;
    if (sd) {
      for (let i = 0; i < tl.length; i++) {
        if (tl[i].date >= sd) { rec = tl[i]; break; }
      }
      if (!rec) rec = tl[tl.length - 1];
    } else {
      rec = tl[0];
    }
    // 起始日之前（含当日）的历史分位：当日价高于多少比例的历史交易日
    let le = 0, n = 0;
    for (let i = 0; i < tl.length && tl[i].index <= rec.index; i++) {
      n++; if (tl[i].price <= rec.price) le++;
    }
    return { rec, pctile: n ? (le / n) * 100 : 0, nDays: n };
  }
  // 把「起始日已有的回撤」按补仓档位预先推演一遍，得到开局就该持有的杠杆端比例。
  // 逻辑与引擎一致：每档卖掉当时基准端市值的 dd[lv]% 换成杠杆端。
  function allocFromPosition(dd, ddPct) {
    let remain = 100, wB = 0;
    const fired = [];
    DD.forEach((lv) => {
      if (ddPct >= lv && (dd[lv] || 0) > 0) {
        const amt = remain * dd[lv] / 100;
        remain -= amt; wB += amt; fired.push(lv);
      }
    });
    return { wA: remain, wB, fired };
  }

  // 两端投入框下方的建议配比：结合「起始日处在历史价格空间的什么位置」与当前补仓档位
  // （默认即推荐参数），折算出建议的开局金额。
  // 基线结论来自多起点网格回测：从高位起步时全放基准端最优（策略会在下跌中自动换杠杆，
  // 开局持杠杆只是白担损耗）；起始日本身已深度回撤时，按已越过的档位开局就持杠杆。
  function renderAllocTip() {
    const ha = $("hintA"), hb = $("hintB");
    if (!ha || !hb) return;
    const srcKey = $("source").value;
    const src = SOURCES[srcKey];
    const total = (+$("capA").value || 0) + (+$("capB").value || 0);
    if (!(total > 0)) {
      ha.className = "allocHint dim"; hb.className = "allocHint dim";
      ha.textContent = T("alloc.needCapital"); hb.textContent = "";
      return;
    }
    let pos = null;
    try { pos = startPosition(src); } catch (e) { pos = null; }
    let dd = null;
    try { dd = readParams().dd; } catch (e) { dd = null; }
    if (!dd) dd = recOf(srcKey, dcaOn()).dd;
    const wB = pos ? Math.round(allocFromPosition(dd, pos.rec.ddPct).wB) : 0;
    const wA = 100 - wB;
    const m = (p) => fmtMoney(Math.round(total * p / 100));
    ha.className = "allocHint"; hb.className = "allocHint";
    ha.textContent = T("alloc.suggest", { m: m(wA), p: wA });
    hb.textContent = T("alloc.suggest", { m: m(wB), p: wB });
  }
  // 只在建议已经展示过（用户点过「初始配比推荐」）时才同步刷新，避免未点按钮就自动出现
  function refreshAllocTip() {
    const ha = $("hintA");
    if (ha && ha.textContent) renderAllocTip();
  }


  // 定投勾选后，在参数区下方列出「一次性投入推荐」与「定投推荐」的档位对比，
  // 差异档位高亮，方便直接看出定投条件下该怎么调加减仓比例。
  function renderDcaRec() {
    const box = $("dcaRec");
    if (!box) return;
    const wrap = $("dcaWrap");
    if (wrap) wrap.classList.toggle("on", dcaOn());
    if (!dcaOn()) { box.style.display = "none"; box.innerHTML = ""; return; }
    const srcKey = $("source").value;
    const src = SOURCES[srcKey];
    const one = recOf(srcKey, false), dca = recOf(srcKey, true);
    const total = (+$("capA").value || 0) + (+$("capB").value || 0);
    const row = (label, a, b) => {
      const cls = a === b ? "" : " class=\"hit\"";
      return `<tr><td>${label}</td><td>${a}%</td><td${cls}>${b}%</td></tr>`;
    };
    const rows = DD.map((lv) => row(T("dca.rec.rowDd", { lv }), one.dd[lv], dca.dd[lv]))
      .concat(RB.map((lv) => row(T("dca.rec.rowRb", { lv }), one.rb[lv], dca.rb[lv])));
    box.innerHTML = '<div class="note" style="margin-bottom:8px">'
      + T("dca.rec.note1", { pct: DCA_PCT })
      + (total > 0 ? T("dca.rec.note2", { amt: fmtMoney(total * DCA_PCT / 100) }) : "")
      + T("dca.rec.note3", { na: src.na, nb: src.nb })
      + T("dca.rec.note4")
      + `</div><table><thead><tr><th>${T("dca.rec.th.level")}</th><th>${T("dca.rec.th.one")}</th>`
      + `<th>${T("dca.rec.th.dca", { pct: DCA_PCT })}</th></tr></thead><tbody>`
      + rows.join("") + "</tbody></table>";
    box.style.display = "";
  }

  // 勾选框右侧：截止回测末日为止，实际已注入的定投总额（期数 × 每月金额），
  // 并给出「起始本金 + 定投 = 累计投入」，避免只看最终资金时忽略陆续投进去的钱。
  // 用回测返回的真实现金流（flows）统计，而不是按月份数估算，口径与引擎完全一致。
  function renderDcaSum(res) {
    const el = $("dcaSum");
    if (!el) return;
    if (!dcaOn() || !res || !res.flows || !(res.monthlyCash > 0)) {
      el.style.display = "none"; el.innerHTML = ""; return;
    }
    let n = 0, sum = 0;
    for (let i = 1; i < res.flows.length; i++) {
      const f = res.flows[i];
      if (f > 0) { n++; sum += f; }
    }
    const principal = (res.totalInvested || 0) - sum;
    const lastDate = res.equityDates[res.equityDates.length - 1];
    el.innerHTML = T("dca.sum", {
      date: lastDate,
      sum: fmtMoney(sum),
      n: n,
      per: fmtMoney(res.monthlyCash),
      principal: fmtMoney(principal),
      total: fmtMoney(res.totalInvested),
    });
    el.style.display = "";
  }

  function fmtMoney(v) {
    return "$" + Math.round(v).toLocaleString("en-US");
  }  function fmtPct(v) { return (v * 100).toFixed(1) + "%"; }

  // 累计涨跌幅可能是上万倍（如 10 年 +100000%），大数字加千分位并省略小数，便于阅读
  function fmtBigPct(v) {
    const p = v * 100;
    return Math.abs(p) >= 1000
      ? Math.round(p).toLocaleString("en-US") + "%"
      : p.toFixed(1) + "%";
  }

  // tooltip 用的「大概涨跌幅」：只求方便横向对比，不追求精确。
  // 分母是当日累计投入成本。涨幅动辄上千倍时百分数会长到挤爆 tooltip，
  // 因此超过 +1000% 改用「×倍数」表示（如 ×2,677）。
  function fmtRoughRet(v, cost) {
    if (!(cost > 0)) return "—";
    const r = v / cost;
    const p = (r - 1) * 100;
    if (Math.abs(p) >= 1000) {
      return "×" + (r >= 100 ? Math.round(r).toLocaleString("en-US") : r.toFixed(1));
    }
    if (Math.abs(p) >= 10) return (p >= 0 ? "+" : "") + Math.round(p) + "%";
    return (p >= 0 ? "+" : "") + p.toFixed(1) + "%";
  }

  // ---- 更新数据源可选日期范围提示 ----
  // resetDates=true 时（如切换数据源）强制把起止日对齐到新区间的两端，
  // 否则切到区间更宽的组合时旧的较晚日期不会被重置，看起来像"没生效"。
  function updateRange(resetDates) {
    const src = SOURCES[$("source").value];
    const common = BT.commonDates(src.a, src.b);
    if (common.length) {
      const lo = common[0], hi = common[common.length - 1];
      // 起止日各自喂入有效交易日集合：起始日默认落到 lo，截止日默认落到 hi。
      // 非强制重置时(切到更宽区间)尽量保留旧值，越界则由 DateSel 自动兜底到最近有效日。
      startSel.setDates(common, lo, !resetDates);
      endSel.setDates(common, hi, !resetDates);
      $("rangeNote").textContent = T("range.note", { lo: lo, hi: hi, n: common.length });
    }
  }

  // ---- 实时状态：当前价 vs 峰值跌幅 / 底部涨幅 + 各档触发价 ----
  // 与桌面 GUI 的「计算触发价」按钮等价，但在网页上始终自动显示，无需点击。
  // 触发价只取决于价格基准（peak / 有效底部），与投入资金和换仓比例无关，
  // 因此切换数据源时才需要重算，改资金/比例不影响。
  //
  // 关键：展示前先分清「当前处于下跌还是上涨阶段」，否则会给出误导性价格——
  // · 现价距峰值回撤未达 25%（创新高 / 高位回调）→ 有效底部还是上一轮下跌留下的，
  //   减仓触发价早被现价穿过，必须标注「暂不适用」，等跌出新底部才重新计时；
  // · 已进入深度回撤 / 底部反弹 → 本轮已触发过的回撤档不会再次补仓
  //   （须创新高后才重置），也不能照旧展示「跌到 $X 补仓」。
  function fmtPrice(v) { return "$" + v.toFixed(2); }

  function renderLiveState() {
    const src = SOURCES[$("source").value];
    let st = null;
    try { st = BT.computeLiveState(src.a, src.b); } catch (e) { st = null; }
    // 历史涨跌幅小字只依赖全量历史，与实时状态无关，先渲染，避免实时状态算不出来时空白
    renderDdHistory(src);
    renderRbHistory(src);
    if (!st) {
      $("ddStatus").textContent = "";
      $("rbStatus").textContent = "";
      return;
    }
    const ddFired = new Set(st.ddFired);
    const rbFired = new Set(st.rbFired);
    const stale = st.troughStale;
    const head = T("live.head", { date: st.latestDate, phase: st.phaseLabel });

    // 补仓模块顶部：现价较历史最高点的跌幅（创新高当日为 0%）+ 本轮已用掉的档位
    let ddTxt = head + "<br/>" + (st.ddPct <= 0
      ? T("live.dd.atPeak", {
          na: src.na, price: fmtPrice(st.latestPrice), peakDate: st.peakDate,
        })
      : T("live.dd.below", {
          na: src.na, price: fmtPrice(st.latestPrice), peak: fmtPrice(st.peak),
          peakDate: st.peakDate, dd: st.ddPct.toFixed(2),
        }));
    ddTxt += "<br/>" + (st.ddFired.length
      ? T("live.dd.fired", { lvs: st.ddFired.map((lv) => `-${lv}%`).join("/") })
      : T("live.dd.none"));
    $("ddStatus").innerHTML = ddTxt;

    // 减仓模块顶部：有效底部是否还属于本轮，决定触发价有没有参考价值
    let rbTxt;
    if (stale) {
      const need = st.peak * (1 - BT.TROUGH_TRIGGER_PCT / 100.0);
      rbTxt = head + "<br/>" + T("live.rb.stale", {
        trough: fmtPrice(st.activeTrough), troughDate: st.troughDate,
        rb: st.rbPct.toFixed(2), trig: BT.TROUGH_TRIGGER_PCT.toFixed(0),
        need: fmtPrice(need),
      });
    } else {
      rbTxt = head + "<br/>" + (st.rbPct <= 0
        ? T("live.rb.atTrough", {
            na: src.na, price: fmtPrice(st.latestPrice), troughDate: st.troughDate,
          })
        : T("live.rb.above", {
            na: src.na, price: fmtPrice(st.latestPrice),
            trough: fmtPrice(st.activeTrough), troughDate: st.troughDate,
            rb: st.rbPct.toFixed(2),
          }));
      rbTxt += "<br/>" + (st.rbFired.length
        ? T("live.rb.fired", { lvs: st.rbFired.map((lv) => `+${lv}%`).join("/") })
        : T("live.rb.none"));
    }
    $("rbStatus").innerHTML = rbTxt;

    // 各回撤档：跌到多少钱触发补仓 + 距触发还需跌多少
    // 本轮已触发过的档位不再展示触发价，避免误以为跌到该价还会加杠杆。
    DD.forEach((lv) => {
      const el = $(`ddTrig-${lv}`);
      if (!el) return;
      const tp = st.ddTriggerPrices[lv];
      const gap = ((st.latestPrice - tp) / st.latestPrice) * 100.0;
      if (ddFired.has(lv)) {
        el.className = "trig fired";
        el.innerHTML = T("trig.dd.fired", { price: fmtPrice(tp) });
      } else if (gap <= 0) {
        el.className = "trig hit";
        el.innerHTML = T("trig.dd.hit", { price: fmtPrice(tp) });
      } else {
        el.className = "trig";
        el.innerHTML = T("trig.dd.wait", { price: fmtPrice(tp), gap: gap.toFixed(2) });
      }
    });

    // 各反弹档：底部失效时整体标灰，本轮已触发的档位单独标注
    RB.forEach((lv) => {
      const el = $(`rbTrig-${lv}`);
      if (!el) return;
      const tp = st.rbTriggerPrices[lv];
      const gap = ((tp - st.latestPrice) / st.latestPrice) * 100.0;
      if (stale) {
        el.className = "trig stale";
        el.innerHTML = T("trig.rb.stale", { price: fmtPrice(tp) });
      } else if (rbFired.has(lv)) {
        el.className = "trig fired";
        el.innerHTML = T("trig.rb.fired", { price: fmtPrice(tp) });
      } else if (gap <= 0) {
        el.className = "trig hit";
        el.innerHTML = T("trig.rb.hit", { price: fmtPrice(tp) });
      } else {
        el.className = "trig";
        el.innerHTML = T("trig.rb.wait", { price: fmtPrice(tp), gap: gap.toFixed(2) });
      }
    });
  }

  // ---- 减仓档位下方：历史上该档触发时，杠杆端涨了多少 ----
  // 解决的问题：减仓阈值写的是「基准端自有效底部 +200%」，但真正要卖的是杠杆端，
  // 而杠杆端在同一段行情里的涨幅远不止 3 倍（日度复利会放大趋势段的收益）。
  // 这里把历史上每次该档达标时「同一底部日 -> 达标日」的杠杆端涨幅统计出来，
  // 让输入比例时心里有数：卖的是一个已经涨了 N 倍的仓位。
  // 统计跨全量历史，不随上方起止日期变化；数据源切换时重算。
  const _rbHistCache = {};
  function rbHistoryOf(src) {
    const k = src.a + "|" + src.b;
    if (!(k in _rbHistCache)) {
      try { _rbHistCache[k] = BT.reboundLeverageStats(src.a, src.b, true); }
      catch (e) { _rbHistCache[k] = null; }
    }
    return _rbHistCache[k];
  }
  function renderRbHistory(src) {
    const stats = rbHistoryOf(src);
    RB.forEach((lv) => {
      const el = $(`rbHist-${lv}`);
      if (!el) return;
      const s = stats && stats[lv];
      if (!s || !s.n) {
        el.innerHTML = T("hist.rb.none", { nb: src.nb });
        el.removeAttribute("title");
        return;
      }
      el.innerHTML = T("hist.rb", {
        na: src.na, nb: src.nb, n: s.n,
        avg: fmtBigPct(s.avgB / 100),
        // {m}: 本金倍数（1 + 涨幅），和 {x}「相对基准端涨幅的倍数」是两件事，
        // 文案里必须同时给出，否则「平均涨 1315%、约 6.5 倍」看起来自相矛盾。
        m: (1 + s.avgB / 100).toFixed(1),
        min: fmtBigPct(s.minB / 100),
        max: fmtBigPct(s.maxB / 100),
        x: s.avgRatio.toFixed(1),
      });
      // 悬停看每一次的底部日 -> 达标日与当次涨幅，避免小字堆太多内容
      el.title = T("hist.rb.title", { na: src.na, nb: src.nb, lv: lv }) + "\n"
        + s.samples.map((x) =>
            `${x.troughDate} → ${x.date}：${src.na} +${x.gainA.toFixed(0)}%，`
            + `${src.nb} +${x.gainB.toFixed(0)}%`).join("\n");
    });
  }

  // ---- 补仓档位下方：历史上该档触发时，杠杆端跌了多少 ----
  // 与减仓侧对称：补仓阈值写的是「基准端自历史高点 -35%」，但真正要买的是杠杆端，
  // 而杠杆端同期跌幅远不止 3 倍（日度复利在下跌段同样放大，且不可逆）。
  // 这里统计历史上每次该档达标时「同一峰值日 -> 达标日」的杠杆端跌幅，
  // 让输入比例时心里有数：买的是一个已经腰斩甚至跌去九成的仓位。
  const _ddHistCache = {};
  function ddHistoryOf(src) {
    const k = src.a + "|" + src.b;
    if (!(k in _ddHistCache)) {
      try { _ddHistCache[k] = BT.drawdownLeverageStats(src.a, src.b, true); }
      catch (e) { _ddHistCache[k] = null; }
    }
    return _ddHistCache[k];
  }
  function renderDdHistory(src) {
    const stats = ddHistoryOf(src);
    DD.forEach((lv) => {
      const el = $(`ddHist-${lv}`);
      if (!el) return;
      const s = stats && stats[lv];
      if (!s || !s.n) {
        el.innerHTML = T("hist.dd.none", { nb: src.nb });
        el.removeAttribute("title");
        return;
      }
      el.innerHTML = T("hist.dd", {
        na: src.na, nb: src.nb, n: s.n,
        // 文案里已有「跌 / fell」，数值不再带负号，避免「平均跌 -44%」这种双重否定
        avg: s.avgB.toFixed(0) + "%",
        // {m}: 跌完后本金还剩多少（1 - 跌幅），与 {x}「相对基准端跌幅的倍数」区分开
        m: Math.max(0, 100 - s.avgB).toFixed(0) + "%",
        min: s.minB.toFixed(0) + "%",
        max: s.maxB.toFixed(0) + "%",
        x: s.avgRatio.toFixed(1),
      });
      // 悬停看每一次的峰值日 -> 达标日与当次跌幅
      el.title = T("hist.dd.title", { na: src.na, nb: src.nb, lv: lv }) + "\n"
        + s.samples.map((x) =>
            `${x.peakDate} → ${x.date}：${src.na} -${x.dropA.toFixed(0)}%，`
            + `${src.nb} -${x.dropB.toFixed(0)}%`).join("\n");
    });
  }

  // ---- 进场建议：假设此刻入场，怎么买 / 什么价位买 ----
  // 思路：当下的状态（阶段 + 距峰值跌幅 / 距底部涨幅）在历史上反复出现过，
  // 把那些「长得像今天」的日期当成进场日，各自向后持有固定一段时间做回测；
  // 补仓/减仓参数沿用上方设定不动，只改「初始杠杆端占比」，看哪个占比未来结果最好。
  const ADVICE_W_STEP = 5;                        // 初始杠杆端占比搜索步长(%)
  const ADVICE_SHOW_STEP = 10;                    // 结果表展示步长(%)
  const ADVICE_HOLD_CANDIDATES = [756, 504, 252]; // 持有期候选(交易日，≈3年/2年/1年)
  const ADVICE_MIN_SAMPLES = 5;                   // 样本少于此数则只给规则型提示
  const ADVICE_MAX_SAMPLES = 30;                  // 样本上限(控制计算量)
  const ADVICE_SAMPLE_GAP = 20;                   // 样本起点最小间隔(交易日)，避免高度重叠
  const ADVICE_DD_TOL = 5;                        // 下跌阶段：跌幅匹配容差(个百分点)
  const ADVICE_RB_TOL = 15;                       // 反弹阶段：涨幅匹配容差(个百分点)
  const ADVICE_TIE_TOL = 0.02;                    // 中位数终值相差 ≤2% 视为并列，取回撤更小者
  const SIM_WIN = 126;                            // 相似度观察窗口(交易日，≈半年)
  const SIM_TOP = 3;                              // 展示最相似的历史阶段个数
  const SIM_GAP = 60;                             // 相似日之间最小间隔(交易日)，避免挑出同一段行情
  const SIM_RMSE_SCALE = 0.12;                    // 路径偏离度 -> 相似度的衰减尺度(对数收益)
  const SIM_FWD = [126, 252];                     // 相似日之后观察的区间(半年/一年)

  // 「按持有年限的建议」(高级模式专属)：同一个进场点，打算拿 1 年和打算拿 10 年，
  // 最优打法并不一样——短期怕的是中途腰斩，长期怕的是保护成本年复一年地吃掉复利。
  const HZ_LIST = [252, 756, 1260, 2520];  // 1/3/5/10 年
  const HZ_W_STEP = 20;                    // 占比搜索步长(%)：比主表粗，控制计算量
  const HZ_MAX_SAMPLES = 12;               // 每个年限的样本上限
  const HZ_MIN_SAMPLES = 3;                // 少于此数不给结论
  const HZ_TIE_TOL = 0.05;                 // 最差情形终值几乎并列时的容差

  function median(arr) {
    const a = arr.slice().sort((x, y) => x - y), n = a.length;
    if (!n) return NaN;
    return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
  }

  function priceOn(key, date) {
    const d = window.PRICE_DATA[key];
    if (!d) return null;
    const i = d.dates.indexOf(date);
    return i < 0 ? null : d.closes[i];
  }

  // 从历史逐日阶段序列里挑「与当下同阶段、幅度接近」且后面还有足够行情的进场日
  function pickSamples(tl, st, holdDays) {
    const useDd = st.troughStale;  // 底部属上一轮时按距峰值跌幅匹配，否则按距底部涨幅匹配
    const cand = [];
    for (let i = 0; i < tl.length - holdDays; i++) {
      const d = tl[i];
      if (d.phase !== st.phase) continue;
      if (useDd) { if (Math.abs(d.ddPct - st.ddPct) > ADVICE_DD_TOL) continue; }
      else if (Math.abs(d.rbPct - st.rbPct) > ADVICE_RB_TOL) continue;
      const prev = cand[cand.length - 1];
      if (prev && d.index - prev.index < ADVICE_SAMPLE_GAP) continue;
      cand.push({ index: d.index, start: d.date, end: tl[i + holdDays].date });
    }
    if (cand.length <= ADVICE_MAX_SAMPLES) return cand;
    // 样本过多时沿时间轴均匀抽样，保证覆盖不同年代而不是只压在某几年
    const out = [], step = (cand.length - 1) / (ADVICE_MAX_SAMPLES - 1);
    for (let k = 0; k < ADVICE_MAX_SAMPLES; k++) out.push(cand[Math.round(k * step)]);
    return out;
  }

  // 固定一个初始杠杆端占比 w(%)，在所有样本上回测并聚合统计
  // monthlyPct > 0 时样本内也按月注入，倍数口径改为「终值 / 该样本累计投入」，
  // 否则定投样本的倍数会被陆续投入的新钱稀释，无法横向比较。
  function evalWeight(src, dd, rb, samples, w, total, monthlyPct) {
    const capB = total * w / 100, capA = total - capB;
    const mults = [], dds = [];
    let wins = 0, used = 0;
    for (const s of samples) {
      let r;
      try {
        r = BT.runBacktest({
          keyA: src.a, keyB: src.b, capA, capB,
          drawdowns: dd, rebounds: rb, startDate: s.start, endDate: s.end,
          monthlyPct: monthlyPct || 0,
          holdDays: holdDaysNow(), holdRatio: HOLD_RATIO,
        });
      } catch (e) { continue; }
      const m = (monthlyPct > 0)
        ? BT.calcFlowMetrics(r.equityDates, r.equityStrategy, r.flows)
        : BT.calcMetrics(r.equityDates, r.equityStrategy);
      if (!m) continue;
      used += 1;
      mults.push(r.finalTotal / (r.totalInvested || total));
      dds.push(Math.abs(m.maxDD) * 100);
      if (r.finalTotal >= r.equityHoldA[r.equityHoldA.length - 1]) wins += 1;
    }
    if (!used) return null;
    return {
      w, n: used,
      medMult: median(mults),
      worstMult: Math.min.apply(null, mults),
      bestMult: Math.max.apply(null, mults),
      medDD: median(dds),
      winRate: wins / used,
    };
  }

  // 加杠杆清单：继续下跌时，跌到哪个价位、把多少钱从基准端换成杠杆端。
  // 价格基准沿用策略真实状态（历史峰值 + 本轮已触发档），与上方触发价完全一致。
  function adviceAddTable(src, st, dd, capA) {
    const lvs = DD.filter((lv) => (dd[lv] || 0) > 0);
    if (!lvs.length) {
      return `<div class="note">${T("adv.add.allZero", { na: src.na, nb: src.nb })}</div>`;
    }
    const fired = new Set(st.ddFired);
    let h = `<table class="cmp-tbl"><thead><tr><th>${T("adv.add.th.level")}</th>`
      + `<th>${T("adv.th.trigger")}</th><th>${T("adv.th.gap")}</th>`
      + `<th>${T("adv.add.th.buy", { nb: src.nb })}</th>`
      + `<th>${T("adv.add.th.left", { na: src.na })}</th></tr></thead><tbody>`;
    let remain = capA;
    lvs.forEach((lv) => {
      const tp = st.ddTriggerPrices[lv];
      if (fired.has(lv)) {
        h += `<tr style="opacity:.55"><td>-${lv}%</td><td>${fmtPrice(tp)}</td>`
          + `<td colspan="3">${T("adv.add.firedRow")}</td></tr>`;
        return;
      }
      const gap = ((st.latestPrice - tp) / st.latestPrice) * 100;
      const amt = remain * dd[lv] / 100;
      remain -= amt;
      h += `<tr><td>-${lv}%</td><td><b>${fmtPrice(tp)}</b></td>`
        + `<td>${gap > 0 ? T("adv.add.needFall", { gap: gap.toFixed(2) }) : T("adv.add.canNow")}</td>`
        + `<td><b>${fmtMoney(amt)}</b>${T("adv.amtNote", { k: src.na, p: dd[lv] })}</td>`
        + `<td>${fmtMoney(remain)}</td></tr>`;
    });
    return h + "</tbody></table>";
  }

  // 减杠杆清单：自有效底部反弹到哪个价位、把多少钱从杠杆端换回基准端
  function adviceCutTable(src, st, rb, capB) {
    const lvs = RB.filter((lv) => (rb[lv] || 0) > 0);
    if (!lvs.length) {
      return `<div class="note">${T("adv.cut.allZero", { na: src.na, nb: src.nb })}</div>`;
    }
    const fired = new Set(st.rbFired);
    let h = `<table class="cmp-tbl"><thead><tr><th>${T("adv.cut.th.level")}</th>`
      + `<th>${T("adv.th.trigger")}</th><th>${T("adv.th.gap")}</th>`
      + `<th>${T("adv.cut.th.sell", { na: src.na, nb: src.nb })}</th>`
      + `<th>${T("adv.cut.th.left", { nb: src.nb })}</th></tr></thead><tbody>`;
    let remain = capB;
    lvs.forEach((lv) => {
      const tp = st.rbTriggerPrices[lv];
      if (fired.has(lv)) {
        h += `<tr style="opacity:.55"><td>+${lv}%</td><td>${fmtPrice(tp)}</td>`
          + `<td colspan="3">${T("adv.cut.firedRow")}</td></tr>`;
        return;
      }
      const gap = ((tp - st.latestPrice) / st.latestPrice) * 100;
      const amt = remain * rb[lv] / 100;
      remain -= amt;
      h += `<tr><td>+${lv}%</td><td><b>${fmtPrice(tp)}</b></td>`
        + `<td>${gap > 0 ? T("adv.cut.needRise", { gap: gap.toFixed(2) }) : T("adv.cut.canNow")}</td>`
        + `<td><b>${fmtMoney(amt)}</b>${T("adv.amtNote", { k: src.nb, p: rb[lv] })}</td>`
        + `<td>${fmtMoney(remain)}</td></tr>`;
    });
    return h + "</tbody></table>";
  }

  // 进场后的动作清单：按当前阶段决定先看加杠杆还是先看减杠杆
  function renderAdviceActions(src, st, dd, rb, capA, capB) {
    const stale = st.troughStale;   // true = 有效底部属上一轮，主线是继续等补仓
    const need = st.peak * (1 - BT.TROUGH_TRIGGER_PCT / 100);

    const mainTag = T("adv.main");
    const addBlk = `<div class="adv-sec">`
      + T("adv.sec.add", { nb: src.nb, main: stale ? mainTag : "" })
      + "</div>"
      + '<div class="note" style="margin-bottom:8px">'
      + T("adv.add.baseNote", { peak: fmtPrice(st.peak), pd: st.peakDate })
      + "</div>"
      + adviceAddTable(src, st, dd, capA);

    let cutBlk = `<div class="adv-sec">`
      + T("adv.sec.cut", { na: src.na, nb: src.nb, main: stale ? "" : mainTag })
      + "</div>";
    if (stale) {
      cutBlk += `<div class="note">` + T("adv.cut.staleNote", {
        trough: fmtPrice(st.activeTrough), td: st.troughDate,
        rb: st.rbPct.toFixed(2), trig: BT.TROUGH_TRIGGER_PCT.toFixed(0),
        need: fmtPrice(need),
      }) + "</div>";
    } else {
      cutBlk += '<div class="note" style="margin-bottom:8px">'
        + T("adv.cut.baseNote", {
            trough: fmtPrice(st.activeTrough), td: st.troughDate,
          })
        + "</div>"
        + adviceCutTable(src, st, rb, capB);
    }
    return stale ? addBlk + cutBlk : cutBlk + addBlk;
  }

  // ---- 价格行动路线图（高级模式专属）----
  // 把「向上减仓档 / 向下补仓档 / 创新高 / 新底部确认线」全部折算成 SMH 的绝对价位，
  // 合并到同一条价格轴上，按价格从高到低排成一张表：到了哪个价，就做哪一笔，做完两端各剩多少。
  // 口径：上行各行是「从现在起一路涨上去」的累进，下行各行是「从现在起一路跌下去」的累进，
  // 两个方向各自独立推演，不能跨方向连着读（真实行情来回走时以实际触发为准）。
  function roadmapRows(src, st, dd, rb, capA, capB) {
    const rows = [];
    // 上行：未触发的减仓档。只有本轮底部有效（非 troughStale）时才有确定价位。
    if (!st.troughStale) {
      const fired = new Set(st.rbFired);
      let base = capA, lev = capB;
      RB.filter((lv) => (rb[lv] || 0) > 0 && !fired.has(lv)).forEach((lv) => {
        const amt = lev * rb[lv] / 100;
        lev -= amt; base += amt;
        rows.push({
          price: st.rbTriggerPrices[lv], kind: "cut",
          cond: T("adv.map.cond.cut", { lv: lv, trough: fmtPrice(st.activeTrough) }),
          act: T("adv.map.act.cut", { amt: fmtMoney(amt), nb: src.nb, na: src.na, p: rb[lv] }),
          a: base, b: lev,
        });
      });
    }
    // 里程碑：创新高 —— 补仓档全部清零，下一轮从 -5% 重新计
    if (st.latestPrice < st.peak) {
      rows.push({
        price: st.peak, kind: "mile",
        cond: T("adv.map.cond.peak", { pd: st.peakDate }),
        act: T("adv.map.act.peak", { na: src.na }), a: null, b: null,
      });
    }
    // 下行：未触发的补仓档
    const ddFired = new Set(st.ddFired);
    let base2 = capA, lev2 = capB;
    DD.filter((lv) => (dd[lv] || 0) > 0 && !ddFired.has(lv)).forEach((lv) => {
      const amt = base2 * dd[lv] / 100;
      base2 -= amt; lev2 += amt;
      rows.push({
        price: st.ddTriggerPrices[lv], kind: "add",
        cond: T("adv.map.cond.add", { lv: lv, peak: fmtPrice(st.peak) }),
        act: T("adv.map.act.add", { amt: fmtMoney(amt), nb: src.nb, na: src.na, p: dd[lv] }),
        a: base2, b: lev2,
      });
    });
    // 里程碑：新底部确认线（底部属上一轮时，跌破它减仓才重新计时）
    if (st.troughStale) {
      const need = st.peak * (1 - BT.TROUGH_TRIGGER_PCT / 100);
      // -25% 补仓档与确认线同价时不单列一行，直接把说明挂到那一行上，避免重复
      const same = rows.find((r) => r.kind === "add" && Math.abs(r.price - need) < need * 1e-6);
      if (same) {
        same.act += "<br/><span class=\"note\">" + T("adv.map.act.bottom") + "</span>";
      } else {
        rows.push({
          price: need, kind: "mile",
          cond: T("adv.map.cond.bottom", { trig: BT.TROUGH_TRIGGER_PCT.toFixed(0) }),
          act: T("adv.map.act.bottom"), a: null, b: null,
        });
      }
    }
    rows.sort((x, y) => y.price - x.price);
    return rows;
  }

  // 见底反弹卖点推演：真正的减仓价要等新底部落下来才知道，
  // 这里把「万一在某个价位见底」逐个假设一遍，直接给出对应的减仓价位。
  function roadmapBottomTable(src, st, dd, rb) {
    const lvs = RB.filter((lv) => (rb[lv] || 0) > 0);
    if (!lvs.length) return "";
    const need = st.peak * (1 - BT.TROUGH_TRIGGER_PCT / 100);
    const ddFired = new Set(st.ddFired);
    const cands = [{ p: st.latestPrice, tag: T("adv.map.bt.now") }];
    DD.filter((lv) => (dd[lv] || 0) > 0 && !ddFired.has(lv)).forEach((lv) => {
      cands.push({ p: st.ddTriggerPrices[lv], tag: T("adv.map.bt.lv", { lv: lv }) });
    });
    let h = `<div class="adv-sec">${T("adv.map.bt.sec", { na: src.na, nb: src.nb })}</div>`
      + `<div class="note" style="margin-bottom:8px">`
      + T("adv.map.bt.note", { trig: BT.TROUGH_TRIGGER_PCT.toFixed(0), need: fmtPrice(need), na: src.na })
      + "</div>"
      + '<div class="tbl-wrap"><table class="cmp-tbl"><thead><tr>'
      + `<th>${T("adv.map.bt.th.bottom")}</th>`
      + lvs.map((lv) => `<th>+${lv}%</th>`).join("")
      + "</tr></thead><tbody>";
    cands.forEach((c) => {
      const ok = c.p <= need + 1e-9;   // 该价位本身是否已满足「自峰值回撤≥25%」
      h += `<tr${ok ? "" : ' style="opacity:.55"'}><td><b>${fmtPrice(c.p)}</b> `
        + `<span class="note">${c.tag}${ok ? "" : T("adv.map.bt.invalid")}</span></td>`
        + lvs.map((lv) => `<td>${fmtPrice(c.p * (1 + lv / 100))}</td>`).join("")
        + "</tr>";
    });
    return h + "</tbody></table></div>";
  }

  function renderPriceRoadmap(src, st, dd, rb, capA, capB) {
    const rows = roadmapRows(src, st, dd, rb, capA, capB);
    let h = `<div class="adv-sec">${T("adv.map.sec", { na: src.na })}</div>`
      + `<div class="note" style="margin-bottom:8px">`
      + T("adv.map.note", { na: src.na, px: fmtPrice(st.latestPrice), d: st.latestDate })
      + "</div>"
      + '<div class="tbl-wrap"><table class="cmp-tbl"><thead><tr>'
      + `<th>${T("adv.map.th.price", { na: src.na })}</th><th>${T("adv.map.th.gap")}</th>`
      + `<th>${T("adv.map.th.cond")}</th><th>${T("adv.map.th.act")}</th>`
      + `<th>${T("adv.map.th.after", { na: src.na, nb: src.nb })}</th>`
      + "</tr></thead><tbody>";
    let nowDone = false;
    const nowRow = `<tr style="background:rgba(96,165,250,.14);font-weight:700">`
      + `<td>${fmtPrice(st.latestPrice)}</td><td>${T("adv.map.nowGap")}</td>`
      + `<td>${T("adv.map.nowCond", { d: st.latestDate, phase: st.phaseLabel })}</td>`
      + `<td>${T("adv.map.nowAct")}</td>`
      + `<td>${fmtMoney(capA)} / ${fmtMoney(capB)}</td></tr>`;
    rows.forEach((r) => {
      if (!nowDone && r.price < st.latestPrice) { h += nowRow; nowDone = true; }
      const gap = ((r.price - st.latestPrice) / st.latestPrice) * 100;
      const after = (r.a === null) ? "—" : `${fmtMoney(r.a)} / ${fmtMoney(r.b)}`;
      h += `<tr${r.kind === "mile" ? ' style="opacity:.75"' : ""}>`
        + `<td><b>${fmtPrice(r.price)}</b></td>`
        + `<td>${(gap >= 0 ? "+" : "") + gap.toFixed(1)}%</td>`
        + `<td>${r.cond}</td><td>${r.act}</td><td>${after}</td></tr>`;
    });
    if (!nowDone) h += nowRow;
    h += "</tbody></table></div>";
    h += `<div class="note" style="margin-top:6px">${T("adv.map.tail", { na: src.na })}</div>`;
    return h + roadmapBottomTable(src, st, dd, rb);
  }

  // ---- 回到前高推演（只在深度回撤时出现）----
  // 深度回撤里真正想知道的是「要涨多少才回本、那时候这笔钱变多少」。
  // 基准端那半是确定的数学题：从现价涨回历史峰值即 peak/price-1。
  // 杠杆端那半没有封闭解（路径依赖 + 日内复利损耗），这里用历史同档样本标定一个放大系数：
  //   amp = (动态策略终值倍数 - 1) / (同期纯持基准端终值倍数 - 1)
  // 含义是「基准端每回本 1 个点，整个组合实际赚了几个点」，再乘当下所需涨幅即得预测。
  // 之所以不直接取样本的终值倍数：同档样本里既有刚跌到该档的、也有已快回到前高的，
  // 各自需要的涨幅天差地别，不先归一化就没法外推到当下这个位置。
  const BTP_TIER_MIN = 25;        // 浅回撤不给这段推演
  const BTP_GAP = 10;             // 相邻样本至少隔 10 个交易日
  const BTP_MIN_SAMPLES = 5;

  // 历史上「最深已触发档恰为 tier、且仍在本轮补仓段」的进场日，
  // 各自向后找首个收盘价回到进场时历史峰值的那一天。
  function btpSamples(src, tier) {
    const seq = [];
    BT.replayState(src.a, src.b, (d) => {
      seq.push({
        index: d.index, date: d.date, price: d.price, peak: d.peak,
        ddPct: d.ddPct, rbPct: d.rbPct, segActive: d.segActive,
        troughStale: d.troughStale,
        ddFired: Array.from(d.ddFired), rbFired: Array.from(d.rbFired),
      });
    });
    const rows = [];
    let pending = 0, last = -1e9;
    for (let i = 0; i < seq.length; i++) {
      const s = seq[i];
      if (!s.segActive || !s.ddFired.length) continue;
      if (Math.max.apply(null, s.ddFired) !== tier) continue;
      if (s.index - last < BTP_GAP) continue;
      last = s.index;
      let hit = -1;
      for (let j = i + 1; j < seq.length; j++) {
        if (seq[j].price >= s.peak) { hit = j; break; }
      }
      if (hit < 0) { pending += 1; continue; }   // 至今没回到前高，不能当样本，但要如实报出来
      rows.push({ st: s, endDate: seq[hit].date, days: seq[hit].index - s.index });
    }
    return { tier, rows, pending };
  }

  function btpAnalysis(src, st, dd, rb) {
    if (!st.segActive || !st.ddFired.length) return null;
    const maxFired = Math.max.apply(null, st.ddFired);
    if (maxFired < BTP_TIER_MIN) return null;
    const needA = st.peak / st.latestPrice - 1;
    if (!(needA > 0.0001)) return null;

    // 优先用与当下相同的档位；样本不足时逐级降档，仍不足就取样本最多的那档
    let best = null;
    const tiers = DD.filter((lv) => lv >= BTP_TIER_MIN && lv <= maxFired)
      .slice().sort((x, y) => y - x);
    for (const tv of tiers) {
      const cand = btpSamples(src, tv);
      if (!best || cand.rows.length > best.rows.length) best = cand;
      if (cand.rows.length >= BTP_MIN_SAMPLES) { best = cand; break; }
    }
    if (!best || !best.rows.length) return null;

    const UNIT = 10000, amps = [], years = [];
    for (const s of best.rows) {
      const w = Math.max(0, Math.min(100,
        Math.round(ladderWeight(s.st, dd, rb) / ADVICE_W_STEP) * ADVICE_W_STEP));
      const capB = UNIT * w / 100;
      let r;
      try {
        r = BT.runBacktest({
          keyA: src.a, keyB: src.b, capA: UNIT - capB, capB,
          drawdowns: dd, rebounds: rb,
          startDate: s.st.date, endDate: s.endDate,
          monthlyPct: 0, holdDays: holdDaysNow(), holdRatio: HOLD_RATIO,
        });
      } catch (e) { continue; }
      const ha = r.equityHoldA[r.equityHoldA.length - 1] / UNIT;
      if (!(ha > 1.0001)) continue;
      amps.push((r.finalTotal / UNIT - 1) / (ha - 1));
      years.push(s.days / 252);
    }
    if (amps.length < 2) return null;
    const srt = amps.slice().sort((x, y) => x - y);
    const q = (p) => srt[Math.min(srt.length - 1,
      Math.max(0, Math.round((srt.length - 1) * p)))];
    return {
      tier: best.tier, n: amps.length, pending: best.pending, needA,
      medAmp: median(amps), loAmp: q(0.25), hiAmp: q(0.75),
      minAmp: srt[0], maxAmp: srt[srt.length - 1],
      medYears: median(years),
      minYears: Math.min.apply(null, years),
      maxYears: Math.max.apply(null, years),
      firstDate: best.rows[0].st.date,
      lastDate: best.rows[best.rows.length - 1].st.date,
    };
  }

  function renderBackToPeak(src, st, dd, rb, total) {
    if (!(total > 0)) return "";
    const a = btpAnalysis(src, st, dd, rb);
    if (!a) return "";
    const mult = (amp) => 1 + amp * a.needA;
    const pct = (m) => `${(m - 1) >= 0 ? "+" : ""}${((m - 1) * 100).toFixed(1)}%`;
    const row = (label, m, basis, hl) => `<tr${hl ? ' style="background:rgba(96,165,250,.14);font-weight:700"' : ""}>`
      + `<td>${label}</td><td><b>${fmtMoney(total * m)}</b></td>`
      + `<td>${pct(m)}</td><td>${basis}</td></tr>`;
    const rangeRow = (label, lo, hi, basis) => `<tr style="opacity:.85"><td>${label}</td>`
      + `<td>${fmtMoney(total * mult(lo))} ~ ${fmtMoney(total * mult(hi))}</td>`
      + `<td>${pct(mult(lo))} ~ ${pct(mult(hi))}</td><td>${basis}</td></tr>`;

    let h = `<div class="adv-sec">${T("adv.btp.sec", { na: src.na })}</div>`
      + '<div class="note" style="margin-bottom:8px">'
      + T("adv.btp.note", {
          na: src.na, px: fmtPrice(st.latestPrice), peak: fmtPrice(st.peak),
          pd: st.peakDate, need: (a.needA * 100).toFixed(1),
          ddp: st.ddPct.toFixed(2), tier: a.tier, n: a.n,
          pend: a.pending ? T("adv.btp.note.pend", { pend: a.pending }) : "",
          d1: a.firstDate, d2: a.lastDate,
          y: a.medYears.toFixed(1), y1: a.minYears.toFixed(1), y2: a.maxYears.toFixed(1),
        })
      + "</div>"
      + '<div class="tbl-wrap"><table class="cmp-tbl"><thead><tr>'
      + `<th>${T("adv.btp.th.case")}</th>`
      + `<th>${T("adv.btp.th.money", { total: fmtMoney(total) })}</th>`
      + `<th>${T("adv.btp.th.gain")}</th><th>${T("adv.btp.th.basis")}</th>`
      + "</tr></thead><tbody>";
    h += row(T("adv.btp.row.holdA", { na: src.na }), 1 + a.needA,
      T("adv.btp.basis.holdA", { need: (a.needA * 100).toFixed(1) }));
    h += row(T("adv.btp.row.med"), mult(a.medAmp),
      T("adv.btp.basis.amp", { amp: a.medAmp.toFixed(2) }), true);
    h += rangeRow(T("adv.btp.row.iqr"), a.loAmp, a.hiAmp,
      T("adv.btp.basis.iqr", { lo: a.loAmp.toFixed(2), hi: a.hiAmp.toFixed(2) }));
    h += rangeRow(T("adv.btp.row.ext"), a.minAmp, a.maxAmp,
      T("adv.btp.basis.ext", { lo: a.minAmp.toFixed(2), hi: a.maxAmp.toFixed(2) }));
    h += "</tbody></table></div>";
    h += `<div class="note" style="margin-top:6px">${T("adv.btp.tail", { na: src.na, n: a.n })}</div>`;
    return h;
  }

  // 单个方案框：初始买法 + 该配比在样本上的表现
  function advicePlanBox(title, tag, r, src, total, best) {
    const capB = total * r.w / 100, capA = total - capB;
    return `<div class="adv-box${best ? " best" : ""}">`
      + `<h3>${title}${tag ? `<span class="tag">${tag}</span>` : ""}</h3>`
      + '<div class="adv-kv">'
      + `${T("adv.box.wLabel")} <span class="big">${r.w}%</span><br/>`
      + T("adv.box.buyA", { na: src.na, amt: fmtMoney(capA) }) + "<br/>"
      + T("adv.box.buyB", { nb: src.nb, amt: fmtMoney(capB) }) + "<br/>"
      + T("adv.box.med", {
          m: r.medMult.toFixed(2), w: r.worstMult.toFixed(2), b: r.bestMult.toFixed(2),
        }) + "<br/>"
      + T("adv.box.dd", {
          dd: r.medDD.toFixed(1), wr: (r.winRate * 100).toFixed(0),
        })
      + "</div></div>";
  }

  // 「阶梯自洽占比」：这就是此刻该拿多少杠杆端的上限。
  // 设想一个人在峰值那天满仓基准端进场，然后严格按上方补仓/减仓参数走到今天：
  // 本轮已触发的补仓档逐级把基准端换成杠杆端，已触发的减仓档再换回来，
  // 剩下的基准端是留给后面 -25%/-35%/… 档的弹药，不能在进场当天就花掉。
  function ladderWeight(st, dd, rb) {
    const ddFired = new Set(st.ddFired), rbFired = new Set(st.rbFired);
    let base = 100, lev = 0;
    DD.forEach((lv) => {
      if (!ddFired.has(lv) && st.ddPct < lv) return;
      const amt = base * (dd[lv] || 0) / 100;
      base -= amt; lev += amt;
    });
    if (!st.troughStale) {
      RB.forEach((lv) => {
        if (!rbFired.has(lv) && st.rbPct < lv) return;
        const amt = lev * (rb[lv] || 0) / 100;
        lev -= amt; base += amt;
      });
    }
    return Math.max(0, Math.min(100, lev));
  }

  // ---- 「历史上哪一天的前半年，走得和最近半年最像」 ----
  // 做法：把窗口内的收盘价转成「相对窗口首日的对数收益路径」，消掉绝对价位差异，
  // 再与当下这半年的路径逐点比对：
  //   corr = 两条路径的相关系数 -> 形状(先跌后涨 / 一路下行 / 高位横盘…)是否吻合
  //   rmse = 逐点偏离的均方根   -> 涨跌幅度是否也相当
  // 相似度 = max(0,corr) × exp(-rmse / SIM_RMSE_SCALE)，形状和幅度都像才拿高分。
  function logPath(closes, end, win) {
    const s = end - win + 1;
    if (s < 0) return null;
    const p0 = closes[s];
    if (!(p0 > 0)) return null;
    const v = [];
    for (let i = s; i <= end; i++) {
      const p = closes[i];
      if (!(p > 0)) return null;
      v.push(Math.log(p / p0));
    }
    return v;
  }

  function corrOf(a, b) {
    const n = a.length;
    let ma = 0, mb = 0;
    for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
    ma /= n; mb /= n;
    let sab = 0, sa = 0, sb = 0;
    for (let i = 0; i < n; i++) {
      const da = a[i] - ma, db = b[i] - mb;
      sab += da * db; sa += da * da; sb += db * db;
    }
    if (!(sa > 0) || !(sb > 0)) return 0;
    return sab / Math.sqrt(sa * sb);
  }

  // 一个窗口（以 end 结尾、长 win）的概况：半年涨跌幅、窗口内距最高点回撤、之后表现
  function winStat(closes, dates, end, win, last) {
    const s = end - win + 1;
    let hi = closes[s];
    for (let i = s; i <= end; i++) if (closes[i] > hi) hi = closes[i];
    return {
      date: dates[end], startDate: dates[s],
      chg: (closes[end] / closes[s] - 1) * 100,
      dd: (closes[end] / hi - 1) * 100,
      fwd: SIM_FWD.map((n) => {
        const k = end + n;
        return k <= last ? (closes[k] / closes[end] - 1) * 100 : null;
      }),
    };
  }

  function similarAnalysis(key, win, topN) {
    const d = window.PRICE_DATA && window.PRICE_DATA[key];
    if (!d || !d.closes || d.closes.length < win * 2) return null;
    const closes = d.closes, dates = d.dates, last = closes.length - 1;
    const now = logPath(closes, last, win);
    if (!now) return null;
    const cand = [];
    // 候选结束日至少比今天早一个完整窗口，否则会和「最近半年」自身重叠
    for (let j = win - 1; j <= last - win; j++) {
      const v = logPath(closes, j, win);
      if (!v) continue;
      let se = 0;
      for (let i = 0; i < win; i++) { const e = v[i] - now[i]; se += e * e; }
      const rmse = Math.sqrt(se / win);
      const corr = corrOf(v, now);
      cand.push({ j, rmse, corr, score: Math.max(0, corr) * Math.exp(-rmse / SIM_RMSE_SCALE) });
    }
    if (!cand.length) return null;
    cand.sort((x, y) => y.score - x.score);
    const picked = [];
    for (const c of cand) {
      // 相邻日期的窗口几乎一样，隔开 SIM_GAP 才算另一段行情
      if (picked.some((p) => Math.abs(p.j - c.j) < SIM_GAP)) continue;
      picked.push(c);
      if (picked.length >= topN) break;
    }
    return {
      now: winStat(closes, dates, last, win, last),
      list: picked.map((c) => Object.assign(
        winStat(closes, dates, c.j, win, last),
        { score: c.score, corr: c.corr, rmse: c.rmse },
      )),
    };
  }

  function fmtSignedPct(v) {
    if (v === null || v === undefined || !isFinite(v)) return "—";
    return (v > 0 ? "+" : "") + v.toFixed(1) + "%";
  }

  function renderAdviceSimilar(src, sim) {
    let h = `<div class="adv-sec">${T("adv.sim.sec", { win: SIM_WIN })}</div>`;
    if (!sim || !sim.list.length) return h + `<div class="note">${T("adv.sim.none")}</div>`;
    h += `<div class="note" style="margin-bottom:8px">${T("adv.sim.note", { na: src.na })}</div>`
      + '<div class="tbl-wrap"><table class="cmp-tbl"><thead><tr>'
      + `<th>${T("adv.sim.th.date")}</th><th>${T("adv.sim.th.score")}</th>`
      + `<th>${T("adv.sim.th.shape")}</th><th>${T("adv.sim.th.gapAvg")}</th>`
      + `<th>${T("adv.sim.th.chg")}</th>`
      + `<th>${T("adv.sim.th.dd")}</th><th>${T("adv.sim.th.fwd6")}</th>`
      + `<th>${T("adv.sim.th.fwd12")}</th>`
      + "</tr></thead><tbody>";
    const n = sim.now;
    h += `<tr style="font-weight:700"><td>${T("adv.sim.nowRow", { d: n.date, s: n.startDate })}</td>`
      + `<td>—</td><td>—</td><td>—</td><td>${fmtSignedPct(n.chg)}</td><td>${fmtSignedPct(n.dd)}</td>`
      + `<td>—</td><td>—</td></tr>`;
    sim.list.forEach((s) => {
      h += `<tr><td><b>${s.date}</b><br/><span class="note">${T("adv.sim.fromRow", { s: s.startDate })}</span></td>`
        + `<td><b>${(s.score * 100).toFixed(0)}%</b></td>`
        + `<td>${(s.corr * 100).toFixed(0)}%</td>`
        + `<td>${(s.rmse * 100).toFixed(1)}%</td>`
        + `<td>${fmtSignedPct(s.chg)}</td><td>${fmtSignedPct(s.dd)}</td>`
        + `<td>${fmtSignedPct(s.fwd[0])}</td><td>${fmtSignedPct(s.fwd[1])}</td></tr>`;
    });
    h += "</tbody></table></div>";
    const best = sim.list[0];
    h += `<div class="note" style="margin-top:6px">`
      + T("adv.sim.after", {
          d: best.date, f6: fmtSignedPct(best.fwd[0]), f12: fmtSignedPct(best.fwd[1]),
          na: src.na,
        })
      + "</div>";
    return h;
  }

  function renderAdvicePlans(src, rec, total, holdDays, capNote) {
    let h = '<div class="adv-plan">';
    h += advicePlanBox(T("adv.plan.rec"), T("adv.plan.recTag"), rec, src, total, true);
    h += "</div>";
    if (capNote) h += `<div class="note" style="margin-bottom:8px">${capNote}</div>`;
    h += '<div class="note" style="margin-bottom:4px">'
      + T("adv.plan.note", { n: holdDays }) + "</div>";
    return h;
  }

  function renderAdviceTable(rows, rec, cap) {
    const keep = rows.filter((r) => r.w % ADVICE_SHOW_STEP === 0 || r.w === rec.w);
    let h = `<div class="adv-sec">${T("adv.tbl.sec")}</div>`
      + '<div class="tbl-wrap"><table class="cmp-tbl"><thead><tr>'
      + `<th>${T("adv.tbl.th.w")}</th><th>${T("adv.tbl.th.med")}</th>`
      + `<th>${T("adv.tbl.th.worst")}</th><th>${T("adv.tbl.th.best")}</th>`
      + `<th>${T("adv.tbl.th.medDD")}</th><th>${T("adv.tbl.th.win")}</th>`
      + `<th>${T("adv.tbl.th.n")}</th>`
      + "</tr></thead><tbody>";
    keep.forEach((r) => {
      const over = r.w > cap;
      const mark = r.w === rec.w
        ? T("adv.mark.rec") : (over ? T("adv.mark.overCap") : "");
      h += `<tr${r.w === rec.w ? ' style="font-weight:700"' : (over ? ' style="opacity:.55"' : "")}>`
        + `<td>${r.w}%${mark}</td><td>${r.medMult.toFixed(2)}×</td>`
        + `<td>${r.worstMult.toFixed(2)}×</td><td>${r.bestMult.toFixed(2)}×</td>`
        + `<td>${r.medDD.toFixed(1)}%</td><td>${(r.winRate * 100).toFixed(0)}%</td>`
        + `<td>${r.n}</td></tr>`;
    });
    return h + "</tbody></table></div>";
  }

  // 在一组「占比 -> 样本统计」里选优：中位数终值最高；几乎并列时取回撤更小的那个。
  function pickRec(list) {
    if (!list.length) return null;
    const top = list.slice().sort((x, y) => y.medMult - x.medMult)[0];
    const tie = list.filter((r) => r.medMult >= top.medMult * (1 - ADVICE_TIE_TOL));
    return tie.slice().sort((x, y) => x.medDD - y.medDD)[0] || top;
  }

  // 年限表专用选优：按「样本里最差那一次的终值」挑。
  // 中位数口径在任何年限都会把占比顶到阶梯上限（杠杆端中位收益单调更高），分不出年限差异；
  // 改看最差情形后，短持有期的尾部风险会自动把占比压下来，长持有期复利占优才允许满配。
  function pickHz(list) {
    if (!list.length) return null;
    const top = list.slice().sort((x, y) => y.worstMult - x.worstMult)[0];
    const tie = list.filter((r) => r.worstMult >= top.worstMult * (1 - HZ_TIE_TOL));
    return tie.slice().sort((x, y) => x.medDD - y.medDD)[0] || top;
  }

  function thinSamples(list, max) {
    if (list.length <= max) return list;
    const out = [], step = (list.length - 1) / (max - 1);
    for (let k = 0; k < max; k++) out.push(list[Math.round(k * step)]);
    return out;
  }

  // 占比候选：粗网格 + 一定带上阶梯上限本身（上限不是 20 的整数倍时也不会漏）
  function horizonWeights(cap) {
    const ws = [];
    for (let w = 0; w <= 100; w += HZ_W_STEP) if (w <= cap) ws.push(w);
    if (cap > 0 && ws[ws.length - 1] !== cap) ws.push(Math.round(cap));
    return ws.length ? ws : [0];
  }

  // 每个持有年限各算一遍：按最差情形挑初始杠杆端占比。
  function horizonAdvice(src, st, tl, dd, rb, total, monthlyPct, cap) {
    const ws = horizonWeights(cap);
    return HZ_LIST.map((days) => {
      const samples = thinSamples(pickSamples(tl, st, days), HZ_MAX_SAMPLES);
      if (samples.length < HZ_MIN_SAMPLES) return { days, n: samples.length };
      const rows = [];
      ws.forEach((w) => {
        const r = evalWeight(src, dd, rb, samples, w, total, monthlyPct);
        if (r) rows.push(r);
      });
      const rec = pickHz(rows);
      if (!rec) return { days, n: samples.length };
      return { days, n: samples.length, rec };
    });
  }

  function renderAdviceHorizon(src, list, cap) {
    let h = `<div class="adv-sec">${T("adv.hz.sec")}</div>`
      + `<div class="note" style="margin-bottom:8px">${T("adv.hz.note", { cap: cap, nb: src.nb })}</div>`
      + '<div class="tbl-wrap"><table class="cmp-tbl"><thead><tr>'
      + `<th>${T("adv.hz.th.hold")}</th><th>${T("adv.hz.th.w")}</th>`
      + `<th>${T("adv.hz.th.med")}</th><th>${T("adv.hz.th.worst")}</th>`
      + `<th>${T("adv.hz.th.dd")}</th>`
      + `<th>${T("adv.tbl.th.n")}</th>`
      + "</tr></thead><tbody>";
    list.forEach((r) => {
      const label = T("adv.hz.year", { y: Math.round(r.days / 252) });
      if (!r.rec) {
        h += `<tr style="opacity:.55"><td>${label}</td>`
          + `<td colspan="4">${T("adv.hz.few")}</td><td>${r.n}</td></tr>`;
        return;
      }
      h += `<tr><td>${label}</td><td><b>${r.rec.w}%</b></td>`
        + `<td>${r.rec.medMult.toFixed(2)}×</td><td>${r.rec.worstMult.toFixed(2)}×</td>`
        + `<td>${r.rec.medDD.toFixed(1)}%</td><td>${r.n}</td></tr>`;
    });
    return h + "</tbody></table></div>"
      + `<div class="note" style="margin-top:6px">${T("adv.hz.tail")}</div>`;
  }

  // 组装「进场建议」卡片内容
  function buildAdvice(src, dd, rb, total, monthlyPct) {
    const body = $("adviceBody"), sub = $("adviceSub");
    const st = BT.computeLiveState(src.a, src.b);
    if (!st || !(total > 0)) {
      sub.textContent = "";
      body.innerHTML = `<div class="note">${T("adv.noData")}</div>`;
      return;
    }
    const pxA = st.latestPrice, pxB = priceOn(src.b, st.latestDate);

    // 1) 找历史上与当下同阶段的进场日；持有期从长到短退让，优先保证样本量
    const tl = BT.phaseTimeline(src.a, src.b);
    let holdDays = ADVICE_HOLD_CANDIDATES[0], samples = [];
    for (const h of ADVICE_HOLD_CANDIDATES) {
      const s = pickSamples(tl, st, h);
      if (s.length >= ADVICE_MIN_SAMPLES) { holdDays = h; samples = s; break; }
      if (s.length > samples.length) { holdDays = h; samples = s; }
    }

    // 2) 逐个占比在全部样本上回测
    const rows = [];
    if (samples.length >= ADVICE_MIN_SAMPLES) {
      for (let w = 0; w <= 100; w += ADVICE_W_STEP) {
        const r = evalWeight(src, dd, rb, samples, w, total, monthlyPct);
        if (r) rows.push(r);
      }
    }

    const matchTxt = st.troughStale
      ? T("adv.match.dd", { p: st.ddPct.toFixed(2), tol: ADVICE_DD_TOL })
      : T("adv.match.rb", { p: st.rbPct.toFixed(2), tol: ADVICE_RB_TOL });
    const holdYear = (holdDays / 252).toFixed(0);

    let html = '<div class="note" style="margin-bottom:10px">'
      + T("adv.scopeNote", { na: src.na, nb: src.nb })
      + '</div><div class="adv-kv" style="margin-bottom:12px">'
      + T("adv.kv.entry", { d: st.latestDate, na: src.na, pa: fmtPrice(pxA) })
      + (pxB ? T("adv.kv.entryB", { nb: src.nb, pb: fmtPrice(pxB) }) : "")
      + "<br/>"
      + T("adv.kv.phase", {
          phase: st.phaseLabel, match: matchTxt, total: fmtMoney(total),
        })
      + (monthlyPct > 0
        ? T("adv.kv.dca", { amt: fmtMoney(total * monthlyPct / 100), na: src.na })
        : "")
      + "<br/>"
      + T("adv.kv.samples", { n: samples.length, d: holdDays, y: holdYear })
      + "</div>";

    if (rows.length === 0) {
      sub.textContent = T("adv.sub.few");
      html += `<div class="note">`
        + T("adv.few.note", { n: samples.length, min: ADVICE_MIN_SAMPLES })
        + "</div>";
      html += renderAdviceSimilar(src, similarAnalysis(src.a, SIM_WIN, SIM_TOP));
      html += renderAdviceActions(src, st, dd, rb, total, 0);
      html += renderBackToPeak(src, st, dd, rb, total);
      if (proOn()) html += renderPriceRoadmap(src, st, dd, rb, total, 0);
      body.innerHTML = html;
      return;
    }

    // 3) 选优：只取一个，但必须与补仓阶梯自洽。
    //    先算「阶梯自洽占比」cap——按上方参数走到今天本该有多少在杠杆端；
    //    再在 0..cap 里挑历史同阶段样本中位数终值最高的那个（并列时取回撤更小）。
    //    不设这个上限的话，样本期半导体整体上行，中位数收益会随杠杆占比单调递增，
    //    结论必然退化成「永远 100% 杠杆」——那等于放弃后面的补仓档位，不是优势。
    const capRaw = ladderWeight(st, dd, rb);
    const cap = Math.max(0, Math.min(100,
      Math.round(capRaw / ADVICE_W_STEP) * ADVICE_W_STEP));
    const pool = rows.filter((r) => r.w <= cap);
    const usable = pool.length ? pool : rows.filter((r) => r.w === 0);
    const byMult = usable.slice().sort((x, y) => y.medMult - x.medMult);
    const top = byMult[0];
    const recommended = pickRec(usable) || top;
    const full = rows.filter((r) => r.w === 100)[0];

    const firedTxt = st.ddFired.length
      ? st.ddFired.map((lv) => `-${lv}%`).join("、") : T("adv.cap.none");
    const capNote = T("adv.cap.note", {
      cap: cap, rest: 100 - cap, ddp: st.ddPct.toFixed(2), fired: firedTxt,
      nb: src.nb, na: src.na,
    }) + (full ? T("adv.cap.full", {
      m: full.medMult.toFixed(2), dd: full.medDD.toFixed(1),
      m2: recommended.medMult.toFixed(2), dd2: recommended.medDD.toFixed(1),
    }) : "");

    sub.textContent = T("adv.sub.based", { n: samples.length });
    html += renderAdvicePlans(src, recommended, total, holdDays, capNote);
    html += renderAdviceSimilar(src, similarAnalysis(src.a, SIM_WIN, SIM_TOP));
    html += renderAdviceTable(rows, recommended, cap);
    // 高级模式：同一进场点按持有年限再分一次建议（计算量较大，普通模式不跑）
    if (proOn()) {
      html += renderAdviceHorizon(
        src, horizonAdvice(src, st, tl, dd, rb, total, monthlyPct, cap), cap);
    }
    const recW = recommended.w;
    const recA = total * (100 - recW) / 100, recB = total * recW / 100;
    html += renderAdviceActions(src, st, dd, rb, recA, recB);
    html += renderBackToPeak(src, st, dd, rb, total);
    // 高级模式：再把上下两个方向合成一条 SMH 价格轴的行动路线图
    if (proOn()) html += renderPriceRoadmap(src, st, dd, rb, recA, recB);
    body.innerHTML = html;
  }

  function renderEntryAdvice(src, dd, rb, total, monthlyPct) {
    const body = $("adviceBody");
    if (!body) return;
    $("adviceSub").textContent = "";
    body.innerHTML = `<div class="note">${T("adv.computing")}</div>`;
    // 计算量较大（样本 × 占比档位次回测），放到下一帧避免阻塞首屏渲染
    setTimeout(function () {
      try { buildAdvice(src, dd, rb, total, monthlyPct || 0); }
      catch (e) { body.innerHTML = `<div class="note">${T("adv.failed", { e: e.message })}</div>`; }
    }, 0);
  }

  // ---- 主流程 ----
  let lastResult = null;
  function run() {
    const src = SOURCES[$("source").value];
    // 先刷新实时状态（触发价与回测是否成功无关，放在最前面保证总能显示）
    renderLiveState();
    const { dd, rb } = readParams();
    const capA = +$("capA").value || 0;
    const capB = +$("capB").value || 0;
    const startDate = $("startDate").value || null;
    const endDate = $("endDate").value || null;
    const monthlyPct = monthlyPctNow();
    renderDcaRec();
    refreshAllocTip();

    let res;
    const baseOpts = {
      keyA: src.a, keyB: src.b, capA, capB,
      drawdowns: dd, rebounds: rb, startDate, endDate, monthlyPct,
      holdDays: holdDaysNow(), holdRatio: HOLD_RATIO,
    };
    try {
      res = BT.runBacktest(Object.assign({}, baseOpts));
    } catch (e) {
      alert(T("run.failed", { e: e.message }));
      return;
    }
    lastResult = { res, src, baseOpts };
    renderDcaSum(res);
    renderMetrics(res);
    renderChart(res, src);
    renderTrades(res, src);
    renderCompare(capA, capB);
    // 页面最底端的进场建议：用同一套补仓/减仓参数，只搜索初始配比
    renderEntryAdvice(src, dd, rb, capA + capB, monthlyPct);
  }

  // ---- 指标卡 ----
  // 有月度定投时，净值倍数口径失效（钱是陆续投进去的），必须改用
  // 资金流指标：CAGR 用 TWR（时间加权，剔除注入节奏影响），另外给出
  // XIRR（资金加权年化，才是你这笔钱真实的年化收益）与累计投入/净盈亏。
  function renderMetrics(res) {
    const hasFlow = !!(res.flows && res.totalInvested && res.monthlyCash > 0);
    const m = hasFlow
      ? BT.calcFlowMetrics(res.equityDates, res.equityStrategy, res.flows)
      : BT.calcMetrics(res.equityDates, res.equityStrategy);
    const base = hasFlow
      ? BT.calcFlowMetrics(res.equityDates, res.equity5050, res.flows)
      : BT.calcMetrics(res.equityDates, res.equity5050);
    if (!m) return;
    const excess = m.finalTotal - base.finalTotal;
    // 相对本金的总涨跌幅：最终总资金 ÷ 累计投入 − 1。
    // 定投口径下分母是累计投入（含每月注入），与「净盈亏」同口径，不会把注入当收益。
    const investedAll = hasFlow ? m.invested : (res.totalInvested || res.equityStrategy[0]);
    const totalRet = investedAll > 0 ? m.finalTotal / investedAll - 1 : 0;
    const retCard = {
      k: T("m.totalReturn"),
      v: (totalRet >= 0 ? "+" : "") + fmtBigPct(totalRet),
      cls: totalRet >= 0 ? "pos" : "neg",
    };
    const cards = hasFlow ? [
      { k: T("m.final"), v: fmtMoney(m.finalTotal) },
      { k: T("m.invested"), v: fmtMoney(m.invested) },
      { k: T("m.profit"), v: (m.profit >= 0 ? "+" : "") + fmtMoney(m.profit), cls: m.profit >= 0 ? "pos" : "neg" },
      retCard,
      { k: T("m.xirr"), v: m.xirr === null ? "—" : fmtPct(m.xirr), cls: (m.xirr || 0) >= 0 ? "pos" : "neg" },
      { k: T("m.twr"), v: fmtPct(m.twrCagr), cls: m.twrCagr >= 0 ? "pos" : "neg" },
      { k: T("m.maxdd"), v: fmtPct(m.maxDD), cls: "neg" },
      { k: T("m.sharpe"), v: m.sharpe.toFixed(2) },
      { k: T("m.underwater"), v: T("m.days", { n: m.maxUnderwaterDays }) },
      { k: T("m.vs5050"), v: (excess >= 0 ? "+" : "") + fmtMoney(excess), cls: excess >= 0 ? "pos" : "neg" },
    ] : [
      { k: T("m.final"), v: fmtMoney(m.finalTotal) },
      { k: T("m.cagr"), v: fmtPct(m.cagr), cls: m.cagr >= 0 ? "pos" : "neg" },
      retCard,
      { k: T("m.maxdd"), v: fmtPct(m.maxDD), cls: "neg" },
      { k: T("m.sharpe"), v: m.sharpe.toFixed(2) },
      { k: T("m.underwater"), v: T("m.days", { n: m.maxUnderwaterDays }) },
      { k: T("m.vs5050"), v: (excess >= 0 ? "+" : "") + fmtMoney(excess), cls: excess >= 0 ? "pos" : "neg" },
    ];
    $("metrics").innerHTML = cards.map((c) =>
      `<div class="metric"><div class="k">${c.k}</div>
       <div class="v ${c.cls || ""}">${c.v}</div></div>`
    ).join("");
  }

  // ---- 净值曲线 ----
  function activeCurves() {
    const on = {};
    // pro-only 曲线（混合保护、均线轮动）在非高级模式下即使带 .on 也不参与计算与绘制
    document.querySelectorAll("#curveToggle span").forEach((s) => {
      const vis = !s.classList.contains("pro-only") || proOn();
      on[s.dataset.k] = vis && s.classList.contains("on");
    });
    return on;
  }

  function renderChart(res, src) {
    const on = activeCurves();
    const series = [];
    const defs = [
      { k: "strategy", name: T("curve.strategy"), data: res.equityStrategy, color: "#f85149" },
      { k: "hold5050", name: T("curve.hold5050"), data: res.equity5050, color: "#8b949e" },
      { k: "holdA", name: T("curve.holdOnly", { k: src.na }), data: res.equityHoldA, color: "#1f6feb" },
      { k: "holdB", name: T("curve.holdOnly", { k: src.nb }), data: res.equityHoldB, color: "#d29922" },
    ];
    defs.forEach((d) => {
      if (!on[d.k] || !d.data) return;
      series.push({
        name: d.name, type: "line", showSymbol: false, smooth: false,
        lineStyle: { width: 1.6, color: d.color }, itemStyle: { color: d.color },
        data: d.data.map((v) => Math.round(v)),
      });
    });

    // 交易标记点叠加到策略曲线上
    // tradeByDate：当日交易索引，供 tooltip 显示该日成交类型与双边成交价
    const tradeByDate = {};
    res.tradeMarks.forEach((t) => { tradeByDate[t.date] = t; });
    if (on.strategy && res.tradeMarks.length) {
      const dateIdx = {};
      res.equityDates.forEach((d, i) => dateIdx[d] = i);
      const markData = res.tradeMarks.map((t) => ({
        name: T("trade.kind." + t.kind), xAxis: dateIdx[t.date], yAxis: Math.round(t.equity),
        symbol: t.kind === "add" ? "triangle" : "arrow",
        symbolRotate: t.kind === "add" ? 180 : 0,
        itemStyle: { color: t.kind === "add" ? "#f85149" : "#3fb950" },
      }));
      series[0].markPoint = { symbolSize: 10, data: markData, label: { show: false } };
    }

    // 累计投入成本线（虚线）：一次性口径恒为初始本金；定投口径逐月台阶上移。
    // res.flows 与 equityDates 对齐（flows[0]=初始本金，其后为当日注入额），直接前缀和即可。
    // 作用：曲线跌破此线即账面浮亏，回升穿越此线即「回本」，可直观读出回本时间点。
    // costData 无论是否勾选显示都先算好：tooltip 的「涨跌幅」列要用它当分母
    // （各条曲线现金流完全一致，所以统一以当日累计投入为基准才有可比性）。
    let costData = null;
    if (res.flows && res.flows.length === res.equityDates.length) {
      let acc = 0;
      costData = res.flows.map((f) => { acc += (f || 0); return Math.round(acc); });
    }
    if (on.cost && costData) {
      series.push({
        name: T("curve.cost"), type: "line", showSymbol: false, smooth: false,
        lineStyle: { width: 1.4, color: "#a371f7", type: "dashed" },
        itemStyle: { color: "#a371f7" },
        z: 1, data: costData,
      });
    }

    // 对比线（默认都不勾选）：与其他曲线同一现金流全投该基准，按其价格增长折算成
    // 同等资金的净值。各基准数据起点之前为 null，这里必须保留 null（不能 Math.round
    // 成 0），ECharts 会自动断开该段。
    [
      ["csi300", "curve.csi300", "equityCSI300", "#3fb950"],
    ].forEach(([k, i18nKey, field, color]) => {
      const arr = res[field];
      if (!on[k] || !arr || arr.length !== res.equityDates.length) return;
      series.push({
        name: T(i18nKey), type: "line", showSymbol: false, smooth: false,
        lineStyle: { width: 1.4, color }, itemStyle: { color },
        z: 1, connectNulls: false,
        data: arr.map((v) => (v == null ? null : Math.round(v))),
      });
    });

    chart.setOption({
      backgroundColor: "transparent",
      tooltip:{
        trigger: "axis",
        formatter: (ps) => {
          // 三列表格布局：名称 | 金额 | 相对当日累计投入的大致涨跌幅。
          // 用表格而不是纯文本拼接，是为了金额/涨跌幅右对齐、不同行不会挤在一起。
          const idx = ps[0].dataIndex;
          const cost = costData ? costData[idx] : 0;
          const costName = T("curve.cost");
          let rows = "";
          ps.forEach((p) => {
            if (p.value == null) return;
            // 成本线自身即基准，显示涨跌幅没有意义
            const isCost = p.seriesName === costName;
            let ret = "—", col = "#8b949e";
            if (!isCost && cost > 0) {
              const d = (+p.value) - cost;
              ret = fmtRoughRet(+p.value, cost);
              col = d >= 0 ? "#3fb950" : "#f85149";
            }
            rows += `<tr><td style="padding:2px 0">${p.marker}${p.seriesName}</td>`
              + `<td style="padding:2px 0 2px 18px;text-align:right">$${(+p.value).toLocaleString()}</td>`
              + `<td style="padding:2px 0 2px 14px;text-align:right;color:${col}">${ret}</td></tr>`;
          });
          // 表头显示「回测起始日 → 当前落点日」：tooltip 里的金额都是从起始日
          // 累计到该落点的结果，只给落点日容易让人误以为是当日数值。
          const d0 = res.equityDates[0];
          const dCur = ps[0].axisValueLabel;
          const yrs = (new Date(dCur) - new Date(d0)) / (365.25 * 86400000);
          let s = `<span style="color:#8b949e;font-size:12px">${d0} → </span>`
            + `<b>${dCur}</b>`
            + `<span style="color:#8b949e;font-size:12px"> · ${T("curve.span", { y: yrs.toFixed(1) })}</span>`
            + `<table style="border-collapse:collapse;margin-top:4px">${rows}</table>`;
          // 同时显示策略与成本线时，附带当日相对累计投入的浮盈/浮亏，便于判断是否已回本
          const pc = ps.find((p) => p.seriesName === costName);
          const pst = ps.find((p) => p.seriesName === T("curve.strategy"));
          if (pc && pst) {
            const diff = (+pst.value) - (+pc.value);
            const col = diff >= 0 ? "#3fb950" : "#f85149";
            const pct = (+pc.value) > 0 ? ` (${diff >= 0 ? "+" : ""}${(diff / (+pc.value) * 100).toFixed(1)}%)` : "";
            s += `<span style="color:${col}">${T("curve.pnl")}: ${diff >= 0 ? "+" : "-"}$`
              + `${Math.abs(Math.round(diff)).toLocaleString()}${pct}</span><br/>`;
          }
          // 该日若发生补仓/减仓，附带当日成交价（收盘价即成交价）
          const tr = tradeByDate[ps[0].axisValueLabel];
          if (tr) {
            const col = tr.kind === "add" ? "#f85149" : "#3fb950";
            s += `<span style="color:${col}">● ${T("trade.kind." + tr.kind)}</span> `
              + `${src.na} ${fmtPrice(tr.priceA)} / ${src.nb} ${fmtPrice(tr.priceB)}<br/>`;
          }
          return s;
        },
      },
      legend: { textStyle: { color: "#e6edf3" }, top: 0 },
      grid: { left: 60, right: 24, top: 40, bottom: 60 },
      // showMaxLabel：X 轴标签默认按间隔抽样，最右端那个标签往往不是最后一个交易日，
      // 容易被误读成「数据只更新到那天」。强制把末端日期显示出来。
      xAxis: { type: "category", data: res.equityDates, axisLabel: { color: "#8b949e", showMaxLabel: true } },
      yAxis: {
        type: on.log ? "log" : "value",
        axisLabel: { color: "#8b949e", formatter: (v) => "$" + (v / 1000) + "k" },
        splitLine: { lineStyle: { color: "#21262d" } },
      },
      dataZoom: [
        { type: "inside", start: 0, end: 100 },
        { type: "slider", start: 0, end: 100, height: 18, bottom: 24 },
      ],
      series,
    }, true);
  }

  // ---- 逐笔交易表 ----
  // trades 元素为 [日期, 类型, 说明, 基准端成交价, 杠杆端成交价, 基准端成交后市值, 杠杆端成交后市值]，
  // 价格即成交当日两标的收盘价（本模型按收盘价换仓），市值＝成交后持股数×当日收盘价。
  // 成交后总资金取 tradeMarks 的 equity（与 trades 一一对应）。
  function tradeRowsHTML(res) {
    return res.trades.map((t, i) => {
      const eq = res.tradeMarks[i] ? fmtMoney(res.tradeMarks[i].equity) : "-";
      const cls = t[1] === "add" ? "buy" : "sell";
      const pa = t[3] != null ? fmtPrice(t[3]) : "-";
      const pb = t[4] != null ? fmtPrice(t[4]) : "-";
      const va = t[5] != null ? fmtMoney(t[5]) : "-";
      const vb = t[6] != null ? fmtMoney(t[6]) : "-";
      const kind = T("trade.kind." + t[1]);
      const desc = t[2] && t[2].k ? T(t[2].k, t[2].v) : (t[2] || "");
      return `<tr><td>${t[0]}</td><td class="${cls}">${kind}</td><td>${desc}</td><td>${pa}</td><td>${pb}</td><td>${va}</td><td>${vb}</td><td>${eq}</td></tr>`;
    });
  }

  // 表头的价格/市值列名随数据源变化（如 SMH 成交价 / SOXL 持仓市值）
  function setTradeHead(ids, src) {
    if (!$(ids[0])) return;
    $(ids[0]).textContent = T("trade.th.priceDyn", { k: src.na });
    $(ids[1]).textContent = T("trade.th.priceDyn", { k: src.nb });
    $(ids[2]).textContent = T("trade.th.valueDyn", { k: src.na });
    $(ids[3]).textContent = T("trade.th.valueDyn", { k: src.nb });
  }

  function renderTrades(res, src) {
    setTradeHead(["thPriceA", "thPriceB", "thValA", "thValB"], src);
    const rows = tradeRowsHTML(res);
    $("tradeBody").innerHTML = rows.join("") || `<tr><td colspan="8">${T("trade.none")}</td></tr>`;
    $("tradeCount").textContent = T("trade.count", { n: res.trades.length });
  }


  // ---- 组合横向对比（可勾选，各组共用动态统一起点） ----
  const CMP_GROUPS = [
    { key: "SMH", a: "SMH", b: "SOXL", label: "SMH / SOXL" },
    { key: "QQQ", a: "QQQ", b: "TQQQ", label: "QQQ / TQQQ" },
    { key: "USD", a: "SMH", b: "USD", label: "SMH / USD" },
  ];

  function checkedCmpGroups() {
    const on = {};
    document.querySelectorAll("#cmpToggle span").forEach((s) => on[s.dataset.k] = s.classList.contains("on"));
    return CMP_GROUPS.filter((g) => on[g.key] && (!g.pro || proOn()));
  }

  // 勾选组合共用的统一起点 = 所涉及全部标的中"最晚的起始日"（它们共同都有数据的最早一天）。
  // 例如只勾 QQQ/TQQQ 时起点可追溯到很早；
  // 一旦勾上含 SMH 的组，起点会被顶到 SMH 数据首日（Nasdaq 接口仅回溯 10 年）。
  function unifiedStart(groups) {
    const keys = new Set();
    groups.forEach((g) => { keys.add(g.a); keys.add(g.b); });
    let latest = null;
    keys.forEach((k) => {
      const s = window.PRICE_DATA[k];
      if (s && s.dates.length) {
        const first = s.dates[0];
        if (latest === null || first > latest) latest = first;
      }
    });
    return latest;
  }

  function renderCompare(capA, capB) {
    const { dd, rb } = readParams();
    const monthlyPct = monthlyPctNow();
    const groups = checkedCmpGroups();
    if (!groups.length) {
      $("cmpBody").innerHTML = `<tr><td colspan="9" class="note">${T("cmp.none")}</td></tr>`;
      $("cmpNote").textContent = "";
      return;
    }
    // 用户在上方设定的起止日期作为对比区间的约束。
    const uStart = $("startDate").value || null;
    const uEnd = $("endDate").value || null;
    // 各组自动兜底的统一起点（涉及标的中最晚上市日）——仅当用户没设起点、
    // 或用户起点早于某组上市日时兜底用；否则一律尊重用户设定的范围。
    const autoStart = unifiedStart(groups);
    $("cmpNote").textContent = uStart
      ? T("cmp.rangeUser", { s: uStart, e: uEnd || T("cmp.latest") })
      : T("cmp.rangeAuto", { s: autoStart });
    if (monthlyPct > 0) {
      $("cmpNote").textContent += T("cmp.dcaNote", { pct: DCA_PCT });
    }
    const rows = groups.map((g) => {
    // 该组的起点 = max(用户起点, 该组自身最晚上市日)；无用户起点时用兜底起点。
      const gFirst = unifiedStart([g]);
      const startDate = uStart ? (uStart > gFirst ? uStart : gFirst) : autoStart;
      let res;
      try {
        res = BT.runBacktest({
          keyA: g.a, keyB: g.b, capA, capB, drawdowns: dd, rebounds: rb,
          startDate, endDate: uEnd, monthlyPct,
          // 横向对比与主回测用同一口径：开了时间兜底，各组都带着跑
          holdDays: holdDaysNow(), holdRatio: HOLD_RATIO,
        });
      } catch (e) {
        return `<tr><td>${g.label}</td><td colspan="8" class="neg">${e.message}</td></tr>`;
      }
      const hasFlow = monthlyPct > 0;
      const m = hasFlow
        ? BT.calcFlowMetrics(res.equityDates, res.equityStrategy, res.flows)
        : BT.calcMetrics(res.equityDates, res.equityStrategy);
      const base = hasFlow
        ? BT.calcFlowMetrics(res.equityDates, res.equity5050, res.flows)
        : BT.calcMetrics(res.equityDates, res.equity5050);
      const excessCls = m.finalTotal >= base.finalTotal ? "pos" : "neg";
      const cagrShown = hasFlow ? (m.xirr === null ? m.twrCagr : m.xirr) : m.cagr;
      return `<tr>
        <td>${g.label}</td>
        <td class="note">${res.startDate} ~ ${res.endDate}</td>
        <td class="${excessCls}">${fmtMoney(m.finalTotal)}</td>
        <td class="${cagrShown >= 0 ? "pos" : "neg"}">${fmtPct(cagrShown)}</td>
        <td class="neg">${fmtPct(m.maxDD)}</td>
        <td>${m.sharpe.toFixed(2)}</td>
        <td>${fmtMoney(res.holdAllSmh)}</td>
        <td>${fmtMoney(res.holdAllSmh3)}</td>
        <td>${res.trades.length}</td>
      </tr>`;
    });
    $("cmpBody").innerHTML = rows.join("");
  }

  // ---- 高级模式（密码解锁，解锁后出现实验性数据源组合） ----
  // 说明：这是纯前端的「入口遮挡」，不是安全边界 —— 页面所有代码和数据都在
  // 浏览器里，懂行的人翻源码一样能看到。目的只是别让一般使用者误用实验性组合。
  const PRO_LS_ON = "smh_pro_on";
  const PRO_LS_PW = "smh_pro_pw_hash";
  const PRO_DEFAULT_HASH = "ece802a4-bf499064-13";   // 默认密码 618618@jd.com
  let _proOn = false;
  // 被 CSS 隐藏的 <option> 在 Safari 里依旧可选，所以直接把节点摘下来保管
  let _proOpts = [];

  function hashPw(s) {
    let h = 0x811c9dc5;                 // FNV-1a 32bit
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    let g = 5381;                       // djb2（混第二轮，降低碰撞）
    for (let j = 0; j < s.length; j++) g = ((g * 33) ^ s.charCodeAt(j)) >>> 0;
    return (h >>> 0).toString(16) + "-" + (g >>> 0).toString(16) + "-" + s.length;
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 忽略 */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* 忽略 */ } }
  function proHash() { return lsGet(PRO_LS_PW) || PRO_DEFAULT_HASH; }
  function proOn() { return _proOn; }

  function proMsg(key, cls) {
    const el = $("proMsg");
    if (!el) return;
    el.textContent = key ? T(key) : "";
    el.className = "pp-msg" + (cls ? " " + cls : "");
  }

  // 按当前解锁状态同步 UI：body class、按钮文案、<option> 的摘挂
  function applyProUI() {
    document.body.classList.toggle("pro", _proOn);
    const btn = $("proBtn");
    if (btn) {
      btn.textContent = T(_proOn ? "pro.btn.on" : "pro.btn");
      btn.classList.toggle("on", _proOn);
    }
    const sel = $("source");
    if (sel) {
      if (_proOn) {
        // 还原之前摘下的高级选项（按原始顺序追加到末尾）
        _proOpts.forEach((o) => { if (!o.parentNode) sel.appendChild(o); });
        _proOpts = [];
      } else {
        const kept = [];
        Array.prototype.slice.call(sel.options).forEach((o) => {
          if (o.getAttribute("data-pro") === "1") { kept.push(o); sel.removeChild(o); }
        });
        if (kept.length) _proOpts = kept;
        // 当前选中的恰好是被摘掉的高级源时，退回默认组合
        if (!sel.value || !SOURCES[sel.value]) sel.value = "SMH";
      }
    }
    const lock = $("proLockView"), un = $("proUnlockView");
    if (lock) lock.style.display = _proOn ? "none" : "";
    if (un) un.style.display = _proOn ? "" : "none";
  }

  // 改密码表单默认收起，只有点「修改密码」才展开，避免解锁后迎面就是一张改密码表
  function proChgShow(show) {
    const sec = $("proChgSec"), btn = $("proChgBtn");
    if (sec) sec.style.display = show ? "" : "none";
    if (btn) btn.style.display = show ? "none" : "";
    if (show && $("proOld")) $("proOld").focus();
  }

  function proOpen() {
    proMsg("");
    ["proPw", "proOld", "proNew", "proNew2"].forEach((id) => { if ($(id)) $(id).value = ""; });
    applyProUI();
    proChgShow(false);
    if ($("proMask")) $("proMask").classList.add("show");
    if (!_proOn && $("proPw")) $("proPw").focus();
  }
  function proCloseMask() { if ($("proMask")) $("proMask").classList.remove("show"); }

  // 解锁 / 退出后都要刷新：推荐参数、区间提示、横向对比表
  function proRefresh() {
    applyProUI();
    fillRecommend();
    if (window.__ready) { updateRange(true); run(); }
  }

  function proUnlockTry() {
    const v = ($("proPw") && $("proPw").value) || "";
    if (!v) { proMsg("pro.err.empty", "err"); return; }
    if (hashPw(v) !== proHash()) { proMsg("pro.err.wrong", "err"); return; }
    _proOn = true;
    lsSet(PRO_LS_ON, "1");
    proRefresh();
    proMsg("pro.ok.unlock", "ok");
    // 解锁即收工：扫一眼提示就关掉，状态在右上角按钮上看得见
    setTimeout(proCloseMask, 700);
  }
  function proExit() {
    _proOn = false;
    lsDel(PRO_LS_ON);
    proRefresh();
    proMsg("pro.exited", "ok");
    setTimeout(proCloseMask, 700);
  }
  function proSavePw() {
    const o = ($("proOld") && $("proOld").value) || "";
    const n = ($("proNew") && $("proNew").value) || "";
    const n2 = ($("proNew2") && $("proNew2").value) || "";
    if (hashPw(o) !== proHash()) { proMsg("pro.err.wrong", "err"); return; }
    if (n.length < 6) { proMsg("pro.err.short", "err"); return; }
    if (n !== n2) { proMsg("pro.err.mismatch", "err"); return; }
    lsSet(PRO_LS_PW, hashPw(n));
    ["proOld", "proNew", "proNew2"].forEach((id) => { if ($(id)) $(id).value = ""; });
    proChgShow(false);
    proMsg("pro.ok.saved", "ok");
  }
  function proResetPw() {
    lsDel(PRO_LS_PW);
    ["proOld", "proNew", "proNew2"].forEach((id) => { if ($(id)) $(id).value = ""; });
    proMsg("pro.ok.reset", "ok");
  }

  function bindPro() {
    const on = (id, fn) => { if ($(id)) $(id).addEventListener("click", fn); };
    on("proBtn", proOpen);
    on("proUnlock", proUnlockTry);
    on("proClose1", proCloseMask);
    on("proClose2", proCloseMask);
    on("proSave", proSavePw);
    on("proChgBtn", () => { proMsg(""); proChgShow(true); });
    on("proReset", proResetPw);
    on("proExit", proExit);
    // 右上角的一键退出：不开浮层也能退，退完顺手把浮层状态复位
    on("proQuit", () => { proExit(); proCloseMask(); });
    if ($("proMask")) {
      // 点浮层外的遮罩关闭
      $("proMask").addEventListener("click", (e) => { if (e.target === $("proMask")) proCloseMask(); });
    }
    if ($("proPw")) {
      $("proPw").addEventListener("keydown", (e) => { if (e.key === "Enter") proUnlockTry(); });
    }
  }

  // ---- 账户追踪（高级模式）----
  // 录入「建仓日期 + 总投入 + 初始杠杆端占比」后，用同一笔钱、同一个起点把四条
  // 策略各跑一遍到最新交易日：动态激进 / 动态稳健 / 纯持基准端 / 纯持杠杆端。
  // 账户清单存仓库 web/accounts.json（跨设备可见），密码只存哈希，不是安全边界。
  const ACCT_PATH = "accounts.json";
  const ACCT_LS_LAST = "smh_acct_last";
  let _acctList = [];
  let _acctSha = "";      // 写回时用于乐观锁
  let _acctOpened = null; // 当前已解锁的账户
  let _acctDateSel = null; // 建仓日期：复用主面板的三段下拉（原生 date 控件在部分浏览器点不开）

  // 建仓日期只允许选该组合真实存在行情的交易日；换组合时重填可选日期
  function acctSyncDates(keep) {
    if (!_acctDateSel) return;
    const srcKey = ($("acctFSrc") && $("acctFSrc").value) || "SMH";
    const src = SOURCES[srcKey] || SOURCES.SMH;
    const common = BT.commonDates(src.a, src.b);
    if (!common.length) return;
    _acctDateSel.setDates(common, common[common.length - 1], keep !== false);
  }

  function acctEsc(s) {
    return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function acctMsg(key, vars, cls) {
    const el = $("acctMsg");
    if (!el) return;
    el.textContent = key ? T(key, vars || {}) : "";
    el.className = "pp-msg" + (cls ? " " + cls : "");
  }
  function acctFillSel() {
    const sel = $("acctSel");
    if (!sel) return;
    const last = lsGet(ACCT_LS_LAST) || "";
    sel.innerHTML = _acctList.map((a) =>
      `<option value="${acctEsc(a.id)}">${acctEsc(a.name)}</option>`).join("");
    if (last && _acctList.some((a) => a.id === last)) sel.value = last;
    const sub = $("acctSub");
    if (sub) sub.textContent = T("acct.sub.count", { n: _acctList.length });
  }
  // 读清单优先走静态文件（Pages 上无需令牌），带时间戳绕开缓存
  function acctLoad(quiet) {
    if (!quiet) acctMsg("acct.msg.loading");
    return fetch(ACCT_PATH + "?t=" + Date.now(), { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((j) => {
        _acctList = (j && j.accounts) || [];
        acctFillSel();
      acctSyncDates(true);   // 年/月/日文案跟随语言重填
        if (!quiet) acctMsg(_acctList.length ? "" : "acct.msg.empty");
      })
      .catch((e) => {
        _acctList = [];
        acctFillSel();
      acctSyncDates(true);   // 年/月/日文案跟随语言重填
        acctMsg("acct.msg.loadFail", { e: e.message }, "err");
      });
  }

  // 四条策略各跑一遍：起点=建仓日，终点=最新交易日，不加定投、不开时间兜底
  function acctCompute(acc) {
    const src = SOURCES[acc.src] || SOURCES.SMH;
    const total = +acc.total || 0;
    const levPct = Math.min(100, Math.max(0, +acc.lev || 0));
    const capB = Math.round(total * levPct / 100);
    const capA = total - capB;
    const mk = (rec) => BT.runBacktest({
      keyA: src.a, keyB: src.b, capA, capB,
      drawdowns: rec.dd, rebounds: rec.rb,
      startDate: acc.date, endDate: null, monthlyPct: 0,
      holdDays: 0, holdRatio: HOLD_RATIO,
    });
    const recA = REC_BY_SOURCE[acc.src] || REC_BY_SOURCE.SMH;
    const recS = REC_SAFE_BY_SOURCE[acc.src] || REC_SAFE_BY_SOURCE.SMH;
    return { src, total, capA, capB, recA, recS, aggr: mk(recA), safe: mk(recS) };
  }

  function acctLevels(o) { return [15, 25, 35, 45, 50].map((lv) => o.dd[lv]).join("/"); }
  function acctRbLevels(o) { return [50, 100, 200].map((lv) => o.rb[lv]).join("/"); }

  function acctRender(acc) {
    const out = $("acctOut");
    if (!out) return;
    let c;
    try { c = acctCompute(acc); } catch (e) {
      out.innerHTML = "";
      acctMsg("acct.msg.calcFail", { e: e.message }, "err");
      return;
    }
    const dates = c.aggr.equityDates;
    const rows = [
      { name: T("acct.s.aggr"), eq: c.aggr.equityStrategy },
      { name: T("acct.s.safe"), eq: c.safe.equityStrategy },
      { name: T("acct.s.hold", { k: c.src.na }), eq: c.aggr.equityHoldA },
      { name: T("acct.s.hold", { k: c.src.nb }), eq: c.aggr.equityHoldB },
    ].map((x) => {
      const m = BT.calcMetrics(dates, x.eq);
      const fin = m ? m.finalTotal : x.eq[x.eq.length - 1];
      return {
        name: x.name, fin,
        profit: fin - c.total,
        ret: c.total > 0 ? fin / c.total - 1 : 0,
        mdd: m ? m.maxDD : 0,
      };
    });
    const bestFin = rows.reduce((a, b) => Math.max(a, b.fin), -Infinity);
    const best = rows.filter((r) => r.fin === bestFin)[0];

    const head = T("acct.out.head", {
      name: acctEsc(acc.name),
      pair: c.src.na + " / " + c.src.nb,
      date: acctEsc(acc.date),
      total: fmtMoney(c.total),
      lev: acc.lev,
    });
    const asof = T("acct.out.asof", { d: dates[dates.length - 1], n: dates.length });
    const params = T("acct.out.params", {
      d1: acctLevels(c.recA), r1: acctRbLevels(c.recA),
      d2: acctLevels(c.recS), r2: acctRbLevels(c.recS),
    });
    const body = rows.map((r) => `
      <tr${r === best ? ' class="best"' : ""}>
        <td class="name">${r.name}</td>
        <td>${fmtMoney(r.fin)}</td>
        <td class="${r.profit >= 0 ? "pos" : "neg"}">${(r.profit >= 0 ? "+" : "") + fmtMoney(r.profit)}</td>
        <td class="${r.ret >= 0 ? "pos" : "neg"}">${(r.ret >= 0 ? "+" : "") + fmtBigPct(r.ret)}</td>
        <td class="neg">${fmtPct(r.mdd)}</td>
      </tr>`).join("");
    out.innerHTML = `<div class="acct-head">${head}<br/>${asof}<br/>${params}<br/>`
      + T("acct.out.best", { name: best.name }) + `</div>
      <table><thead><tr>
        <th>${T("acct.th.strategy")}</th><th>${T("acct.th.value")}</th>
        <th>${T("acct.th.profit")}</th><th>${T("acct.th.ret")}</th>
        <th>${T("acct.th.maxdd")}</th>
      </tr></thead><tbody>${body}</tbody></table>`;
  }

  function acctUnlock() {
    const sel = $("acctSel");
    const id = sel ? sel.value : "";
    const acc = _acctList.filter((a) => a.id === id)[0];
    if (!acc) { acctMsg("acct.msg.pickFirst", {}, "err"); return; }
    const pw = ($("acctPw") && $("acctPw").value) || "";
    if (!pw) { acctMsg("acct.msg.needPw", {}, "err"); return; }
    if (hashPw(pw) !== acc.pw) { acctMsg("acct.msg.wrongPw", {}, "err"); return; }
    _acctOpened = acc;
    lsSet(ACCT_LS_LAST, acc.id);
    if ($("acctPw")) $("acctPw").value = "";
    acctMsg("acct.msg.unlocked", { name: acc.name }, "ok");
    acctRender(acc);
  }

  function acctFormShow(show) {
    const f = $("acctForm");
    if (f) f.classList.toggle("show", !!show);
    if (show) acctSyncDates(true);
    if (show && $("acctFName")) $("acctFName").focus();
  }

  // 新建账户：校验 -> 读当前仓库里的 accounts.json -> 追加 -> 写回（Contents API）
  function acctCreate() {
    const name = (($("acctFName") && $("acctFName").value) || "").trim();
    const srcKey = ($("acctFSrc") && $("acctFSrc").value) || "SMH";
    const date = ($("acctFDate") && $("acctFDate").value) || "";
    const total = +($("acctFTotal") && $("acctFTotal").value) || 0;
    const lev = +($("acctFLev") && $("acctFLev").value);
    const pw = ($("acctFPw") && $("acctFPw").value) || "";
    if (!name) { acctMsg("acct.msg.needName", {}, "err"); return; }
    if (_acctList.some((a) => a.name === name)) { acctMsg("acct.msg.dupName", {}, "err"); return; }
    if (!date) { acctMsg("acct.msg.needDate", {}, "err"); return; }
    const src = SOURCES[srcKey] || SOURCES.SMH;
    const common = BT.commonDates(src.a, src.b);
    const lo = common[0], hi = common[common.length - 1];
    if (!common.length || date < lo || date > hi) {
      acctMsg("acct.msg.badDate", { s: lo || "—", e: hi || "—" }, "err"); return;
    }
    if (!(total > 0)) { acctMsg("acct.msg.badTotal", {}, "err"); return; }
    if (!(lev >= 0 && lev <= 100)) { acctMsg("acct.msg.badLev", {}, "err"); return; }
    if (pw.length < 4) { acctMsg("acct.msg.badPw", {}, "err"); return; }

    const GH = window.GH;
    if (!GH) { acctMsg("acct.msg.needToken", {}, "err"); return; }
    const token = GH.token();
    if (!token) { acctMsg("acct.msg.needToken", {}, "err"); return; }

    const acc = {
      id: "a" + Date.now().toString(36),
      name, src: srcKey, date, total, lev,
      pw: hashPw(pw), created: new Date().toISOString().slice(0, 10),
    };
    acctMsg("acct.msg.saving");
    GH.readFile("web/" + ACCT_PATH, token).then((cur) => {
      let list = [];
      if (cur && cur.text) {
        try { list = (JSON.parse(cur.text).accounts) || []; } catch (e) { list = []; }
      }
      _acctSha = cur ? cur.sha : "";
      if (list.some((a) => a.name === name)) throw new Error("__dup__");
      list.push(acc);
      const text = JSON.stringify({ updated: new Date().toISOString(), accounts: list }, null, 2) + "\n";
      return GH.writeFile("web/" + ACCT_PATH, token, text, "chore: add account " + name, _acctSha)
        .then(() => {
          _acctList = list;
          acctFillSel();
      acctSyncDates(true);   // 年/月/日文案跟随语言重填
          if ($("acctSel")) $("acctSel").value = acc.id;
          lsSet(ACCT_LS_LAST, acc.id);
          ["acctFName", "acctFPw"].forEach((id) => { if ($(id)) $(id).value = ""; });
          acctFormShow(false);
          acctMsg("acct.msg.saved", { name: name }, "ok");
          // 线上文件要等 Pages 重新发布，先用本地这份直接出结果
          _acctOpened = acc;
          acctRender(acc);
        });
    }).catch((e) => {
      const m = e && e.message ? e.message : String(e);
      if (m === "__dup__") { acctMsg("acct.msg.dupName", {}, "err"); return; }
      if (/\b401\b/.test(m)) {
        // 令牌无效/过期：清掉本地缓存，让用户能重新输入
        if (window.GH && window.GH.tokenKey) lsDel(window.GH.tokenKey);
        acctMsg("acct.msg.badToken", {}, "err");
        return;
      }
      if (/\b(403|404)\b/.test(m)) { acctMsg("acct.msg.noWrite", {}, "err"); return; }
      acctMsg("acct.msg.saveFail", { e: m }, "err");
    });
  }

  function bindAcct() {
    const on = (id, fn) => { if ($(id)) $(id).addEventListener("click", fn); };
    if ($("acctDateSel") && $("acctFDate")) {
      _acctDateSel = DateSel("acctDateSel", "acctFDate", null);
      acctSyncDates(false);
    }
    if ($("acctFSrc")) {
      $("acctFSrc").addEventListener("change", () => acctSyncDates(true));
    }
    on("acctOpen", acctUnlock);
    on("acctReload", () => { acctLoad(false); });
    on("acctToken", () => {
      if (!window.GH || typeof window.GH.token !== "function") return;
      const key = window.GH.tokenKey;
      const before = key ? (lsGet(key) || "") : "";
      window.GH.token(true); // 强制弹出输入框，覆盖已存的旧令牌
      const after = key ? (lsGet(key) || "") : "";
      if (!after) { acctMsg("acct.msg.tokenCleared", {}, "warn"); }
      else if (after !== before) { acctMsg("acct.msg.tokenSet", {}, "ok"); }
      else { acctMsg(""); }
    });
    on("acctNewBtn", () => { acctMsg(""); acctFormShow(true); });
    on("acctCancel", () => { acctMsg(""); acctFormShow(false); });
    on("acctCreate", acctCreate);
    if ($("acctPw")) {
      $("acctPw").addEventListener("keydown", (e) => { if (e.key === "Enter") acctUnlock(); });
    }
    if ($("acctSel")) {
      // 换账户即关掉上一个账户的结果，必须重新输密码
      $("acctSel").addEventListener("change", () => {
        _acctOpened = null;
        if ($("acctOut")) $("acctOut").innerHTML = "";
        acctMsg("");
      });
    }
  }

  // ---- 事件绑定 ----
  function bind() {
    bindPro();
    bindAcct();
    $("run").addEventListener("click", run);
    $("source").addEventListener("change", () => { fillRecommend(); updateRange(true); run(); });
    $("recommend").addEventListener("click", () => { fillRecommend(); run(); });
    // 推荐风格（激进 / 稳健）切换：直接把对应那套参数填进去并重算
    if ($("recStyle")) {
      $("recStyle").addEventListener("change", () => { fillRecommend(); run(); });
    }
    // 改动任一档位数值时，刷新「是否落在推荐区间内」的提示（不重跑回测）
    document.querySelectorAll(".dd, .rb").forEach((el) => {
      el.addEventListener("input", updateBands);
    });
    // 初始配比推荐：选好起始日期后点按钮才计算并展示（点一次后，改金额/日期会同步刷新）
    if ($("allocAdvise")) {
      $("allocAdvise").addEventListener("click", renderAllocTip);
    }
    // 改动两端投入金额时，同比刷新初始配比建议（不重跑回测，避免输入过程中频繁计算）
    ["capA", "capB"].forEach((id) => {
      if ($(id)) $(id).addEventListener("input", refreshAllocTip);
    });
    // 勾选/取消定投：切换到对应口径的推荐参数并立即重跑，省掉手动点一次推荐
    if ($("dca")) {
      $("dca").addEventListener("change", () => { fillRecommend(); run(); });
    }
    // 勾选/取消时间兜底、或改天数：直接重跑（推荐参数不随它变，推荐参数是在「不开兜底」口径下搜出来的）
    if ($("holdOn")) {
      $("holdOn").addEventListener("change", () => {
        const w = $("holdWrap");
        if (w) w.classList.toggle("on", $("holdOn").checked);
        run();
      });
    }
    if ($("holdDays")) {
      $("holdDays").addEventListener("change", () => { if ($("holdOn") && $("holdOn").checked) run(); });
    }
    document.querySelectorAll("#curveToggle span").forEach((s) => {
      s.addEventListener("click", () => {
        s.classList.toggle("on");
        if (lastResult) renderChart(lastResult.res, lastResult.src);
      });
    });
    document.querySelectorAll("#cmpToggle span").forEach((s) => {
      s.addEventListener("click", () => {
        s.classList.toggle("on");
        renderCompare(+$("capA").value || 0, +$("capB").value || 0);
      });
    });
    window.addEventListener("resize", () => chart.resize());
    // 语言切换：回填静态文案 + 重绘动态文案。
    // 注意不要调 buildInputs()，否则会把用户改过的档位数值重置回推荐值；
    // 这里只改 label 文本，日期下拉的年/月/日文案由 updateRange() 重填。
    window.addEventListener("smh:langchange", () => {
      if (window.I18N) I18N.applyStatic();
      document.querySelectorAll("#ddRow .field").forEach((f) => {
        const el = f.querySelector(".dd"), lb = f.querySelector("label");
        if (el && lb) lb.textContent = T("inp.ddLabel", { lv: el.dataset.lv });
      });
      document.querySelectorAll("#rbRow .field").forEach((f) => {
        const el = f.querySelector(".rb"), lb = f.querySelector("label");
        if (el && lb) lb.textContent = T("inp.rbLabel", { lv: el.dataset.lv });
      });
      updateBands();
      renderRecStyleNote();
      applyProUI();   // applyStatic 会把 #proBtn 文案刷回「🔒」，这里按状态再修正
      acctFillSel();
      acctSyncDates(true);   // 年/月/日文案跟随语言重填
      if (_acctOpened) acctRender(_acctOpened);
      updateRange();
      if (window.__ready) run();
    });
  }

  // ---- 启动 ----
  if (!window.PRICE_DATA) {
    document.body.innerHTML = "<p style='color:#f85149;padding:40px'>" + T("boot.noData") + "</p>";
    return;
  }
  // 初始化两个下拉式日期选择器；用户改动任一段即触发重算(与原生 change 行为一致)
  startSel = DateSel("startSel", "startDate", () => { if (window.__ready) run(); });
  endSel = DateSel("endSel", "endDate", () => { if (window.__ready) run(); });
  // 先恢复高级模式状态，再建输入区（高级模式控制趋势面板的显隐）
  _proOn = lsGet(PRO_LS_ON) === "1";
  applyProUI();
  buildInputs();
  updateRange();
  bind();
  window.__ready = true;
  run();
  acctLoad(true);})();
// ===== 中英双语词典与切换引擎（web 版） =====
// 约定：
//   · 词典键用点分命名，zh / en 必须一一对应；缺失时按 当前语言 -> zh -> key 回退。
//   · 标的名（SMH / SOXL / QQQ / TQQQ / USD）与数字、货币符号不翻译。
//   · 静态文案写在 index.html 的 data-i18n / data-i18n-html / data-i18n-title /
//     data-i18n-aria 属性里，由 applyStaticI18n() 统一刷新；
//     动态文案（app.js、backtest.js）一律调用 T(key, vars) 生成。
//   · 当前语言存 localStorage['smh_lang']，默认 zh；切换时同步 <html lang>。
window.I18N = { zh: {}, en: {} };

// ---------- 页头 / 全局 ----------
Object.assign(window.I18N.zh, {
  "doc.title": "SMH 回撤补仓策略回测",
  "lang.zh": "中文",
  "lang.en": "English",
  "hdr.h1": "半导体 ETF · 回撤补仓策略回测",
  "hdr.sub": '纯浏览器运行，调参后实时重算。SMH=1x 基准端，SOXL/TQQQ/USD=杠杆端。<br/>'
    + '历史数据模拟回测，非市场预测，不构成投资建议 —— 请阅读<a href="#disclaimer" style="color:#f0883e">页面底部免责声明</a>。',
  "btn.update": "🔄 更新最新数据",
});
Object.assign(window.I18N.en, {
  "doc.title": "SMH Drawdown Rebalancing Backtest",
  "lang.zh": "中文",
  "lang.en": "English",
  "hdr.h1": "Semiconductor ETF · Drawdown Rebalancing Backtest",
  "hdr.sub": 'Runs entirely in your browser; every parameter change is recomputed live. SMH = 1x base leg, SOXL/TQQQ/USD = leveraged leg.<br/>'
    + 'Historical simulation only — not a market forecast and not investment advice. Please read the <a href="#disclaimer" style="color:#f0883e">disclaimer at the bottom of this page</a>.',
  "btn.update": "🔄 Update market data",
});

// ---------- 使用指引 ----------
Object.assign(window.I18N.zh, {
  "guide.summary": '📖 第一次使用？点开看这里 <span class="hint">（不看也能直接点「运行回测」）</span>',
  "guide.tldr": '<b>一句话：</b>这是个「如果当年这么买卖，今天账户里会剩多少钱」的历史模拟器——测试「大跌时把一部分钱换成涨跌放大的基金、涨回来再换回去」比一直放着不动是多赚还是少赚。<br/>'
    + '<b>最快上手：</b>点 <code>填入推荐参数</code> → 点 <code>运行回测</code>，先看图，再回来看规则。<br/>'
    + '<span class="warn">⚠️ 本策略放大下跌、不保护下跌</span>，参数基于历史最优存在过拟合，<b>不构成投资建议</b>。',
  "guide.s0.title": "完全没买过美股？先看这段",
  "guide.s0.li1": '<b>ETF 是什么</b>：一个代码就等于一篮子股票。买 <code>SMH</code> 相当于一次买下美国上市的几十家半导体公司（英伟达、台积电、博通…），不用自己挑个股。',
  "guide.s0.li2": '<b>页面里的「两端」</b>：<b>基准端</b>（SMH 半导体、QQQ 纳斯达克100）＝老老实实跟着行业涨跌；<b>杠杆端</b>（SOXL、TQQQ）＝同一个行业的「放大版」，当天涨跌乘 3 倍。放大是双向的——跌的时候也乘 3，而且行情来回震荡时它会自己慢慢磨损，所以不适合无脑拿着不管。',
  "guide.s0.li3": '<b>这个页面在干嘛</b>：拿过去十几年的真实收盘价，一天一天地模拟「当年按某套规则买卖，今天会剩多少钱」。它只是复盘历史，不预测未来，也不会帮你下单。',
  "guide.s0.li4": '<b>一句大白话</b>：平时拿着稳的那只；行业大跌时挪一部分钱去「放大版」赌反弹；等涨回来一大截，再把钱挪回稳的那只落袋。这个工具就是帮你算：这样挪来挪去，到底比躺着不动强多少。',
  "guide.s0.li5": '<b>名词小抄</b>：<b>回撤</b>＝从最高点往下亏了百分之多少（-50% 就是腰斩）；<b>CAGR</b>＝平均每年赚百分之多少；<b>夏普</b>＝每承受一分波动换来多少收益，越高越省心；<b>最长套牢天数</b>＝最久多少天账户没回到前一个高点；<b>定投</b>＝每月固定再投一笔钱；<b>净值曲线</b>＝账户总金额随时间变化的那张图。',
  "guide.s1.title": "策略只有两条规则",
  "guide.s1.li1": '<b>回撤补仓（越跌越上杠杆）</b>：基准端（如 SMH）从历史最高点跌到 -15%/-25%/-35%… 某一档时，卖掉当时基准端市值的指定比例，全部买入杠杆端（如 SOXL）。每档在同一轮下跌中只触发一次。<br/><span class="hint">说人话：跌得越狠，挪去「放大版」的钱越多。</span>',
  "guide.s1.li2": '<b>反弹减仓（涨回来就落袋）</b>：基准端从「有效底部」反弹 +50%/+100%/+200% 某一档时，卖掉当时杠杆端市值的指定比例，换回基准端。<br/><span class="hint">说人话：反弹到一定幅度，就把「放大版」赚到的钱收回来，换回稳的那只。</span>',
  "guide.s1.li3": '<b>有效底部</b>＝本轮自高点回撤超过 25% 后出现的最低价。小幅回调不算新底部，避免刚跌一点就被误判成「抄到底」。建仓当天的初始底部取「建仓日及之前 60 个交易日的区间最低价」，这样同一轮行情里早几周、晚几周进场不会差出好几倍。',
  "guide.s1.li4": '<b>不用纠结买在哪一天</b>：换回基准端的触发价不是拿你建仓那一天的价格去算，而是按建仓前 60 个交易日里的最低价算；另外，创出新高的当天也照样判断「该不该落袋」。<br/><span class="hint">说人话：同一波行情里早买一周、晚买一周，结果不会差出好几倍；也不会因为最高点刚好落在创新高那天，就白白错过一次减仓。</span>',
  "guide.s2.title": "四步跑出第一个结果",
  "guide.s2.li1": '<b>选数据源</b>：SMH/SOXL（半导体 3 倍）、QQQ/TQQQ（纳指 3 倍）、SMH/USD（半导体 2 倍）。',
  "guide.s2.li2": '<b>填投入金额</b>：基准端与杠杆端各投多少美元，默认各 5 万。',
  "guide.s2.li3": '<b>设置档位百分比</b>：不确定填多少就直接点 <code>填入推荐参数</code>（该数据源近 10 年收益最优的网格搜索结果）。填 <code>0</code> 表示这一档不操作。',
  "guide.s2.li4": '点 <code>运行回测</code>。改任何参数后重新点一次即可。',
  "guide.s3.title": "结果怎么看",
  "guide.s3.li1": '<b>参数区的状态条与小字</b>：显示当前最新价、距峰值跌幅、距有效底部涨幅，以及每一档<b>还要跌/涨到多少钱才会触发</b>——这是把回测结论用到实盘的地方。',
  "guide.s3.li2": '<b>关键指标</b>：最终总资金（到期末账户还剩多少钱）、CAGR 年化（平均每年赚多少）、最大回撤（中途最惨亏到百分之多少，越小越好）、夏普（收益与颠簸程度的性价比，越高越好）、最长套牢天数（最久多少天没回到前高）。',
  "guide.s3.li3": '<b>净值曲线</b>：动态策略 vs 50-50 不动 vs 纯持基准 vs 纯持杠杆，四条线同口径对比；「50-50 不动」是严格一半一半买入后不调仓（与你设的初始配比无关），默认不勾选；红三角＝补仓、绿箭头＝减仓；鼠标悬停看当日各条曲线数值与当日成交价。资金差距过大时勾上「对数坐标」更易读。',
  "guide.s3.li4": '<b>组合横向对比</b>：同一区间内几组标的谁更强。',
  "guide.s3.li5": '<b>逐笔交易明细</b>：每次换仓的日期、方向、换了多少钱、<b>当天两端的成交价</b>（本模型按当日收盘价成交）、<b>成交后两端各自的持仓市值</b>、成交后总资金。',
  "guide.s3.li6": '<b>进场建议</b>（页面最底部）：按当前选中组合的真实状态，给出此刻两端配比与之后各档的触发价与金额。',
  "guide.s3.li7": '<b>每月定投</b>（运行回测那一栏的勾选框）：勾上后每月第一个交易日注入「起始资金的 1%」全额买入基准端，四条对比曲线用同一现金流。此时点「填入推荐参数」会填入<b>按定投口径重新网格搜索</b>出的加减仓比例（参数区下方会列出与一次性投入的差异），指标也换成 XIRR / TWR + 累计投入、净盈亏，因为陆续投钱时净值倍数已不可比。勾选框右侧会显示<b>截止回测末日的累计定投总额</b>（期数 × 每月金额）以及「起始本金 + 定投 = 累计投入」。',
  "guide.s4.title": "必须知道的三点（风险）",
  "guide.s4.li1": '<span class="warn">本策略放大下跌、不保护下跌</span>：越跌越加杠杆，极端行情下可能在最低点满仓杠杆，回撤远大于纯持基准。',
  "guide.s4.li2": '参数是在历史数据上找最优，<b>存在过拟合</b>，未来不会原样重现。',
  "guide.s4.li3": '在线版行情为发布时的快照；想抓最新数据请克隆仓库后用 <code>python web/serve.py</code> 本地运行。结果仅为研究用途，<b>不构成投资建议</b>。',
});
Object.assign(window.I18N.en, {
  "guide.summary": '📖 First time here? Open this <span class="hint">(or just hit “Run backtest”)</span>',
  "guide.tldr": '<b>In one line:</b> this is a “what would my account be worth today if I had traded that way back then” simulator — it measures whether rotating part of your money into an amplified fund during big declines, and rotating back after big rebounds, beats simply leaving everything alone.<br/>'
    + '<b>Fastest start:</b> click <code>Fill recommended</code> → click <code>Run backtest</code>; look at the chart first, read the rules later.<br/>'
    + '<span class="warn">⚠️ This strategy amplifies declines and offers no downside protection.</span> The parameters are historically optimised and therefore overfitted. <b>Not investment advice.</b>',
  "guide.s0.title": "Never bought a US stock before? Start here",
  "guide.s0.li1": '<b>What an ETF is</b>: one ticker equals a whole basket of stocks. Buying <code>SMH</code> is like buying dozens of US-listed semiconductor companies at once (Nvidia, TSMC, Broadcom …) without picking individual names.',
  "guide.s0.li2": '<b>The two “legs” on this page</b>: the <b>base leg</b> (SMH for semis, QQQ for the Nasdaq-100) simply tracks the sector. The <b>leveraged leg</b> (SOXL, TQQQ) is the “amplified” version of the same sector — it multiplies each day’s move by 3. The amplification cuts both ways: declines are tripled too, and in a choppy sideways market it slowly bleeds value, so it is not something to buy and forget.',
  "guide.s0.li3": '<b>What this page does</b>: it replays the real daily closing prices of the past 10+ years, day by day, to show what your account would be worth today under a given set of buy/sell rules. It only replays history — it does not predict the future and it never places an order.',
  "guide.s0.li4": '<b>In plain words</b>: hold the steady one most of the time; when the sector crashes, move part of the money into the amplified one to bet on a rebound; once it has recovered a lot, move the money back into the steady one. This tool simply calculates whether all that shuffling beats doing nothing.',
  "guide.s0.li5": '<b>Jargon cheat sheet</b>: <b>drawdown</b> = how far you are down from the previous peak (-50% means cut in half); <b>CAGR</b> = average yearly return; <b>Sharpe</b> = return earned per unit of bumpiness, higher is calmer; <b>longest underwater streak</b> = the longest stretch of days before the account got back to its previous high; <b>monthly contributions</b> = adding a fixed amount every month; <b>equity curve</b> = the chart of your total account value over time.',
  "guide.s1.title": "The strategy has only two rules",
  "guide.s1.li1": '<b>Drawdown add-on (more leverage as it falls)</b>: when the base leg (e.g. SMH) is down -15% / -25% / -35% … from its all-time high, sell the specified share of the current base-leg value and put all of it into the leveraged leg (e.g. SOXL). Each level fires only once per decline.<br/><span class="hint">In plain words: the harder it falls, the more money moves into the amplified one.</span>',
  "guide.s1.li2": '<b>Rebound trim (bank it once it recovers)</b>: when the base leg has rebounded +50% / +100% / +200% off the “valid bottom”, sell the specified share of the current leveraged-leg value and rotate it back into the base leg.<br/><span class="hint">In plain words: after a decent rebound, take the amplified leg’s profit back into the steady one.</span>',
  "guide.s1.li3": '<b>Valid bottom</b> = the lowest price reached after the base leg has fallen more than 25% from its high. Shallow pullbacks do not create a new bottom, so a small dip is never mistaken for “the bottom is in”. On the entry day the initial bottom is the lowest close over the 60 trading days up to and including entry, so entering a few weeks earlier or later in the same cycle no longer changes the result several times over.',
  "guide.s1.li4": '<b>No need to agonize over the exact entry day</b>: the rotate-back trigger is based on the lowest close of the 60 trading days before entry, not the single price of your entry day — and a day that sets a new high is still checked for a trim.<br/><span class="hint">In plain words: buying a week earlier or later in the same cycle no longer changes the outcome several times over, and you no longer miss a trim just because the peak happened to land on a new-high day.</span>',
  "guide.s2.title": "Four steps to your first result",
  "guide.s2.li1": '<b>Pick a data source</b>: SMH/SOXL (semis, 3x), QQQ/TQQQ (Nasdaq-100, 3x), SMH/USD (semis, 2x).',
  "guide.s2.li2": '<b>Enter the capital</b> allocated to the base leg and the leveraged leg in USD; the default is 50,000 each.',
  "guide.s2.li3": '<b>Set the level percentages</b>. Not sure what to use? Just click <code>Fill recommended</code> (the grid-search optimum of the last 10 years for that data source). A <code>0</code> means that level is skipped.',
  "guide.s2.li4": 'Click <code>Run backtest</code>. After changing any parameter, just click it again.',
  "guide.s3.title": "How to read the output",
  "guide.s3.li1": '<b>Status bars and fine print in the parameter card</b>: current price, drawdown from the peak, rebound off the valid bottom, and for every level <b>the exact price it would trigger at</b> — this is where the backtest meets live trading.',
  "guide.s3.li2": '<b>Key metrics</b>: final total equity (what the account is worth at the end), CAGR (average yearly return), max drawdown (the worst peak-to-trough loss along the way, lower is better), Sharpe (return per unit of bumpiness, higher is better) and the longest underwater streak (longest stretch without a new high).',
  "guide.s3.li3": '<b>Equity curves</b>: dynamic strategy vs 50-50 buy & hold vs base leg only vs leveraged leg only, all on the same cash-flow basis. “50-50 buy & hold” is a strict half/half purchase with no rebalancing (independent of the initial split you set) and is off by default. Red triangle = add-on, green arrow = trim; hover to read every curve plus that day’s fill prices. When the gap gets large, switch on “Log scale”.',
  "guide.s3.li4": '<b>Pair comparison</b>: which pair was stronger over the same window.',
  "guide.s3.li5": '<b>Trade log</b>: date, direction, amount rotated, <b>both fill prices of that day</b> (this model fills at the daily close), <b>the position value of each leg right after the trade</b>, and the total equity after the trade.',
  "guide.s3.li6": '<b>Entry plan</b> (bottom of the page): based on the real current state of the selected pair, it gives today’s split between the two legs plus the trigger price and amount of every later level.',
  "guide.s3.li7": '<b>Monthly contributions</b> (the checkbox next to Run backtest): on the first trading day of each month, 1% of the starting capital is added and fully invested in the base leg; all four curves use the same cash flow. With it on, “Fill recommended” loads ratios from a <b>grid search re-run on the contribution basis</b> (the differences versus the lump-sum optimum are listed below the parameter card), and the metrics switch to XIRR / TWR plus total invested and net P/L, because equity multiples are no longer comparable once money is added over time. To the right of the checkbox you get the <b>total contributed up to the backtest end date</b> (periods × monthly amount) plus “starting capital + contributions = total invested”.',
  "guide.s4.title": "Three things you must know (risk)",
  "guide.s4.li1": '<span class="warn">This strategy amplifies declines and offers no downside protection.</span> It adds leverage as prices fall, so in extreme markets you can end up fully leveraged at the lows, with a drawdown far worse than holding the base leg.',
  "guide.s4.li2": 'The parameters are optimised on historical data and are therefore <b>overfitted</b>; the future will not repeat them exactly.',
  "guide.s4.li3": 'The online build ships a price snapshot taken at publish time. To pull fresh data, clone the repo and run <code>python web/serve.py</code> locally. Results are for research only and are <b>not investment advice</b>.',
});

// ---------- 参数区 ----------
Object.assign(window.I18N.zh, {
  "param.h2": "策略参数",
  "param.source": "数据源",
  "param.src.SMH": "SMH / SOXL（半导体·3x）",
  "param.src.QQQ": "QQQ / TQQQ（纳指100·3x）",
  "param.src.USD": "SMH / USD（半导体·2x）",
  "param.capA": "基准端投入 ($)",
  "param.capB": "杠杆端投入 ($)",
  "param.start": "起始日期",
  "param.end": "截止日期",
  "aria.startY": "起始年", "aria.startM": "起始月", "aria.startD": "起始日",
  "aria.endY": "截止年", "aria.endM": "截止月", "aria.endD": "截止日",
  "param.allocAdvise": "💡 初始配比推荐",
  "param.allocAdvise.title": "按当前数据源、总投入与起始日期在历史价格空间中的位置，推荐开局的基准端/杠杆端配比",
  "param.ddLbl": "▼ 回撤补仓：基准端相对峰值回撤达标时，卖出基准端市值的百分比转买杠杆端",
  "param.rbLbl": "▲ 反弹减仓：基准端相对有效底部反弹达标时，卖出杠杆端市值的百分比转买基准端",
  "btn.run": "运行回测",
  "btn.recommend": "填入推荐参数",
  "rec.style.label": "推荐风格",
  "rec.style.title": "激进档追求收益最大（减仓偏晚、一次减完，回撤更深）；稳健档在更严的回撤护栏下按「收益/回撤」排序，减仓改为分批渐进，回撤明显更小、收益也更低",
  "rec.style.aggr": "激进（收益优先）",
  "rec.style.safe": "稳健（回撤优先）",
  "rec.style.note": "{name}：近 10 年 {mult}x，最大回撤 {mdd}%（另一档 {omult}x / {omdd}%）",
  "rec.style.dcaNote": "定投口径的推荐参数只有一套，推荐风格对其不生效",
  "dca.label": "每月定投（起始资金的 1%）",
  "dca.title": "每月第一个交易日注入「基准端+杠杆端起始资金之和」的 1%，全额买入基准端，之后是否换成杠杆端仍由上面的回撤档位决定",
  "hold.label": "时间兜底（持杠杆满 N 日强制换回）",
  "hold.title": "风险上限工具（默认关闭）：连续持有杠杆端满 N 个交易日仍未触发任何反弹减仓档时，强制把杠杆端全部换回基准端。用途是堵住「+200% 换回线高于历史新高 → 长熊里永不触发 → 无限期满杠杆」的漏洞。注意：历史回测中它是纯成本，末值会明显下降",
  "hold.days.title": "强制换回所需的连续持有杠杆端交易日数（756 ≈ 3 年）",
  "trend.lbl": "📈 趋势过滤（200 日均线动态杠杆 + 包络带阶梯离场）",
  "trend.label": "启用趋势过滤",
  "trend.title": "《Leverage for the Long Run》式的趋势择时：基准端价格在长均线上方才持杠杆，跌破包络带并确认后清空杠杆换回基准端",
  "trend.long": "长均线（日）",
  "trend.buf": "包络带缓冲 (%)",
  "trend.confirm": "确认天数",
  "trend.short": "短均线（日）",
  "trend.cut": "跌破短均线减仓 (%)",
  "trend.deep": "深跌交还阈值 (%)",
  "trend.deep.title": "混合模式：基准端自高点回撤达到该幅度后，暂时交还给「回撤补仓阶梯」逻辑，即深跌时照样加杠杆；价格重新站上长均线后再交回趋势过滤。填 0 表示不启用混合",
  "trend.block": "空头期不补仓",
  "trend.block.title": "清空杠杆期间忽略回撤补仓档，避免「今天补进去、明天又被清掉」的来回摩擦",
  "trend.reenter": "转多恢复仓位",
  "trend.reenter.title": "价格重新站上均线时，把杠杆占比恢复到减仓前的水平；关闭则等回撤档位自然触发",
  "trend.note": "纯趋势过滤能压低最大回撤（SMH/SOXL 全历史约 -80% → -59%），但末值也大幅下降（约 2136x → 114x）——超额收益恰恰来自「深跌时加杠杆」。因此这里用「深跌交还阈值」做混合：默认 35%，浅跌交给趋势过滤避险，跌穿 35% 后交还补仓阶梯继续加杠杆。完整机制与逐笔成交见下方「混合保护策略详情」卡片。",
});
Object.assign(window.I18N.en, {
  "param.h2": "Strategy parameters",
  "param.source": "Data source",
  "param.src.SMH": "SMH / SOXL (semis · 3x)",
  "param.src.QQQ": "QQQ / TQQQ (Nasdaq-100 · 3x)",
  "param.src.USD": "SMH / USD (semis · 2x)",
  "param.capA": "Base leg capital ($)",
  "param.capB": "Leveraged leg capital ($)",
  "param.start": "Start date",
  "param.end": "End date",
  "aria.startY": "Start year", "aria.startM": "Start month", "aria.startD": "Start day",
  "aria.endY": "End year", "aria.endM": "End month", "aria.endD": "End day",
  "param.allocAdvise": "💡 Suggest initial split",
  "param.allocAdvise.title": "Suggests the opening base-leg / leveraged-leg split based on the selected data source, total capital and where the start date sits in the historical price range",
  "param.ddLbl": "▼ Drawdown add-on: when the base leg hits a drawdown level versus its peak, sell this share of the base-leg value and buy the leveraged leg",
  "param.rbLbl": "▲ Rebound trim: when the base leg hits a rebound level off the valid bottom, sell this share of the leveraged-leg value and buy back the base leg",
  "btn.run": "Run backtest",
  "btn.recommend": "Fill recommended",
  "rec.style.label": "Preset",
  "rec.style.title": "Aggressive maximises return (de-leverages late and all at once, deeper drawdown); Balanced runs the same search under a tighter drawdown cap and ranks by return/drawdown, so de-leveraging becomes gradual — much smaller drawdown, lower return.",
  "rec.style.aggr": "Aggressive (return first)",
  "rec.style.safe": "Balanced (drawdown first)",
  "rec.style.note": "{name}: {mult}x over the last 10 years, max drawdown {mdd}% (other preset {omult}x / {omdd}%)",
  "rec.style.dcaNote": "The monthly-contribution preset has a single parameter set; this selector does not apply.",
  "dca.label": "Monthly contribution (1% of starting capital)",
  "dca.title": "On the first trading day of each month, 1% of the combined starting capital is added and fully invested in the base leg; whether it later rotates into the leveraged leg is still decided by the drawdown levels above",
  "hold.label": "Time-based exit (force back after N days in the leveraged leg)",
  "hold.title": "Risk-cap tool (off by default): if the leveraged leg has been held for N consecutive trading days without triggering any rebound-trim level, the whole leveraged leg is rotated back into the base leg. It closes the hole where a +200% trim line sits above the all-time high, never triggers in a long bear market and leaves you fully leveraged indefinitely. Note: in historical backtests it is a pure cost and clearly lowers the final value",
  "hold.days.title": "Consecutive trading days holding the leveraged leg before the forced rotation (756 ≈ 3 years)",
  "trend.lbl": "📈 Trend filter (200-day MA leverage rotation + envelope stepped exit)",
  "trend.label": "Enable trend filter",
  "trend.title": "Trend timing in the spirit of \"Leverage for the Long Run\": hold leverage only while the base leg trades above its long moving average; clear it once price breaks the envelope band for N confirmed days",
  "trend.long": "Long MA (days)",
  "trend.buf": "Envelope buffer (%)",
  "trend.confirm": "Confirmation days",
  "trend.short": "Short MA (days)",
  "trend.cut": "Trim below short MA (%)",
  "trend.deep": "Deep-dip handover (%)",
  "trend.deep.title": "Hybrid mode: once the base leg is down this far from its high, control is handed back to the drawdown add-on ladder (i.e. keep adding leverage deep in the crash); the trend filter takes over again after price reclaims the long MA. Set 0 to disable the hybrid.",
  "trend.block": "No dip-buying while bearish",
  "trend.block.title": "Ignore drawdown add-on tiers while leverage is cleared, avoiding the churn of buying today and being forced out tomorrow",
  "trend.reenter": "Restore weight on re-entry",
  "trend.reenter.title": "When price reclaims the moving average, restore the leveraged weight to its pre-trim level; if off, wait for the drawdown tiers to fire naturally",
  "trend.note": "A pure trend filter cuts the worst drawdown (SMH/SOXL full history roughly -80% → -59%) but also costs a lot of terminal value (about 2136x → 114x) — the excess return comes precisely from adding leverage deep in a crash. The \"deep-dip handover\" field blends the two: at the default 35%, shallow dips are handled by the trend filter while anything beyond -35% is handed back to the add-on ladder. See the \"Hybrid protected strategy\" card below for the full mechanism and the trade-by-trade log.",
});

// ---------- 混合保护策略详情（高级模式专属） ----------
Object.assign(window.I18N.zh, {
  "hyb.h2": "混合保护策略详情（高级模式）",
  "hyb.sub": "区间 {s} ~ {e}",
  "hyb.intro": "「混合保护策略」= 当前这套补仓/减仓参数 + 趋势过滤 + 深跌交还。它不改动你上面的回撤档位与反弹档位，只在「什么时候允许持杠杆」这件事上多加一层均线判断，并在跌得足够深时把控制权交还给补仓阶梯。下表与下方成交记录完全按你设定的起始/截止日期区间计算。",
  "hyb.how.h": "🔀 混合操作思路（状态机）",
  "hyb.step1": "① <b>趋势正常</b>：基准端价格在长均线上方 → 完全按你设定的回撤补仓/反弹减仓阶梯运行，与「动态策略」一模一样。",
  "hyb.step2": "② <b>短均线破位</b>：跌破短均线 → 先减掉当前杠杆端的一档（默认 30%），并记下减仓前的杠杆占比；站回短均线后按该占比买回。",
  "hyb.step3":"③ <b>长均线破位（风控中）</b>：跌破长均线减去包络带缓冲、且连续确认若干日 → 清空杠杆端全部换回基准端；此期间忽略回撤补仓档（避免补进去又被清掉的来回摩擦）。",
  "hyb.step4": "④ <b>深跌交还</b>：若基准端自高点回撤 ≥ 深跌交还阈值（默认 35%）且仍在长均线下方 → 暂停趋势过滤，清空已触发记录，把仓位交还给回撤补仓阶梯按当前跌幅逐档重新加杠杆（这是超额收益的来源）。",
  "hyb.step5": "⑤ <b>交回趋势过滤</b>：价格重新站上长均线 → 退出深跌模式，均线状态与杠杆占比记录全部重置，回到 ①。阈值填 0 即关闭混合，退化为纯趋势过滤。",
  "hyb.when.h": "🧭 哪段时间进场，混合保护比动态策略更赚（真金白银对照）",
  "hyb.when.intro": "看法很简单：<b>假设你拿 10 万美元（SMH 18,000 + SOXL 82,000、默认参数），在下表这个月买入，然后一直拿到 2026-11-25</b>，两套策略各自会变成多少钱。同一行里直接比大小即可。",
  "hyb.when.th.entry": "进场时间（一直持有到今天）",
  "hyb.when.th.base": "动态策略（不开保护）",
  "hyb.when.th.hyb": "混合保护策略",
  "hyb.when.th.res": "谁赢 / 差多少",
  "hyb.when.rows": "<tr><td>2010-03（数据最早）</td><td>$2.10 亿</td><td>$8,458 万</td><td>动态赢：是混合的 2.5 倍</td></tr><tr><td>2015-01</td><td>$6,250 万</td><td>$2,701 万</td><td>动态赢：2.3 倍</td></tr><tr><td>2018-01</td><td>$1,474 万</td><td>$1,035 万</td><td>动态赢：1.4 倍</td></tr><tr><td>2020-01</td><td>$759 万</td><td>$631 万</td><td>动态赢：1.2 倍</td></tr><tr><td><b>2020-07（分界点）</b></td><td>$385 万</td><td><b>$503 万</b></td><td>✅ 混合多赚 30%</td></tr><tr><td>2021-01</td><td>$175 万</td><td><b>$237 万</b></td><td>✅ 混合多赚 35%</td></tr><tr><td>2022-04（熊市底部区）</td><td>$161 万</td><td><b>$317 万</b></td><td>✅ 混合多赚 97%（差距最大）</td></tr><tr><td>2023-01</td><td>$427 万</td><td>$359 万</td><td>动态多赚 19%（例外月）</td></tr><tr><td>2024-01</td><td>$56.6 万</td><td><b>$71.3 万</b></td><td>✅ 混合多赚 26%</td></tr><tr><td>2025-01</td><td>$41.8 万</td><td><b>$45.2 万</b></td><td>✅ 混合多赚 8%</td></tr><tr><td>2025-09</td><td>$12.9 万</td><td><b>$17.1 万</b></td><td>✅ 混合多赚 32%</td></tr><tr><td>2026-01</td><td>$7.5 万</td><td><b>$10.4 万</b></td><td>✅ 混合多赚 39%</td></tr>",
  "hyb.when.sum": "<b>🔑 一句话结论</b>：<b>2020 年 7 月</b>是分界线。2020-07 之前进场、一直拿到今天的 124 个月里，混合保护<b>一个月都没赢过</b>（终值只有动态的 0.3～0.8 倍）；2020-07 之后进场的 77 个月里，混合<b>赢了 62 个月（81%）</b>，通常多赚 25%～45%。<br/><b>为什么是这条线</b>：2020 年之前半导体是一轮罕见长牛，深跌后最猛的那几天反弹趋势过滤全部错过，复利差距被越拉越大；2020 下半年之后变成高波动大震荡市，「躲开一次腰斩」的价值超过了踏空的代价。<br/><b>如果不是拿到今天，而是固定持有几年</b>：持有 1 年——2021-05～2022-06、2023-02～2023-12、2024-04～2025-03 进场混合更好（最好的一次 2022-04 进场满 1 年：动态 $6.7 万、混合 $14.6 万）；持有 2～3 年——集中在 2020-07～2022-06 和 2023 年上半年进场（2022-04 进场满 3 年：$17.1 万 对 $36.2 万）。<br/><b>2020-07 之后仍然输的 15 个月</b>：2022-07、2022-10～2023-02、2024-08～2024-11、2025-04～2025-08——共同特点是进场后直接是一段没有大回调的顺风上涨。<br/><b>别忘了另一半</b>：混合的最大回撤在所有情形都低约 10–15 个百分点（例：-55% 对 -67%）。它买的是「少挨一次腰斩」，不保证更高终值——持有期越长、越确信自己扛得住回撤，就越该关掉它。",
  "hyb.rule": "规律（SMH/SOXL 实测）：持有时间越长，保护越吃亏——全历史约 0.40 倍于动态策略末值；而从高点进场、持有 5 年左右时保护反而更赚（2021 年初起算约 1.35 倍），且最大回撤在任何起点都更低（约 -63% vs -80%）。所以它更适合「怕深度回撤、或刚好在高位进场」的情形。",
  "hyb.state.param": "运行参数：长均线 {L} 日 / 短均线 {S} 日 / 包络带 {buf}% / 确认 {cfm} 日 / 破短均线减仓 {cut}% / 深跌交还 {deep}%。",
  "hyb.state.deep": "本区间进入深跌模式 {n} 次，合计 {d} 个交易日。",
  "hyb.cmp.dyn": "动态策略（当前参数）",
  "hyb.cmp.hyb": "混合保护策略",
  "hyb.trades.h": "混合策略逐笔成交（按上方日期区间）",
  "hyb.none": "本区间内混合策略没有触发任何调仓。",
  "hyb.fail": "混合策略计算失败，请检查参数或日期区间。",
});
Object.assign(window.I18N.en, {
  "hyb.h2": "Hybrid protected strategy — details (pro mode)",
  "hyb.sub": "Window {s} – {e}",
  "hyb.intro": "The \"hybrid protected\" strategy = your current add-on / trim parameters + the trend filter + the deep-dip handover. It does not change the drawdown or rebound tiers you set above; it only adds a moving-average check on *when leverage is allowed*, and hands control back to the add-on ladder once the fall is deep enough. The table and the trade log below are computed strictly over the start/end dates you selected.",
  "hyb.how.h": "🔀 How the hybrid works (state machine)",
  "hyb.step1": "① <b>Trend healthy</b>: the base leg trades above its long MA → runs exactly like the \"dynamic strategy\", following your drawdown add-on / rebound trim tiers.",
  "hyb.step2": "② <b>Short MA broken</b>: price drops below the short MA → trim one slice of the leveraged leg (30% by default) and remember the leveraged weight before the trim; buy it back to that weight once price reclaims the short MA.",
  "hyb.step3": "③ <b>Long MA broken (risk-off)</b>: price closes below the long MA minus the envelope buffer for N confirmed days → rotate the whole leveraged leg back into the base leg; drawdown add-on tiers are ignored meanwhile, avoiding the churn of buying today and being forced out tomorrow.",
  "hyb.step4": "④ <b>Deep-dip handover</b>: if the base leg is down by at least the handover threshold (35% by default) and still below the long MA → the trend filter is suspended, fired tiers are cleared, and the add-on ladder takes over again to rebuild leverage tier by tier (this is where the excess return comes from).",
  "hyb.step5": "⑤ <b>Hand back to the trend filter</b>: once price reclaims the long MA, deep-dip mode ends, the MA state and the remembered weight are reset, and we return to ①. Set the threshold to 0 to disable the hybrid and fall back to a pure trend filter.",
  "hyb.when.h": "🧭 Which entry dates make the hybrid protection richer (dollar-for-dollar)",
  "hyb.when.intro": "Setup: SMH/SOXL, $100,000 invested on the first trading day of the entry month (18,000 base / 82,000 leveraged), default parameters, held all the way to 2026-11-25. Both money columns are the final account value in US dollars — same money in, different money out.",
  "hyb.when.th.entry": "Entry month",
  "hyb.when.th.base": "Dynamic strategy (protection off)",
  "hyb.when.th.hyb": "Hybrid protection",
  "hyb.when.th.res": "Who wins · by how much",
  "hyb.when.rows": "<tr><td>2010-03 (earliest data)</td><td>$210.1M</td><td>$84.6M</td><td>Dynamic wins: 2.5× the hybrid</td></tr><tr><td>2015-01</td><td>$62.5M</td><td>$27.0M</td><td>Dynamic wins: 2.3×</td></tr><tr><td>2018-01</td><td>$14.7M</td><td>$10.3M</td><td>Dynamic wins: 1.4×</td></tr><tr><td>2020-01</td><td>$7.59M</td><td>$6.31M</td><td>Dynamic wins: 1.2×</td></tr><tr><td><b>2020-07 (turning point)</b></td><td>$3.85M</td><td><b>$5.03M</b></td><td>✅ Hybrid +30%</td></tr><tr><td>2021-01</td><td>$1.75M</td><td><b>$2.37M</b></td><td>✅ Hybrid +35%</td></tr><tr><td>2022-04 (bear-market bottom zone)</td><td>$1.61M</td><td><b>$3.17M</b></td><td>✅ Hybrid +97% (largest gap)</td></tr><tr><td>2023-01</td><td>$4.27M</td><td>$3.59M</td><td>Dynamic +19% (exception month)</td></tr><tr><td>2024-01</td><td>$566K</td><td><b>$713K</b></td><td>✅ Hybrid +26%</td></tr><tr><td>2025-01</td><td>$418K</td><td><b>$452K</b></td><td>✅ Hybrid +8%</td></tr><tr><td>2025-09</td><td>$129K</td><td><b>$171K</b></td><td>✅ Hybrid +32%</td></tr><tr><td>2026-01</td><td>$74.9K</td><td><b>$104K</b></td><td>✅ Hybrid +39%</td></tr>",
  "hyb.when.sum": "<b>🔑 Bottom line</b>: <b>July 2020</b> is the dividing line. Of the 124 entry months before 2020-07 (held to today), the hybrid <b>never won once</b> — final value was only 0.3–0.8× the dynamic strategy. Of the 77 entry months from 2020-07 onward, the hybrid <b>won 62 (81%)</b>, usually by 25–45%.<br/><b>Why that line</b>: before 2020 semiconductors ran one of the longest bull markets on record, and the trend filter sat out the sharpest post-crash rebounds, so the compounding gap kept widening. From the second half of 2020 the regime turned high-volatility and choppy, and avoiding one halving became worth more than the missed upside.<br/><b>If you hold for a fixed number of years instead of to today</b>: 1-year holds favour the hybrid for entries in 2021-05～2022-06, 2023-02～2023-12 and 2024-04～2025-03 (best case 2022-04 held one year: $67K vs $146K); 2- and 3-year holds cluster on 2020-07～2022-06 and early 2023 entries (2022-04 held three years: $171K vs $362K).<br/><b>The 15 losing months after 2020-07</b>: 2022-07, 2022-10～2023-02, 2024-08～2024-11, 2025-04～2025-08 — all of them entries followed straight by a tailwind rally with no deep correction.<br/><b>The other half of the story</b>: the hybrid's worst drawdown is about 10–15 points lower in every case (e.g. -55% vs -67%). You are buying one fewer halving, not a higher final value — the longer your horizon and the more drawdown you can stomach, the more you should leave it off.",
  "hyb.rule": "What the data shows (SMH/SOXL): the longer you hold, the more the protection costs — over the full history it ends around 0.40x the dynamic strategy. But entering near a peak and holding about five years, the protection actually wins (roughly 1.35x from early 2021), and the worst drawdown is lower from every start date (about -63% vs -80%). So it suits you if deep drawdowns scare you, or if you happen to start at a high.",
  "hyb.state.param": "Parameters: long MA {L}d / short MA {S}d / envelope {buf}% / confirm {cfm}d / trim below short MA {cut}% / deep-dip handover {deep}%.",
  "hyb.state.deep": "Deep-dip mode was entered {n} time(s) over this window, {d} trading days in total.",
  "hyb.cmp.dyn": "Dynamic strategy (current params)",
  "hyb.cmp.hyb": "Hybrid protected strategy",
  "hyb.trades.h": "Hybrid strategy trade log (over the date range above)",
  "hyb.none": "The hybrid strategy triggered no rebalancing in this window.",
  "hyb.fail": "Failed to compute the hybrid strategy — please check the parameters or the date range.",
});

// ---------- 高级模式 / 推荐区间 ----------
Object.assign(window.I18N.zh, {
  "pro.btn": "🔒 高级模式",
  "pro.btn.on": "🔓 高级模式",
  "pro.btn.title": "高级模式：需要密码，解锁后可使用实验性数据源组合",
  "pro.quit": "✕ 退出高级",
  "pro.quit.title": "一键退出高级模式（不用再开浮层）",
  "pro.title": "高级模式",
  "pro.sub": "高级模式会解锁实验性的数据源组合（研究用途，稳健性弱于默认组合）。",
  "pro.pw": "访问密码",
  "pro.unlock": "解锁",
  "pro.close": "关闭",
  "pro.on": "✅ 高级模式已开启。",
 "pro.chg": "修改密码",
  "pro.old": "当前密码",
  "pro.new": "新密码（至少 6 位）",
  "pro.new2": "确认新密码",
  "pro.save": "保存新密码",
  "pro.reset": "重置为默认",
  "pro.exit": "退出高级模式",
  "pro.err.empty": "请输入密码。",
  "pro.err.wrong": "密码不正确。",
  "pro.err.short": "新密码至少 6 位。",
  "pro.err.mismatch": "两次输入的新密码不一致。",
  "pro.ok.unlock": "已解锁，页面已加载高级数据源。",
  "pro.ok.saved": "新密码已保存（仅存于本浏览器）。",
  "pro.ok.reset": "已重置为默认密码。",
  "pro.exited": "已退出高级模式。",
  "band.dd": "推荐 <b>{lo}~{hi}%</b>（中心 {c}%）",
  "band.rb": "推荐 <b>{lo}~{hi}%</b>（中心 {c}%）",
  "band.out": "当前值超出推荐区间 {lo}~{hi}%",
  "band.note": "区间 = 护栏约束（最大回撤上限 + 深档留弹药）下，收益仍保持在最优值 85% 以上、且多起点最差情形不低于最优组最差值 70% 的全部取值；中心值为该区间内多起点中位数最高者。",
});
Object.assign(window.I18N.en, {
  "pro.btn": "🔒 Advanced",
  "pro.btn.on": "🔓 Advanced",
  "pro.btn.title": "Advanced mode: password required; unlocks experimental data-source pairs",
  "pro.quit": "✕ Exit advanced",
  "pro.quit.title": "Turn off advanced mode in one click (no dialog needed)",
  "pro.title": "Advanced mode",
  "pro.sub": "Advanced mode unlocks experimental data-source pairs (research only; less robust than the default pairs).",
  "pro.pw": "Access password",
  "pro.unlock": "Unlock",
  "pro.close": "Close",
  "pro.on": "✅ Advanced mode is on.",
  "pro.chg": "Change password",
  "pro.old": "Current password",
  "pro.new": "New password (6+ characters)",
  "pro.new2": "Confirm new password",
  "pro.save": "Save new password",
  "pro.reset": "Reset to default",
  "pro.exit": "Turn off advanced mode",
  "pro.err.empty": "Please enter the password.",
  "pro.err.wrong": "Incorrect password.",
  "pro.err.short": "The new password must be at least 6 characters.",
  "pro.err.mismatch": "The two new-password entries do not match.",
  "pro.ok.unlock": "Unlocked — advanced data sources are now available.",
  "pro.ok.saved": "New password saved (stored in this browser only).",
  "pro.ok.reset": "Reset to the default password.",
  "pro.exited": "Advanced mode turned off.",
  "band.dd": "Suggested <b>{lo}–{hi}%</b> (centre {c}%)",
  "band.rb": "Suggested <b>{lo}–{hi}%</b> (centre {c}%)",
  "band.out": "Current value is outside the suggested {lo}–{hi}% range",
  "band.note": "The range covers every value that, under the guard rails (max-drawdown cap + reserve kept for the deepest levels), still keeps the final equity above 85% of the best result and the worst multi-start outcome above 70% of the best set's worst case. The centre is the value with the highest multi-start median inside that range.",
});

// ---------- 指标 / 曲线 / 组合对比 / 交易明细 ----------
Object.assign(window.I18N.zh, {
  "metrics.h2": "关键指标（动态策略）",
  "chart.h2": "净值曲线",
  "curve.strategy": "动态策略",
  "curve.hold5050": "50-50 不动",
  "curve.holdA": "纯持基准",
  "curve.holdB": "纯持杠杆",
  "curve.log": "对数坐标",
  "curve.cost": "累计投入成本",
  "curve.csi300": "同期沪深300",
  "curve.trendRotate": "200日均线轮动",
  "curve.hybrid": "混合保护策略",
  "curve.hybrid.title": "在当前全部参数不变的前提下，额外叠加「趋势过滤 + 深跌交还阈值」保护的同一策略：价格在长均线下方时降杠杆避险，但基准端自高点回撤超过阈值（默认 35%）后交还补仓阶梯继续加杠杆。用来观察保护策略在长时间线上的收益/回撤变化规律",
  "curve.pnl": "相对成本",
  "curve.span": "累计 {y} 年",
  "cmp.h2": "组合横向对比（跟随上方设定的日期区间）",
  "cmp.note": "勾选想对比的组合。对比区间跟随上方「起始/截止日期」的设定：各组均在你设定的范围内计算，便于同期对比。若某组的标的数据晚于你设定的起点（如 SMH 仅有近 10 年数据），则该组从其数据首日起算。未设起点时，才会兜底为勾选组合涉及标的中最晚的上市日。",
  "cmp.th.group": "组合",
  "cmp.th.range": "区间",
  "cmp.th.final": "最终资金",
  "cmp.th.cagr": "CAGR",
  "cmp.th.maxdd": "最大回撤",
  "cmp.th.sharpe": "夏普",
  "cmp.th.holdA": "纯持基准",
  "cmp.th.holdB": "纯持杠杆",
  "cmp.th.trades": "交易数",
  "trade.h2": "逐笔交易明细",
  "trade.th.date": "成交日",
  "trade.th.type": "类型",
  "trade.th.desc": "说明",
  "trade.th.priceA": "基准端成交价",
  "trade.th.priceB": "杠杆端成交价",
  "trade.th.equity": "成交后总资金",
  "risk.note": "⚠ 本策略放大下跌、不保护下跌：越跌越加杠杆，意味着可能在最低点满仓杠杆。夏普未扣无风险利率，仅供本工具内部横向比较。SOXL 为美股上市 3 倍半导体 ETF（Direxion Daily Semiconductor Bull 3X），跟踪 ICE 半导体指数，与 SMH 持仓口径不完全一致。",
});
Object.assign(window.I18N.en, {
  "metrics.h2": "Key metrics (dynamic strategy)",
  "chart.h2": "Equity curves",
  "curve.strategy": "Dynamic strategy",
  "curve.hold5050": "50-50 buy & hold",
  "curve.holdA": "Base leg only",
  "curve.holdB": "Leveraged leg only",
  "curve.log": "Log scale",
  "curve.cost": "Cumulative invested",
  "curve.csi300": "CSI 300 (same period)",
  "curve.trendRotate": "200-day MA rotation",
  "curve.hybrid": "Hybrid protected",
  "curve.hybrid.title": "The same strategy with all current parameters, plus the \"trend filter + deep-dip handover\" protection layered on top: leverage is cut while price sits below the long MA, but once the base leg is more than the threshold (35% by default) off its high, control goes back to the add-on ladder and leverage keeps being added. Use it to watch how the protection behaves as the horizon lengthens.",
  "curve.pnl": "vs invested",
  "curve.span": "{y} yrs",
  "cmp.h2": "Pair comparison (uses the date range set above)",
  "cmp.note": "Tick the pairs you want to compare. The comparison window follows the start/end dates set above, so every pair is measured over the same period. If a pair's data starts later than your start date (e.g. SMH only has about 10 years of history), that pair starts from its own first data day. Only when no start date is set does it fall back to the latest inception date among the selected tickers.",
  "cmp.th.group": "Pair",
  "cmp.th.range": "Window",
  "cmp.th.final": "Final equity",
  "cmp.th.cagr": "CAGR",
  "cmp.th.maxdd": "Max drawdown",
  "cmp.th.sharpe": "Sharpe",
  "cmp.th.holdA": "Base leg only",
  "cmp.th.holdB": "Leveraged leg only",
  "cmp.th.trades": "Trades",
  "trade.h2": "Trade log",
  "trade.th.date": "Date",
  "trade.th.type": "Type",
  "trade.th.desc": "Detail",
  "trade.th.priceA": "Base leg fill",
  "trade.th.priceB": "Leveraged leg fill",
  "trade.th.equity": "Equity after trade",
  "risk.note": "⚠ This strategy amplifies declines and offers no downside protection: it adds leverage as prices fall, which means you can be fully leveraged at the lows. Sharpe is shown without subtracting a risk-free rate and is only meant for internal comparison within this tool. SOXL is a US-listed 3x semiconductor ETF (Direxion Daily Semiconductor Bull 3X) tracking the ICE Semiconductor Index, whose holdings do not exactly match SMH.",
});

// ---------- 进场建议 / 免责声明 ----------
Object.assign(window.I18N.zh, {
  "advice.h2": "进场建议：此刻入场怎么买、什么价位买",
  "advice.note": '以当前数据源的<b>最新交易日收盘价</b>为进场价，在上方「补仓/减仓参数」保持不变的前提下，'
    + '从历史上<b>与当下同阶段</b>（同为创新高 / 高位回调 / 深度回撤探底 / 底部反弹，且回撤或反弹幅度接近）'
    + '的若干个日期分别起算，逐一回测不同的「初始杠杆端占比」，挑出未来表现最优的配比。'
    + '价位清单沿用<b>策略真实状态</b>（历史峰值 / 本轮有效底部 + 本轮已触发档），'
    + '与上方「补仓/减仓触发价」完全一致，可直接对照执行。'
    + '<br/>这里给出的配比与价位只是<b>历史数据的计算结果</b>，不是预测、更不构成投资建议，请先读页面底部的免责声明。',
  "disc.h2": "⚠️ 免责声明",
  "disc.li1": '本工具是<b>历史数据模拟回测</b>，所有结论都来自过去的收盘价推演，<b>不是对未来市场的预测</b>。真实市场会出现历史上从未有过的走势。',
  "disc.li2": '模型做了简化：按<b>当日收盘价成交</b>、不计佣金/点差/滑点/税费，不计杠杆 ETF 的<b>日内再平衡损耗、管理费与长期衰减</b>，也不考虑停牌、流动性不足与退市风险。实际成交结果会与此处数字有差异。',
  "disc.li3": '「推荐参数」「进场建议」均由历史数据择优得到，<b>存在过拟合</b>，只是基于既有数据的一种计算结果，<b>仅供研究与参考</b>。',
  "disc.li4": '杠杆 ETF 属高风险品种，本策略越跌越加杠杆，<span class="warn">放大下跌、不保护下跌</span>，极端行情下可能出现远大于标的本身的巨额亏损。',
  "disc.li5": '本页面及作者<b>不构成任何投资建议、要约或收益承诺</b>，不对行情数据的准确性、及时性与完整性负责，也不对任何人依据本工具做出的投资决策及其盈亏承担责任。投资有风险，决策与后果由使用者自行承担。',
});
Object.assign(window.I18N.en, {
  "advice.h2": "Entry plan: how much to buy now and at what prices",
  "advice.note": 'The entry price is the <b>latest closing price</b> of the selected data source. Keeping the add-on / trim parameters above unchanged, '
    + 'the tool starts from a set of historical dates that were in <b>the same phase as today</b> '
    + '(all-time high / high-level pullback / deep-drawdown bottoming / rebound off the bottom, with a similar drawdown or rebound magnitude), '
    + 'backtests a range of “initial leveraged-leg weights” from each of them, and picks the weight with the best forward outcome. '
    + 'The price list reuses the <b>real strategy state</b> (historical peak / current valid bottom + levels already fired), '
    + 'so it matches the trigger prices shown above exactly and can be followed as-is.'
    + '<br/>These weights and prices are purely <b>the output of historical data</b> — not a forecast and definitely not investment advice. Please read the disclaimer at the bottom of the page first.',
  "disc.h2": "⚠️ Disclaimer",
  "disc.li1": 'This tool is a <b>historical simulation</b>; every conclusion comes from replaying past closing prices and is <b>not a forecast of future markets</b>. Real markets will produce paths that have never occurred before.',
  "disc.li2": 'The model is simplified: it <b>fills at the daily close</b> and ignores commissions, spreads, slippage and taxes, as well as the <b>intraday rebalancing cost, management fees and long-term decay</b> of leveraged ETFs, plus halts, thin liquidity and delisting risk. Real fills will differ from the numbers here.',
  "disc.li3": 'Both “recommended parameters” and the “entry plan” are selected as the best fit on historical data, are therefore <b>overfitted</b>, and are only one computation on existing data — <b>for research and reference only</b>.',
  "disc.li4": 'Leveraged ETFs are high-risk instruments, and this strategy adds leverage as prices fall: it <span class="warn">amplifies declines and offers no downside protection</span>, so extreme markets can produce losses far larger than the underlying itself.',
  "disc.li5": 'Neither this page nor its author <b>provides any investment advice, offer or promise of return</b>. No guarantee is made about the accuracy, timeliness or completeness of the market data, and no responsibility is accepted for any investment decision made with this tool or its profit and loss. Investing carries risk; decisions and consequences are entirely the user’s own.',
});

// ---------- 数据更新（云端 / 本地） ----------
Object.assign(window.I18N.zh, {
  "upd.cloud.btn": "🔄 更新最新数据（云端）",
  "upd.cloud.btnTitle": "调用 GitHub Actions 在云端抓取最新行情并更新本页数据（需 GitHub 令牌；按住 Shift 点击可重设令牌）",
  "upd.cloud.hint": "在线版数据由 GitHub Actions 维护：每个交易日收盘后自动刷新，也可点左侧按钮立即更新（需仓库令牌）。",
  "upd.token.prompt": "请输入 GitHub 个人访问令牌（Fine-grained PAT，只需对仓库 {repo} 开 Actions = Read and write）。\n令牌仅保存在你自己的浏览器里，不会写入仓库或上传第三方。",
  "upd.cancelled": "已取消（未提供令牌）。",
  "upd.cloud.confirm": "将在 GitHub 云端抓取 SMH/SOXL/QQQ/TQQQ/USD 最新行情并更新页面数据，约需 3~6 分钟。是否继续？",
  "upd.cloud.progress": "⏳ 云端更新中…已用时 {s} 秒",
  "upd.cloud.progressHint": "（可在 Actions 页查看进度）",
  "upd.viewLog": "查看日志",
  "upd.err.token": "令牌无效或权限不足（需 Actions=Read and write），已清除，请重新点击按钮输入。",
  "upd.err.workflow": "未找到工作流 {wf}，或令牌无该仓库权限。",
  "upd.err.dispatch": "触发失败 HTTP {status} {body}",
  "upd.cloud.timeout": "⌛ 等待超时，请到 Actions 页查看运行结果。",
  "upd.cloud.ok": "✅ 云端数据已更新，等待 Pages 发布完成（约 1 分钟）后自动刷新…",
  "upd.cloud.failed": "❌ 云端运行结束但未成功（{c}）。",
  "upd.cloud.queryFail": "❌ 查询运行状态失败：{e}",
  "upd.local.confirm": "将联网抓取 SMH/SOXL/QQQ/TQQQ/USD 的最新行情并重建数据，约需 1 分钟，期间请勿关闭页面。是否继续？",
  "upd.local.progress": "⏳ 更新中，请稍候（约 1 分钟）…",
  "upd.local.progressElapsed": "⏳ 更新中，请稍候…已用时 {s} 秒",
  "upd.local.item": "{k}：{state}（至 {last}）",
  "upd.local.sep": "；",
  "upd.local.ok": "✅ 更新完成 —— {parts}。正在刷新页面…",
  "upd.local.failed": "❌ 更新失败：{e}",
  "upd.local.reqFail": "❌ 请求失败：{e}（请通过“本地预览(serve.py)”启动，勿直接双击 index.html）",
  "upd.err.unknown": "未知错误",
});
Object.assign(window.I18N.en, {
  "upd.cloud.btn": "🔄 Update market data (cloud)",
  "upd.cloud.btnTitle": "Triggers GitHub Actions to fetch the latest prices in the cloud and refresh this page's data (a GitHub token is required; Shift-click to reset the token)",
  "upd.cloud.hint": "Data for the online build is maintained by GitHub Actions: it refreshes automatically after each trading day's close, or click the button on the left to update now (requires a repo token).",
  "upd.token.prompt": "Enter a GitHub personal access token (fine-grained PAT; it only needs Actions = Read and write on repository {repo}).\nThe token is stored only in your own browser — it is never committed to the repo or sent to a third party.",
  "upd.cancelled": "Cancelled (no token provided).",
  "upd.cloud.confirm": "This will fetch the latest SMH/SOXL/QQQ/TQQQ/USD prices in the GitHub cloud and refresh this page's data. It takes about 3-6 minutes. Continue?",
  "upd.cloud.progress": "⏳ Updating in the cloud… {s}s elapsed",
  "upd.cloud.progressHint": " (progress is visible on the Actions page)",
  "upd.viewLog": "View log",
  "upd.err.token": "The token is invalid or lacks permission (Actions = Read and write is required). It has been cleared — please click the button again to enter a new one.",
  "upd.err.workflow": "Workflow {wf} was not found, or the token has no access to that repository.",
  "upd.err.dispatch": "Dispatch failed, HTTP {status} {body}",
  "upd.cloud.timeout": "⌛ Timed out while waiting — please check the result on the Actions page.",
  "upd.cloud.ok": "✅ Cloud data updated. Waiting for the Pages deployment (about 1 minute), then reloading automatically…",
  "upd.cloud.failed": "❌ The cloud run finished but did not succeed ({c}).",
  "upd.cloud.queryFail": "❌ Failed to query the run status: {e}",
  "upd.local.confirm": "This will fetch the latest SMH/SOXL/QQQ/TQQQ/USD prices online and rebuild the dataset. It takes about 1 minute — please keep this page open. Continue?",
  "upd.local.progress": "⏳ Updating, please wait (about 1 minute)…",
  "upd.local.progressElapsed": "⏳ Updating, please wait… {s}s elapsed",
  "upd.local.item": "{k}: {state} (through {last})",
  "upd.local.sep": "; ",
  "upd.local.ok": "✅ Update complete — {parts}. Reloading the page…",
  "upd.local.failed": "❌ Update failed: {e}",
  "upd.local.reqFail": "❌ Request failed: {e} (start the page via “Local preview (serve.py)” instead of opening index.html directly)",
  "upd.err.unknown": "Unknown error",
});

/* ---------- 回测引擎 / 阶段 / 交易 ---------- */
Object.assign(window.I18N.zh, {
  "bt.err.noCommon": "两标的没有共同交易日",
  "bt.err.startLate": "起点 {d} 晚于全部数据",
  "bt.err.endEarly": "截止 {d} 早于起始交易日",
  "bt.err.badPrice": "起始日价格异常",
  "phase.peak": "创新高",
  "phase.pullback": "高位回调",
  "phase.bottoming": "深度回撤探底",
  "phase.rebound": "底部反弹",
  "trough.note": "回撤≥25%区间最低点（反弹点）",
  "trough.init": "初始底部（建仓前60个交易日区间最低价）",
  "trade.kind.add": "补仓",
  "trade.kind.cut": "减仓",
  "trade.desc.add": "{a}回撤-{lv}%，卖出{a}市值{move}买入{b}",
  "trade.desc.cut": "{a}反弹+{lv}%，卖出{b}市值{move}买入{a}",
  "trade.desc.timeExit": "时间兜底：持有{b}满{days}个交易日未触发反弹档，卖出{b}市值{move}买入{a}",
  "trade.desc.trendCut": "趋势预警：{a}跌破{ma}日均线，减仓{pct}%杠杆，卖出{b}市值{move}买入{a}",
  "trade.desc.trendExit": "趋势离场：{a}连续{days}日收于{ma}日均线下方{buf}%以外，清空{b}，卖出市值{move}买入{a}",
  "trade.desc.trendBack": "趋势转多：{a}站回{ma}日均线，买回杠杆，卖出{a}市值{move}买入{b}",
  "date.year": "{y}年",
  "date.month": "{m}月",
  "date.day": "{d}日",
  "inp.ddLabel": "回撤 -{lv}%",
  "inp.rbLabel": "反弹 +{lv}%",
  "alloc.needCapital": "请先填写投入金额",
  "alloc.suggest": "建议 {m}（{p}%）",
  "range.note": "可选区间 {lo} ~ {hi}（共 {n} 个交易日）",
});
Object.assign(window.I18N.en, {
  "bt.err.noCommon": "The two tickers have no overlapping trading days",
  "bt.err.endEarly": "End date {d} is earlier than the first trading day",
  "bt.err.startLate": "Start date {d} is later than all available data",
  "bt.err.badPrice": "Invalid price on the start date",
  "phase.peak": "New high",
  "phase.pullback": "Pullback from high",
  "phase.bottoming": "Deep drawdown / bottoming",
  "phase.rebound": "Rebound off the bottom",
  "trough.note": "Lowest point of the ≥25% drawdown window (rebound anchor)",
  "trough.init": "Initial bottom (lowest close in the 60 trading days up to entry)",
  "trade.kind.add": "Add",
  "trade.kind.cut": "Trim",
  "trade.desc.add": "{a} drawdown -{lv}%: sell ${move} of {a} and buy {b}",
  "trade.desc.cut": "{a} rebound +{lv}%: sell ${move} of {b} and buy {a}",
  "trade.desc.timeExit": "Time stop: held {b} for {days} trading days with no rebound trigger, sell ${move} of {b} and buy {a}",
  "trade.desc.trendCut": "Trend warning: {a} fell below its {ma}-day MA, trim {pct}% of leverage: sell ${move} of {b} and buy {a}",
  "trade.desc.trendExit": "Trend exit: {a} closed more than {buf}% below its {ma}-day MA for {days} days, clear {b}: sell ${move} and buy {a}",
  "trade.desc.trendBack": "Trend turns up: {a} reclaimed its {ma}-day MA, rebuy leverage: sell ${move} of {a} and buy {b}",
  "date.year": "{y}",
  "date.month": "{m}",
  "date.day": "{d}",
  "inp.ddLabel": "Drawdown -{lv}%",
  "inp.rbLabel": "Rebound +{lv}%",
  "alloc.needCapital": "Enter the investment amount first",
  "alloc.suggest": "Suggested {m} ({p}%)",
  "range.note": "Available range {lo} ~ {hi} ({n} trading days)",
});

/* ---------- 定投推荐 / 定投累计 ---------- */
Object.assign(window.I18N.zh, {
  "dca.rec.rowDd": "▼ 回撤 -{lv}%",
  "dca.rec.rowRb": "▲ 反弹 +{lv}%",
  "dca.rec.note1": "已开启每月定投：每月第一个交易日注入起始资金的 <b>{pct}%</b>",
  "dca.rec.note2": " = <b>{amt}</b>/月",
  "dca.rec.note3": "，全额买入 {na}；是否换成 {nb} 仍由下列回撤档位决定。",
  "dca.rec.note4": "下表右列是按定投现金流重新做网格搜索（最近 10 年窗口、末日总资金最大化）得到的推荐值，<b>橙色</b>为与一次性投入不同的档位。点「填入推荐参数」即按右列填入。",
  "dca.rec.th.level": "档位",
  "dca.rec.th.one": "一次性投入推荐",
  "dca.rec.th.dca": "定投({pct}%/月)推荐",
  "dca.sum": "截止 {date} 累计定投 <b>{sum}</b>（{n} 期 × {per}/月）；起始本金 {principal} + 定投 = 累计投入 <b>{total}</b>",
});
Object.assign(window.I18N.en, {
  "dca.rec.rowDd": "▼ Drawdown -{lv}%",
  "dca.rec.rowRb": "▲ Rebound +{lv}%",
  "dca.rec.note1": "Monthly contributions are on: <b>{pct}%</b> of the starting capital is added on the first trading day of each month",
  "dca.rec.note2": " = <b>{amt}</b>/month",
  "dca.rec.note3": ", fully invested in {na}; whether it is switched into {nb} is still decided by the drawdown levels below.",
  "dca.rec.note4": "The right column below comes from re-running the grid search on the contribution cash flow (10-year window, maximizing final equity). <b>Orange</b> marks levels that differ from the lump-sum setting. Clicking “Fill recommended values” applies the right column.",
  "dca.rec.th.level": "Level",
  "dca.rec.th.one": "Lump-sum recommendation",
  "dca.rec.th.dca": "Contributions ({pct}%/mo) recommendation",
  "dca.sum": "Through {date}, contributions total <b>{sum}</b> ({n} payments × {per}/mo); starting capital {principal} + contributions = total invested <b>{total}</b>",
});

/* ---------- 实时状态 / 触发价 ---------- */
Object.assign(window.I18N.zh, {
  "live.head": "截至 {date}｜当前阶段：<b>{phase}</b>",
  "live.dd.atPeak": "{na} 现价 <b>{price}</b>，正处历史最高点（{peakDate}），较峰值跌幅 <b>0.00%</b>",
  "live.dd.below": "{na} 现价 <b>{price}</b>，较历史最高 {peak}（{peakDate}）跌幅 <b>{dd}%</b>",
  "live.dd.fired": "└ {lvs} 档自上次创新高以来已触发过，本轮不会再次补仓；其余档位触发价仍然有效",
  "live.dd.none": "└ 五档均未触发，下方触发价全部有效",
  "live.rb.stale": "有效底部 {trough}（{troughDate}）<b>来自上一轮下跌</b>，现价已高出 <b>{rb}%</b>——下方减仓触发价当前不适用<br/>└ 需先自峰值回撤超过 {trig}% 跌出新底部（即跌破 {need}），减仓档位才会重新计时",
  "live.rb.atTrough": "{na} 现价 <b>{price}</b>，正处本轮有效底部（{troughDate}），较底部涨幅 <b>0.00%</b>",
  "live.rb.above": "{na} 现价 <b>{price}</b>，较本轮有效底部 {trough}（{troughDate}）涨幅 <b>{rb}%</b>",
  "live.rb.fired": "└ {lvs} 档对该底部已触发过，本轮不会再次减仓；其余档位触发价仍然有效",
  "live.rb.none": "└ 各档均未触发，下方触发价全部有效",
  "trig.dd.fired": "本轮已触发（{price}）<br/>须创新高后才重置",
  "trig.dd.hit": "跌到 {price} 补仓<br/>✓ 已达（现价已低于触发价）",
  "trig.dd.wait": "跌到 {price} 补仓<br/>还需跌 {gap}%",
  "trig.rb.stale": "暂不适用（{price}）<br/>底部属上一轮，待跌出新底部",
  "trig.rb.fired": "本轮已触发（{price}）<br/>须跌出新底部后才重置",
  "trig.rb.hit": "涨到 {price} 减仓<br/>✓ 已达（现价已高于触发价）",
  "trig.rb.wait": "涨到 {price} 减仓<br/>还需涨 {gap}%",
  "hist.rb": "历史同档 {n} 次<br/>{nb} 平均涨 <b>{avg}</b>，即 {m} 倍本金<br/>区间 {min}~{max}，为 {na} 同期涨幅的 {x} 倍",
  "hist.rb.none": "历史上该档从未触发过<br/>暂无 {nb} 涨幅参照",
  "hist.rb.title": "历史上 {na} 自有效底部反弹 +{lv}% 的那一天，{nb} 自同一底部日算起的涨幅：",
  "hist.dd": "历史同档 {n} 次<br/>{nb} 平均跌 <b>{avg}</b>，本金仅剩 {m}<br/>区间 {min}~{max}，为 {na} 同期跌幅的 {x} 倍",
  "hist.dd.none": "历史上该档从未触发过<br/>暂无 {nb} 跌幅参照",
  "hist.dd.title": "历史上 {na} 自历史高点回撤 -{lv}% 的那一天，{nb} 自同一峰值日算起的跌幅：",
});
Object.assign(window.I18N.en, {
  "live.head": "As of {date} | current phase: <b>{phase}</b>",
  "live.dd.atPeak": "{na} at <b>{price}</b> — an all-time high ({peakDate}), <b>0.00%</b> below the peak",
  "live.dd.below": "{na} at <b>{price}</b>, <b>{dd}%</b> below the all-time high of {peak} ({peakDate})",
  "live.dd.fired": "└ The {lvs} level(s) have already fired since the last all-time high, so no further adds this cycle; the remaining trigger prices are still valid",
  "live.dd.none": "└ None of the five levels has fired — every trigger price below is valid",
  "live.rb.stale": "The active bottom {trough} ({troughDate}) <b>belongs to the previous decline</b>, and the price is already <b>{rb}%</b> above it — the trim triggers below do not apply right now<br/>└ The price must first fall more than {trig}% from the peak to set a new bottom (i.e. below {need}) before the trim levels restart",
  "live.rb.atTrough": "{na} at <b>{price}</b> — the active bottom of this cycle ({troughDate}), <b>0.00%</b> above it",
  "live.rb.above": "{na} at <b>{price}</b>, <b>{rb}%</b> above this cycle's active bottom of {trough} ({troughDate})",
  "live.rb.fired": "└ The {lvs} level(s) have already fired against this bottom, so no further trims this cycle; the remaining trigger prices are still valid",
  "live.rb.none": "└ No level has fired — every trigger price below is valid",
  "trig.dd.fired": "Already fired this cycle ({price})<br/>Resets only after a new high",
  "trig.dd.hit": "Add at {price}<br/>✓ Reached (price is below the trigger)",
  "trig.dd.wait": "Add at {price}<br/>Needs another {gap}% drop",
  "trig.rb.stale": "Not applicable ({price})<br/>Bottom is from the previous cycle; wait for a new one",
  "trig.rb.fired": "Already fired this cycle ({price})<br/>Resets only after a new bottom",
  "trig.rb.hit": "Trim at {price}<br/>✓ Reached (price is above the trigger)",
  "trig.rb.wait": "Trim at {price}<br/>Needs another {gap}% rise",
  "hist.rb": "{n} past occurrence(s)<br/>{nb} gained <b>{avg}</b> on average, i.e. {m}x your money<br/>Range {min}~{max}, {x}x {na}'s gain over the same span",
  "hist.rb.none": "This level has never fired<br/>No {nb} reference yet",
  "hist.rb.title": "On the day {na} rebounded +{lv}% off its active bottom, this is how much {nb} had gained from that same bottom date:",
  "hist.dd": "{n} past occurrence(s)<br/>{nb} fell <b>{avg}</b> on average, leaving {m} of your money<br/>Range {min}~{max}, {x}x {na}'s drop over the same span",
  "hist.dd.none": "This level has never fired<br/>No {nb} reference yet",
  "hist.dd.title": "On the day {na} was -{lv}% off its all-time high, this is how much {nb} had fallen from that same peak date:",
});

/* ---------- 进场建议：清单表 ---------- */
Object.assign(window.I18N.zh, {
  "adv.add.allZero": "当前补仓参数各档均为 0%，不会再把 {na} 换成 {nb}。",
  "adv.cut.allZero": "当前减仓参数各档均为 0%，不会把 {nb} 换回 {na}。",
  "adv.add.th.level": "回撤档",
  "adv.cut.th.level": "反弹档",
  "adv.th.trigger": "触发价",
  "adv.th.gap": "距现价",
  "adv.add.th.buy": "买入 {nb}",
  "adv.add.th.left": "剩余 {na}",
  "adv.cut.th.sell": "卖 {nb} 换回 {na}",
  "adv.cut.th.left": "剩余 {nb}",
  "adv.add.firedRow": "本轮已触发过（须创新高后才重置）——进场后不用再等这一档",
  "adv.cut.firedRow": "对该底部已触发过（须跌出新底部后才重置）",
  "adv.add.needFall": "还需跌 {gap}%",
  "adv.add.canNow": "✓ 现价已低于该价，可立即执行",
  "adv.cut.needRise": "还需涨 {gap}%",
  "adv.cut.canNow": "✓ 现价已高于该价，可立即执行",
  "adv.amtNote": "（当时 {k} 的 {p}%）",
});
Object.assign(window.I18N.en, {
  "adv.add.allZero": "Every add level is set to 0%, so no more {na} will be switched into {nb}.",
  "adv.cut.allZero": "Every trim level is set to 0%, so no {nb} will be switched back into {na}.",
  "adv.add.th.level": "Drawdown level",
  "adv.cut.th.level": "Rebound level",
  "adv.th.trigger": "Trigger price",
  "adv.th.gap": "Vs. current price",
  "adv.add.th.buy": "Buy {nb}",
  "adv.add.th.left": "{na} remaining",
  "adv.cut.th.sell": "Sell {nb} back into {na}",
  "adv.cut.th.left": "{nb} remaining",
  "adv.add.firedRow": "Already fired this cycle (resets only after a new high) — no need to wait for this level after entering",
  "adv.cut.firedRow": "Already fired against this bottom (resets only after a new bottom)",
  "adv.add.needFall": "Needs another {gap}% drop",
  "adv.add.canNow": "✓ Price is already below this level — can be executed now",
  "adv.cut.needRise": "Needs another {gap}% rise",
  "adv.cut.canNow": "✓ Price is already above this level — can be executed now",
  "adv.amtNote": " ({p}% of {k} at that time)",
});

/* ---------- 进场建议：动作清单 / 方案框 / 配比表 ---------- */
Object.assign(window.I18N.zh, {
  "adv.sec.add": "继续下跌时：跌到多少买 {nb}{main}",
  "adv.sec.cut": "反弹走高时：涨到多少把 {nb} 换回 {na}{main}",
  "adv.main": "（当前阶段的主线）",
  "adv.add.baseNote": "价格基准是历史最高 {peak}（{pd}），与上方「补仓触发价」完全一致；金额按上面的推荐配比推演（未计中途涨跌）。",
  "adv.cut.staleNote": "当前有效底部 {trough}（{td}）来自上一轮下跌，现价已高出 {rb}%，减仓档位暂不适用：需先自峰值回撤超过 {trig}%（跌破 <b>{need}</b>）跌出新底部，减仓才重新计时，届时上方「减仓触发价」会按新底部给出具体价格。",
  "adv.cut.baseNote": "价格基准是本轮有效底部 {trough}（{td}），与上方「减仓触发价」完全一致；金额按上面的推荐配比推演（未计中途涨跌）。",
  "adv.box.wLabel": "杠杆端初始占比",
  "adv.box.buyA": "{na}（基准端）买入 <b>{amt}</b>",
  "adv.box.buyB": "{nb}（杠杆端）买入 <b>{amt}</b>",
  "adv.box.med": "样本中位数终值 <b>{m}×</b>（最差 {w}× / 最好 {b}×）",
  "adv.box.dd": "中位数最大回撤 <b>{dd}%</b>　|　跑赢纯持基准 <b>{wr}%</b>",
  "adv.plan.rec": "推荐配比",
  "adv.plan.recTag": "与补仓阶梯自洽，且在上限内收益最优",
  "adv.cap.none": "暂无",
  "adv.cap.note": "<b>为什么不是 100% 杠杆：</b>杠杆端占比上限 <b>{cap}%</b> 来自上方补仓阶梯本身——当前自峰值回撤 {ddp}%，已触发的补仓档为 {fired}。设想在峰值那天满仓 {na} 进场、严格按上方参数走到今天，此刻应有约 {cap}% 换成了 {nb}，剩下 {rest}% 必须留着，等跌到 -25%/-35%/-45%/-50% 各档时再分批换。进场当天就把钱全押在 {nb} 上，等于把后面所有补仓档位作废。",
  "adv.cap.full": "若去掉这个上限、只比收益，结论必然是 100% 杠杆（{m}× / 回撤 {dd}%）：样本期半导体整体上行，中位数收益随杠杆占比单调递增，这是样本口径决定的，不是对未来的判断。阶梯自洽配比的代价是中位数终值 {m2}×，换来的是回撤从 {dd}% 降到 {dd2}%，以及继续下跌时还有子弹。",
  "adv.plan.note": "终值倍数 = 持有 {n} 个交易日后的总资金 ÷ 进场本金；取各样本的中位数，比平均值更不容易被个别极端行情带偏。只给这一个配比：它在「不破坏补仓阶梯」的前提下，历史同阶段样本里向后持有的中位数结果最好（若有多个配比收益几乎相同，取其中回撤更小的）。",
  "adv.sim.sec": "历史上哪些阶段和现在最像（以最近 {win} 个交易日 ≈ 半年为观察窗口）",
  "adv.sim.note": "把最近半年 {na} 的走势归一化成「相对半年前的累计涨跌路径」，再拿历史上每一天往前推半年的同样路径逐点比对。<b>形状吻合</b>是两条路径的相关系数（看节奏像不像：先跌后涨、一路下行、高位震荡…）；<b>幅度偏离</b>是逐点偏差的均方根（看涨跌幅度差多少）；<b>相似度</b>把两者合成一个分数，仅用于排序，不是概率——历史上没有完全相同的半年，所以分数到不了 100%。已排除彼此相距不足 3 个月的重叠窗口，列出的是三段不同的行情。最后两列是那一天<b>之后</b>的实际走势，供感受后续，不构成预测。",
  "adv.sim.none": "数据长度不足两个半年窗口，暂时无法做相似度拟合。",
  "adv.sim.th.date": "相似日（该日向前半年）",
  "adv.sim.th.score": "相似度",
  "adv.sim.th.shape": "形状吻合",
  "adv.sim.th.gapAvg": "幅度偏离",
  "adv.sim.th.chg": "这半年涨跌",
  "adv.sim.th.dd": "距窗口内高点",
  "adv.sim.th.fwd6": "其后半年",
  "adv.sim.th.fwd12": "其后一年",
  "adv.sim.nowRow": "<b>现在</b>（{s} → {d}）",
  "adv.sim.fromRow": "自 {s} 起",
  "adv.sim.after": "最像的一次是 <b>{d}</b>：那一天之后 {na} 半年 {f6}、一年 {f12}。样本只有三段，且未来不必然重演，这一列只用来感受「当下这种走势在历史上通常意味着什么」，推荐配比仍按上方补仓阶梯执行。",
  "adv.tbl.sec": "各初始配比在历史同阶段样本上的表现",
  "adv.tbl.th.w": "杠杆端初始占比",
  "adv.tbl.th.med": "中位数终值",
  "adv.tbl.th.worst": "最差",
  "adv.tbl.th.best": "最好",
  "adv.tbl.th.medDD": "中位数最大回撤",
  "adv.tbl.th.win": "跑赢纯持基准",
  "adv.tbl.th.n": "样本数",
  "adv.mark.rec": " ← 推荐",
  "adv.mark.overCap": " （超出阶梯上限）",
  "adv.hz.sec": "按持有年限的建议（高级模式）",
  "adv.hz.note": "上面的推荐配比看的是中位数结果，而<b>打算拿多久会直接改变答案</b>。下表对 1/3/5/10 年各跑一遍：先在不开保护的前提下、于阶梯上限 {cap}% 以内挑初始 {nb} 占比——这里<b>不按中位数收益挑，而是按「历史同阶段样本里最差那一次的终值」挑</b>，因为按中位数挑任何年限都会顶格到上限；再把挑出的占比叠上「混合保护」跑一次做对照。",
  "adv.hz.th.worst": "最差情形终值",
  "adv.hz.v.noLev": "不涉及：该年限建议不配杠杆端，无保护可谈",
  "adv.hz.tail": "读法：年限越短，样本里最糟那一次越能决定成败，杠杆端占比就该越低；年限拉长到 5~10 年，复利把中位数和最差情形一起抬起来，才轮到满配。保护那一列几乎全是净损失，原因是保护成本年复一年被复利放大——短年限（1~3 年）怕中途腰斩时它还值得考虑，长年限就不如直接压低占比。注意：本页全部结论都建立在 2010 年以来这段行情上，样本期内没有出现过 2000-2002 那种连跌数年的真熊市；若未来出现，「长期别开保护」这条会反转。",
  "adv.hz.th.hold": "打算持有",
  "adv.hz.th.w": "建议杠杆端占比",
  "adv.hz.th.med": "中位数终值",
  "adv.hz.th.dd": "中位数最大回撤",
  "adv.hz.th.prot": "叠加混合保护后（终值 / 回撤）",
  "adv.hz.th.verdict": "要不要开保护",
  "adv.hz.year": "{y} 年",
  "adv.hz.few": "历史同阶段样本不足，这个年限给不出可信结论",
  "adv.hz.v.on": "建议开：收益基本不掉，回撤明显更浅",
  "adv.hz.v.opt": "可选：削回撤要付出一些收益，怕波动再开",
  "adv.hz.v.off": "不建议：保护成本吃掉的收益太多，宁可直接压低杠杆端占比",
  "adv.hz.v.na": "样本不足，不作判断",

  /* ---------- 进场建议：价格行动路线图（高级模式） ---------- */
  "adv.map.sec": "价格行动路线图：{na} 到多少钱、做什么（高级模式）",
  "adv.map.note": "以 {na} 最新收盘价 <b>{px}</b>（{d}）为锚点，把上面「继续跌」和「反弹」两张表合成一条价格轴。表格从上到下价格由高到低，蓝色高亮行是现在的位置：<b>往上看是反弹后要减仓的价位，往下看是继续跌要补仓的价位</b>。“之后两端余额”按推荐配比的本金推演，假设严格逐级执行、不中途加减钱。",
  "adv.map.th.price": "{na} 价格",
  "adv.map.th.gap": "距现价",
  "adv.map.th.cond": "触发条件",
  "adv.map.th.act": "到价要做的操作",
  "adv.map.th.after": "之后 {na} / {nb} 余额",
  "adv.map.nowGap": "现在",
  "adv.map.nowCond": "当前位置（{d}）：{phase}",
  "adv.map.nowAct": "不动，等上下任一价位被触发",
  "adv.map.tail": "说明：同一天若连跨两档，按顺序依次执行；{na} 创新高后补仓档会全部清零，下一轮从 -5% 重新开始计。",
  "adv.map.cond.cut": "自本轮底部 {trough} 反弹 ≥ {lv}%",
  "adv.map.act.cut": "卖出 {amt} 的 {nb}，换回 {na}（本档减 {p}%）",
  "adv.map.cond.peak": "突破前高（{pd} 的高点）",
  "adv.map.act.peak": "不买不卖；补仓档位全部重置，下一轮回撤从新高开始算",
  "adv.map.cond.add": "自峰值 {peak} 回撤 ≥ {lv}%",
  "adv.map.act.add": "卖出 {amt} 的 {na}，换成 {nb}（本档投 {p}%）",
  "adv.map.cond.bottom": "跌破此价，才算自峰值回撤 ≥ {trig}%",
  "adv.map.act.bottom": "不买不卖；跌破这里之后的最低点才算新底部，减仓价位从那时才开始计",
  "adv.map.bt.sec": "万一在某个价位见底：对应的 {nb} 减仓卖价（{na} 价格）",
  "adv.map.bt.note": "减仓价要等新底部落下来才确定，所以这里把「在哪见底」逐个假设一遍。只有自峰值回撤 ≥ {trig}%（即 {na} 跌到 <b>{need}</b> 及以下）的价位才算有效底部，灰色行不满足。",
  "adv.map.bt.th.bottom": "假设见底价",
  "adv.map.bt.now": "现价",
  "adv.map.bt.lv": "{lv}% 补仓档",
  "adv.map.bt.invalid": "（回撤不够，不算有效底部）",
});
Object.assign(window.I18N.en, {
  "adv.sec.add": "If it keeps falling: at what price to buy {nb}{main}",
  "adv.sec.cut": "If it rebounds: at what price to switch {nb} back into {na}{main}",
  "adv.main": " (the main path in the current phase)",
  "adv.add.baseNote": "Prices are anchored to the all-time high of {peak} ({pd}), exactly matching the “add trigger prices” above; amounts are projected from the recommended split above (ignoring moves in between).",
  "adv.cut.staleNote": "The active bottom {trough} ({td}) comes from the previous decline and the price is already {rb}% above it, so the trim levels do not apply yet: the price must first fall more than {trig}% from the peak (below <b>{need}</b>) to set a new bottom before the trim levels restart, at which point the “trim trigger prices” above will be based on the new bottom.",
  "adv.cut.baseNote": "Prices are anchored to this cycle's active bottom of {trough} ({td}), exactly matching the “trim trigger prices” above; amounts are projected from the recommended split above (ignoring moves in between).",
  "adv.box.wLabel": "Initial leveraged weight",
  "adv.box.buyA": "Buy <b>{amt}</b> of {na} (base leg)",
  "adv.box.buyB": "Buy <b>{amt}</b> of {nb} (leveraged leg)",
  "adv.box.med": "Median final multiple <b>{m}×</b> (worst {w}× / best {b}×)",
  "adv.box.dd": "Median max drawdown <b>{dd}%</b>　|　Beats buy-and-hold base <b>{wr}%</b>",
  "adv.plan.rec": "Recommended split",
  "adv.plan.recTag": "Consistent with the add-on ladder, best return within that cap",
  "adv.cap.none": "none yet",
  "adv.cap.note": "<b>Why not 100% leveraged:</b> the cap of <b>{cap}%</b> on the leveraged leg comes from the add-on ladder above — the current drawdown from the peak is {ddp}% and the levels fired so far are {fired}. Imagine entering fully in {na} on the peak day and following the parameters above to today: about {cap}% would have been switched into {nb} by now, and the remaining {rest}% must be kept as ammunition for the -25%/-35%/-45%/-50% levels. Going all-in on {nb} at entry would void every remaining add-on level.",
  "adv.cap.full": "Without this cap, ranking by return alone always ends at 100% leveraged ({m}× / drawdown {dd}%): semiconductors trended up over the sample window, so the median return rises monotonically with leverage — that is an artifact of the sample, not a forecast. The ladder-consistent split gives up some upside (median {m2}×) in exchange for cutting the drawdown from {dd}% to {dd2}% and keeping dry powder if the decline continues.",
  "adv.plan.note": "Final multiple = total equity after holding {n} trading days ÷ capital at entry; the median across samples is used because it is less distorted by a few extreme runs than the average. Only this one split is shown: without breaking the add-on ladder, it delivered the best median forward result across historical samples in the same phase (if several splits are nearly tied on return, the one with the smaller drawdown is picked).",
  "adv.sim.sec": "Which historical stretches look most like today (observation window: the last {win} trading days ≈ six months)",
  "adv.sim.note": "The last six months of {na} are normalised into a cumulative return path relative to six months ago, then compared point by point against the same path ending on every historical day. <b>Shape match</b> is the correlation of the two paths (does the rhythm agree: dip-then-rally, steady slide, choppy top…); <b>magnitude gap</b> is the root-mean-square deviation between them (how far apart the moves are in size); <b>similarity</b> blends both into one score used only for ranking — it is not a probability, and since no past six months is identical it never reaches 100%. Overlapping windows less than three months apart are filtered out, so the three rows are genuinely different episodes. The last two columns show what actually happened <b>after</b> that day — context, not a forecast.",
  "adv.sim.none": "The price history is shorter than two six-month windows, so no similarity fit can be computed yet.",
  "adv.sim.th.date": "Similar day (six months up to it)",
  "adv.sim.th.score": "Similarity",
  "adv.sim.th.shape": "Shape match",
  "adv.sim.th.gapAvg": "Magnitude gap",
  "adv.sim.th.chg": "Change over those 6M",
  "adv.sim.th.dd": "vs. high in window",
  "adv.sim.th.fwd6": "Next 6M",
  "adv.sim.th.fwd12": "Next 12M",
  "adv.sim.nowRow": "<b>Now</b> ({s} → {d})",
  "adv.sim.fromRow": "from {s}",
  "adv.sim.after": "The closest match is <b>{d}</b>: over the following six months {na} did {f6}, and over twelve months {f12}. With only three episodes — and no guarantee history repeats — treat this as a feel for what such a path has usually meant, while the recommended split still follows the add-on ladder above.",
  "adv.tbl.sec": "How each initial split performed on historical samples in the same phase",
  "adv.tbl.th.w": "Initial leveraged weight",
  "adv.tbl.th.med": "Median final multiple",
  "adv.tbl.th.worst": "Worst",
  "adv.tbl.th.best": "Best",
  "adv.tbl.th.medDD": "Median max drawdown",
  "adv.tbl.th.win": "Beats buy-and-hold base",
  "adv.tbl.th.n": "Samples",
  "adv.mark.rec": " ← recommended",
  "adv.mark.overCap": " (above ladder cap)",
  "adv.hz.sec": "Advice by intended holding period (advanced mode)",
  "adv.hz.note": "The recommended split above is based on median outcomes, but <b>how long you intend to hold changes the answer</b>. The table below reruns the study for 1/3/5/10 years: first it picks an initial {nb} weight within the ladder cap of {cap}% with protection off — and it <b>ranks candidates by the worst single outcome among the historical samples, not by median return</b>, because the median always pushes the weight straight to the cap at every horizon; then it reruns that same weight with hybrid protection on for comparison.",
  "adv.hz.th.worst": "Worst-case final multiple",
  "adv.hz.v.noLev": "N/A: no leveraged sleeve suggested at this horizon, so there is nothing to protect",
  "adv.hz.th.hold": "Intended holding period",
  "adv.hz.th.w": "Suggested leveraged weight",
  "adv.hz.th.med": "Median final multiple",
  "adv.hz.th.dd": "Median max drawdown",
  "adv.hz.th.prot": "With hybrid protection (multiple / drawdown)",
  "adv.hz.th.verdict": "Turn protection on?",
  "adv.hz.year": "{y} yr",
  "adv.hz.few": "Too few historical samples in the same phase to draw a conclusion for this horizon",
  "adv.hz.v.on": "Yes: returns barely suffer and the drawdown is clearly shallower",
  "adv.hz.v.opt": "Optional: trimming the drawdown costs some return — turn it on if volatility worries you",
  "adv.hz.v.off": "No: protection eats too much return — lower the leveraged weight instead",
  "adv.hz.v.na": "Too few samples to judge",

  /* ---------- Entry advice: price action roadmap (advanced mode) ---------- */
  "adv.map.sec": "Price action roadmap: what to do at each {na} price (advanced mode)",
  "adv.map.note": "Anchored on the latest {na} close <b>{px}</b> ({d}), this merges the \"if it keeps falling\" and \"if it rebounds\" tables into one price axis, sorted high to low. The highlighted row is where you are now: <b>above it are the rebound prices where you trim the leveraged sleeve, below it are the drawdown prices where you add</b>. The balance column projects the recommended split, assuming every step is executed in order with no money added or withdrawn.",
  "adv.map.th.price": "{na} price",
  "adv.map.th.gap": "vs. now",
  "adv.map.th.cond": "Trigger",
  "adv.map.th.act": "Action at that price",
  "adv.map.th.after": "{na} / {nb} balance after",
  "adv.map.nowGap": "now",
  "adv.map.nowCond": "Current position ({d}): {phase}",
  "adv.map.nowAct": "Do nothing — wait for a price above or below to trigger",
  "adv.map.tail": "Note: if two levels are crossed on the same day, execute them in order. Once {na} makes a new high all drawdown levels reset and the next cycle starts again from -5%.",
  "adv.map.cond.cut": "Rebound ≥ {lv}% off this cycle's low {trough}",
  "adv.map.act.cut": "Sell {amt} of {nb} back into {na} (this level trims {p}%)",
  "adv.map.cond.peak": "Breaks the prior high (the {pd} peak)",
  "adv.map.act.peak": "No trade; all drawdown levels reset and the next drawdown is measured from the new high",
  "adv.map.cond.add": "Drawdown ≥ {lv}% from the peak {peak}",
  "adv.map.act.add": "Sell {amt} of {na} into {nb} (this level deploys {p}%)",
  "adv.map.cond.bottom": "Only below this price does the drawdown from the peak reach {trig}%",
  "adv.map.act.bottom": "No trade; only the low made after breaking this price counts as a new bottom, and rebound levels are measured from there",
  "adv.map.bt.sec": "If it bottoms at a given price: the matching {nb} trim prices ({na} price)",
  "adv.map.bt.note": "Trim prices are only fixed once the new bottom is in, so each possible bottom is assumed in turn. Only prices at least {trig}% below the peak (i.e. {na} at <b>{need}</b> or lower) count as a valid bottom; greyed rows do not qualify.",
  "adv.map.bt.th.bottom": "Assumed bottom",
  "adv.map.bt.now": "current price",
  "adv.map.bt.lv": "{lv}% add level",
  "adv.map.bt.invalid": " (drawdown too shallow — not a valid bottom)",
  "adv.hz.tail": "How to read this: the shorter the horizon, the more the single worst sample decides your outcome, so the leveraged weight should be lower. Stretch the horizon to 5-10 years and compounding lifts both the median and the worst case, which is when the full weight finally wins. The protection column is almost always a net loss because its cost compounds year after year — worth considering over 1-3 years when being cut in half mid-way is the main fear, but over long horizons simply holding a lower weight beats it. Note: every conclusion on this page rests on the data since 2010, a window that never contained a multi-year bear market like 2000-2002; if one occurs, the \"skip protection for the long run\" conclusion flips.",
});

/* ---------- 进场建议：回到前高推演 ---------- */
Object.assign(window.I18N.zh, {
  "adv.btp.sec": "回到前高推演：等 {na} 涨回历史高点时，这笔钱大概是多少",
  "adv.btp.note": "{na} 现价 <b>{px}</b>，历史高点 <b>{peak}</b>（{pd}），当前距峰值 -{ddp}%。也就是说 {na} 需要再涨 <b>+{need}%</b> 才回到前高——这一步是确定的数学结果。杠杆端能把它放大多少倍，则用历史同处境样本来标定：筛出本轮最深已触发档同为 <b>-{tier}%</b> 的历史日子（{d1} ~ {d2}，共 <b>{n}</b> 个已回到前高的样本{pend}），各自按当时的推荐配比跑一遍本页策略，得到「组合涨幅 ÷ 基准端涨幅」的放大系数。这些样本从触发到回前高耗时中位 <b>{y} 年</b>（{y1} ~ {y2} 年）。",
  "adv.btp.note.pend": "，另有 {pend} 个至今仍未回到前高、未计入",
  "adv.btp.th.case": "情形",
  "adv.btp.th.money": "回到前高时资金（本金 {total}）",
  "adv.btp.th.gain": "相对今天涨幅",
  "adv.btp.th.basis": "依据",
  "adv.btp.row.holdA": "只拿 {na} 不动",
  "adv.btp.row.med": "按本页建议配比 + 动态策略（中位）",
  "adv.btp.row.iqr": "中间半数样本区间",
  "adv.btp.row.ext": "样本最差 ~ 最好",
  "adv.btp.basis.holdA": "就是 {na} 自己回本的 +{need}%",
  "adv.btp.basis.amp": "放大系数中位 {amp}×",
  "adv.btp.basis.iqr": "放大系数 {lo}× ~ {hi}×",
  "adv.btp.basis.ext": "放大系数 {lo}× ~ {hi}×",
  "adv.btp.tail": "怎么用：中位那一行是「历史上处境相同的人，按同样规则走到 {na} 回前高那天，拿到的结果」，不是承诺。{n} 个样本全部来自 2010 年以来的几段急跌急涨行情，并不包含多年慢熊；若这轮回前高耗时远超上表的中位年数，期间还要再经历更深回撤和更多次补仓，放大系数会被压到区间下沿甚至更低。",
});
Object.assign(window.I18N.en, {
  "adv.btp.sec": "Back-to-peak projection: what this money looks like when {na} regains its high",
  "adv.btp.note": "{na} trades at <b>{px}</b> versus its all-time high of <b>{peak}</b> ({pd}), i.e. -{ddp}% from the peak. {na} therefore needs <b>+{need}%</b> to get back to that high — that part is plain arithmetic. How much the leveraged sleeve multiplies it is calibrated on history: we take past days whose deepest triggered add level was also <b>-{tier}%</b> ({d1} to {d2}, <b>{n}</b> samples that did regain the peak{pend}), run this page's strategy on each with the weight recommended at the time, and record the amplification = portfolio gain / benchmark gain. Those samples took a median of <b>{y} years</b> ({y1} to {y2}) to get back.",
  "adv.btp.note.pend": "; {pend} more have not regained the peak yet and are excluded",
  "adv.btp.th.case": "Case",
  "adv.btp.th.money": "Value at the old high (capital {total})",
  "adv.btp.th.gain": "Gain vs today",
  "adv.btp.th.basis": "Basis",
  "adv.btp.row.holdA": "Just hold {na}",
  "adv.btp.row.med": "Recommended weight + dynamic strategy (median)",
  "adv.btp.row.iqr": "Middle half of samples",
  "adv.btp.row.ext": "Worst to best sample",
  "adv.btp.basis.holdA": "{na} simply recovering its +{need}%",
  "adv.btp.basis.amp": "median amplification {amp}x",
  "adv.btp.basis.iqr": "amplification {lo}x to {hi}x",
  "adv.btp.basis.ext": "amplification {lo}x to {hi}x",
  "adv.btp.tail": "How to read this: the median row is what someone in the same position historically ended up with by the day {na} regained its high — not a promise. All {n} samples come from the sharp selloff-and-rebound episodes since 2010 and include no multi-year grinding bear market; if this recovery takes far longer than the median above, it will bring deeper drawdowns and more add-on steps along the way, and the amplification is likely to sit at the low end of the range or below it.",
});

/* ----------进场建议：概览与样本说明 ---------- */
Object.assign(window.I18N.zh, {
  "adv.noData": "暂无可用数据或投入资金为 0，无法给出建议。",
  "adv.match.dd": "距峰值跌幅 {p}% ±{tol} 个百分点",
  "adv.match.rb": "距有效底部涨幅 {p}% ±{tol} 个百分点",
  "adv.scopeNote": "以下结论只针对当前选中的 <b>{na} / {nb}</b> 组合，回撤/反弹档位取该组合自己的推荐参数，不与其他组合横向比较。",
  "adv.kv.entry": "进场日：<b>{d}</b>（数据源最新交易日）　|　进场价：{na} <b>{pa}</b>",
  "adv.kv.entryB": "、{nb} <b>{pb}</b>",
  "adv.kv.phase": "当前阶段：<b>{phase}</b>（{match}）　|　可投入总资金：<b>{total}</b>",
  "adv.kv.dca": "（另每月定投 <b>{amt}</b> 买入 {na}，下表倍数＝终值 / 累计投入）",
  "adv.kv.samples": "历史同阶段样本：<b>{n}</b> 个进场日，每个样本向后持有 <b>{d}</b> 个交易日（约 {y} 年）后结算",
  "adv.sub.few": "（历史同阶段样本不足，仅给规则型提示）",
  "adv.few.note": "当前阶段在历史数据里出现得太少（可匹配样本 {n} 个，少于 {min} 个），按样本择优会严重过拟合，故不给出具体配比。可退一步按策略本身的逻辑执行：此刻先全额买入基准端，把杠杆端额度留到下方各档补仓价再投入。",
  "adv.sub.based": "（基于 {n} 个历史同阶段样本）",
  "adv.computing": "正在用历史同阶段样本检验各档配比…",
  "adv.failed": "建议计算失败：{e}",
});
Object.assign(window.I18N.en, {
  "adv.noData": "No data available or the invested amount is 0 — no recommendation can be given.",
  "adv.match.dd": "{p}% below the peak, ±{tol} percentage points",
  "adv.match.rb": "{p}% above the active bottom, ±{tol} percentage points",
  "adv.scopeNote": "The conclusions below apply only to the selected <b>{na} / {nb}</b> pair; the drawdown/rebound levels are that pair's own recommended values and are not compared across pairs.",
  "adv.kv.entry": "Entry date: <b>{d}</b> (latest trading day in the data)　|　Entry price: {na} <b>{pa}</b>",
  "adv.kv.entryB": ", {nb} <b>{pb}</b>",
  "adv.kv.phase": "Current phase: <b>{phase}</b> ({match})　|　Total capital available: <b>{total}</b>",
  "adv.kv.dca": " (plus <b>{amt}</b> contributed monthly into {na}; multiples below = final equity / total invested)",
  "adv.kv.samples": "Historical samples in the same phase: <b>{n}</b> entry dates, each held <b>{d}</b> trading days (about {y} years) before settling",
  "adv.sub.few": "(too few historical samples in this phase — rule-based guidance only)",
  "adv.few.note": "This phase appears too rarely in the historical data ({n} matching samples, fewer than {min}), so picking the best split from samples would badly overfit and no specific split is given. A safer fallback is the strategy's own logic: put everything into the base leg now and keep the leveraged allocation for the add levels listed below.",
  "adv.sub.based": "(based on {n} historical samples in the same phase)",
  "adv.computing": "Testing each split against historical samples in the same phase…",
  "adv.failed": "Failed to compute the recommendation: {e}",
});

/* ---------- 指标卡 / 图表 / 交易表 / 组合对比 ---------- */
Object.assign(window.I18N.zh, {
  "run.failed": "回测失败：{e}",
  "m.final": "最终总资金",
  "m.invested": "累计投入",
  "m.profit": "净盈亏",
  "m.totalReturn": "相对本金涨跌幅",
  "m.xirr": "XIRR 资金加权年化",
  "m.twr": "TWR 年化",
  "m.cagr": "CAGR 年化",
  "m.maxdd": "最大回撤",
  "m.sharpe": "夏普(未扣无风险)",
  "m.underwater": "最长套牢",
  "m.days": "{n} 天",
  "m.vs5050": "vs 50-50不动",
  "curve.holdOnly": "纯持 {k}",
  "trade.th.priceDyn": "{k} 成交价",
  "trade.th.valueDyn": "{k} 持仓市值",
  "trade.none": "当前参数下无交易",
  "trade.count": "共 {n} 笔",
  "cmp.none": "未勾选任何组合",
  "cmp.rangeUser": "对比区间：{s} ~ {e}（按上方设定；某组若上市晚于起点，则从其上市日起算）",
  "cmp.latest": "最新",
  "cmp.rangeAuto": "统一起点：{s}（未设起点，由勾选组合涉及标的的最晚上市日兜底）",
  "cmp.dcaNote": "；已开启每月定投 {pct}%，各组现金流相同，年化列为 XIRR（资金加权）",
  "boot.noData": "数据未加载：请确认 data.js 存在。",
});
Object.assign(window.I18N.en, {
  "run.failed": "Backtest failed: {e}",
  "m.final": "Final total equity",
  "m.invested": "Total invested",
  "m.profit": "Net profit/loss",
  "m.totalReturn": "Total return vs invested",
  "m.xirr": "XIRR (money-weighted)",
  "m.twr": "TWR annualized",
  "m.cagr": "CAGR",
  "m.maxdd": "Max drawdown",
  "m.sharpe": "Sharpe (no risk-free)",
  "m.underwater": "Longest underwater",
  "m.days": "{n} days",
  "m.vs5050": "vs 50-50 hold",
  "curve.holdOnly": "Hold {k} only",
  "trade.th.priceDyn": "{k} fill price",
  "trade.th.valueDyn": "{k} position value",
  "trade.none": "No trades under the current settings",
  "trade.count": "{n} trades",
  "cmp.none": "No pair selected",
  "cmp.rangeUser": "Comparison range: {s} ~ {e} (per the settings above; a pair listed later starts from its own first trading day)",
  "cmp.latest": "latest",
  "cmp.rangeAuto": "Unified start: {s} (no start date set — falls back to the latest listing date among the selected tickers)",
  "cmp.dcaNote": "; monthly contributions of {pct}% are on, cash flows are identical across pairs, and the annualized column shows XIRR (money-weighted)",
  "boot.noData": "Data not loaded: please make sure data.js exists.",
});

/* ==================== 引擎 ==================== */
(function () {
  var LS_KEY = "smh_lang";
  var DEFAULT = "zh";
  var cur = DEFAULT;
  try {
    var saved = localStorage.getItem(LS_KEY);
    if (saved === "zh" || saved === "en") cur = saved;
  } catch (e) { /* 隐身模式等禁用 localStorage 时忽略 */ }

  function getLang() { return cur; }

  // 取词：当前语言 → 中文 → 原样返回 key（便于发现漏翻）
  function raw(key) {
    var d = window.I18N[cur];
    if (d && Object.prototype.hasOwnProperty.call(d, key)) return d[key];
    var z = window.I18N[DEFAULT];
    if (z && Object.prototype.hasOwnProperty.call(z, key)) return z[key];
    return key;
  }

  // T("a.b", {x: 1})：把模板里的 {x} 占位替换掉；未提供的占位保持原样
  function T(key, vars) {
    var s = raw(key);
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (m, name) {
      return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m;
    });
  }

  // 扫描带 data-i18n* 的静态节点并回填文案
  function applyStaticI18n(root) {
    var scope = root || document;
    scope.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = T(el.getAttribute("data-i18n"));
    });
    scope.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      el.innerHTML = T(el.getAttribute("data-i18n-html"));
    });
    scope.querySelectorAll("[data-i18n-title]").forEach(function (el) {
      el.title = T(el.getAttribute("data-i18n-title"));
    });
    scope.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      el.setAttribute("aria-label", T(el.getAttribute("data-i18n-aria")));
    });
    document.documentElement.lang = cur === "en" ? "en" : "zh-CN";
    document.title = T("doc.title");
  }

  // 切语言：落盘 + 回填静态文案 + 通知页面重渲染动态内容
  function setLang(lang) {
    if (lang !== "zh" && lang !== "en") return;
    if (lang === cur) return;
    cur = lang;
    try { localStorage.setItem(LS_KEY, lang); } catch (e) { /* 忽略 */ }
    applyStaticI18n();
    document.querySelectorAll("[data-lang-btn]").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-lang-btn") === cur);
    });
    window.dispatchEvent(new CustomEvent("smh:langchange", { detail: { lang: cur } }));
  }

  window.T = T;
  window.I18N.t = T;
  window.I18N.getLang = getLang;
  window.I18N.setLang = setLang;
  window.I18N.applyStatic = applyStaticI18n;

  // 初始化：绑定右上角语言按钮 + 首次回填静态文案（本脚本在 body 末尾加载，DOM 已就绪）
  function boot() {
    document.querySelectorAll("[data-lang-btn]").forEach(function (b) {
      var lang = b.getAttribute("data-lang-btn");
      b.classList.toggle("on", lang === cur);
      b.addEventListener("click", function () { setLang(lang); });
    });
    applyStaticI18n();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
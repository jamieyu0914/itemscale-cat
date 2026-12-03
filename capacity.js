// DynamoDB 高峰 RCU / WCU 換算
(function () {
  const $ = id => document.getElementById(id);
  const HOURS = 730, DAYS = 30;
  const PRICE = { rcuHr: 0.00013, wcuHr: 0.00065, rruM: 0.125, wruM: 0.625 };
  const ids = ['capSize', 'capGsiWcu', 'capReadsDay', 'capWritesDay', 'capPeak', 'capReadMode', 'capWriteMode', 'capUtil', 'capFx'];
  const num = id => Math.max(0, parseFloat($(id).value) || 0);
  const fmt = (n, d = 0) => n.toLocaleString(undefined, { maximumFractionDigits: d });
  const usd = n => '$' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function calc() {
    const size = Math.max(1, num('capSize'));
    const rcuPer = Math.ceil(size / 4096) * parseFloat($('capReadMode').value);
    const wcuPer = Math.ceil(size / 1024) * parseFloat($('capWriteMode').value) + num('capGsiWcu');
    const peakX = Math.max(1, num('capPeak'));
    const util = Math.min(90, Math.max(20, num('capUtil') || 70)) / 100;

    const avgReads = num('capReadsDay') / 86400, avgWrites = num('capWritesDay') / 86400;
    const avgRcu = avgReads * rcuPer, avgWcu = avgWrites * wcuPer;
    const peakRcu = Math.ceil(avgRcu * peakX), peakWcu = Math.ceil(avgWcu * peakX);
    const provRcu = Math.ceil(peakRcu / util), provWcu = Math.ceil(peakWcu / util);

    $('capRcuPer').textContent = rcuPer;
    $('capWcuPer').textContent = wcuPer;
    $('capReadQps').textContent = fmt(avgReads, 1) + ' / ' + fmt(avgReads * peakX, 1);
    $('capWriteQps').textContent = fmt(avgWrites, 1) + ' / ' + fmt(avgWrites * peakX, 1);
    $('capPeakRcu').textContent = $('capPeakRcu2').textContent = fmt(peakRcu);
    $('capPeakWcu').textContent = $('capPeakWcu2').textContent = fmt(peakWcu);
    $('capAvgRcu').textContent = fmt(avgRcu, 1);
    $('capAvgWcu').textContent = fmt(avgWcu, 1);
    $('capProvRcu').textContent = fmt(provRcu);
    $('capProvWcu').textContent = fmt(provWcu);

    const warns = [];
    if (peakRcu > 3000 || peakWcu > 1000) {
      const parts = Math.max(Math.ceil(peakRcu / 3000), Math.ceil(peakWcu / 1000));
      warns.push('高峰超過單一 partition 上限(3,000 RCU / 1,000 WCU),至少要平均分散到 ' + parts + ' 個 partition,partition key 要夠分散。');
    }
    if (peakRcu > 40000 || peakWcu > 40000) warns.push('高峰超過預設的單表 40,000 RCU / WCU 配額,需要先向 AWS 申請提高 quota。');
    if (size > 400 * 1024) warns.push('item 超過 DynamoDB 單筆 400KB 上限。');
    $('capWarn').textContent = warns.join('\n');

    const fx = num('capFx');
    const money = n => fx ? usd(n) + '  ≈ NT$' + fmt(n * fx) : usd(n);
    const od = (num('capReadsDay') * rcuPer * PRICE.rruM + num('capWritesDay') * wcuPer * PRICE.wruM) * DAYS / 1e6;
    const auto = (Math.ceil(avgRcu / util) * PRICE.rcuHr + Math.ceil(avgWcu / util) * PRICE.wcuHr) * HOURS;
    const fixed = (provRcu * PRICE.rcuHr + provWcu * PRICE.wcuHr) * HOURS;
    $('capCostOd').textContent = money(od);
    $('capCostAuto').textContent = money(auto);
    $('capCostFixed').textContent = money(fixed);
    const best = [['On-demand', od], ['auto scaling', auto], ['固定佈建', fixed]].sort((a, b) => a[1] - b[1])[0];
    $('capCostBest').textContent = best[0] + ' · ' + money(best[1]);
  }

  function useMeasured() {
    const msg = $('capFillMsg');
    msg.textContent = '';
    if (typeof lastMeasuredSize === 'undefined' || lastMeasuredSize === null) {
      try { calcItemSize(); } catch (e) {}
    }
    if (typeof lastMeasuredSize === 'undefined' || lastMeasuredSize === null) {
      msg.textContent = '還沒有量出 item 大小,請先到 Item → OpenSearch 分頁按「量出大小」。';
      return;
    }
    $('capSize').value = lastMeasuredSize;
    const combined = parseInt($('combinedWcuOut').textContent, 10);
    $('capGsiWcu').value = isNaN(combined) ? 0 : Math.max(0, combined - Math.ceil(lastMeasuredSize / 1024));
    calc();
  }

  ids.forEach(id => $(id).addEventListener('input', calc));
  $('capUseMeasured').addEventListener('click', useMeasured);
  calc();
})();

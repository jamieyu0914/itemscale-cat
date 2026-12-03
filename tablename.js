// Item → Table:表名產生與排序
(function () {
  const $ = id => document.getElementById(id);
  const DEP = '(棄用)';
  // (棄用) [分類名] Example(範例表),也接受全形括號與「中文(English)」寫法
  const LINE_RE = /^\s*([(（]\s*棄用\s*[)）])?\s*(?:\[([^\]]*)\]\s*)?(.+?)\s*[(（]([^()（）]*)[)）]\s*$/;
  const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
  // 分類排序:流程 → 統整 → 表,其他分類排在最後
  const CAT_ORDER = ['流程', '統整', '表'];
  const catRank = cat => { const i = CAT_ORDER.indexOf(cat); return i < 0 ? CAT_ORDER.length : i; };

  function build(dep, cat, en, zh) {
    return (dep ? DEP + ' ' : '') + (cat ? '[' + cat + '] ' : '') + en + '(' + zh + ')';
  }

  function renderOne() {
    // 沒填的欄位用輸入框的預設值(placeholder);分類是下拉選單,一定有值
    const val = id => $(id).value.trim() || $(id).placeholder;
    const line = build($('tblDep').checked, val('tblCat'), val('tblEn'), val('tblZh'));
    $('tblOne').textContent = line;
    $('tblOneSt').textContent = '';
    return line;
  }

  function parse(line) {
    const m = line.match(LINE_RE);
    if (!m) return null;
    const a = m[3].trim(), b = m[4].trim();
    // 括號外是英文就照用;否則視為「中文(English)」寫法
    const en = !CJK_RE.test(a) || CJK_RE.test(b) ? a : b;
    return { dep: !!m[1], cat: (m[2] || '').trim(), en: en };
  }

  function sortList() {
    const lines = $('tblList').value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const ok = [], bad = [];
    lines.forEach(line => {
      const p = parse(line);
      if (p) ok.push({ line: line, dep: p.dep, rank: catRank(p.cat), en: p.en }); else bad.push(line);
    });
    const cmp = (x, y) => x.rank - y.rank || x.en.localeCompare(y.en, 'en', { sensitivity: 'base', numeric: true }) || x.line.localeCompare(y.line);
    const active = ok.filter(x => !x.dep).sort(cmp);
    const deprecated = ok.filter(x => x.dep).sort(cmp);
    const result = active.concat(deprecated).map(x => x.line).concat(bad);

    $('tblSorted').value = result.join('\n');
    $('tblSortSt').textContent = active.length + ' 個使用中、' + deprecated.length + ' 個棄用' + (bad.length ? '、' + bad.length + ' 行無法辨識' : '');
    $('tblErr').textContent = bad.length
      ? '以下幾行看不出英文表名,原樣放在最後:\n' + bad.join('\n')
      : '';
  }

  function copyText(text, st, okMsg) {
    if (!text) return;
    const ok = () => { st.textContent = okMsg; };
    const fb = () => {
      const a = document.createElement('textarea');
      a.value = text; a.style.position = 'fixed'; a.style.opacity = '0';
      document.body.appendChild(a); a.select();
      try { document.execCommand('copy'); ok(); } catch (e) { st.textContent = '複製失敗,請手動選取'; }
      document.body.removeChild(a);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fb); else fb();
  }

  ['tblDep', 'tblCat', 'tblEn', 'tblZh'].forEach(id => $(id).addEventListener('input', renderOne));
  ['tblDep', 'tblCat'].forEach(id => $(id).addEventListener('change', renderOne));
  $('tblOneCopy').addEventListener('click', () => copyText(renderOne(), $('tblOneSt'), '已複製'));
  $('tblOneAdd').addEventListener('click', () => {
    const line = renderOne();
    if (!line) return;
    const list = $('tblList');
    list.value = list.value.replace(/\s+$/, '') + (list.value.trim() ? '\n' : '') + line;
    $('tblOneSt').textContent = '已加入下方清單';
  });
  $('tblSort').addEventListener('click', sortList);
  $('tblSortCopy').addEventListener('click', () => copyText($('tblSorted').value, $('tblSortSt'), '已複製排序結果'));
  $('tblSample').addEventListener('click', () => {
    $('tblList').value = [
      '[表] Member(會員表)',
      '(棄用) [表] UserLegacy(舊會員表)',
      '[統整] EventSummary(活動統整)',
      '[流程] Signup(報名流程)',
      '(棄用) [流程] CheckinOld(舊報到流程)',
      '[表] Event(活動表)',
      '(棄用) [統整] DailyReport(每日統整)',
      '[流程] Checkin(報到流程)'
    ].join('\n');
    sortList();
  });
  renderOne();
})();

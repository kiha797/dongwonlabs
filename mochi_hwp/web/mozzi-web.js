// 모찌Docs 웹 (labs.ipharmkorea.com/hwp/, 동원 WORKS 메뉴에서 연다)
// 문서는 서버로 올라가지 않고 이 브라우저 안에서만 열고 고친다.
// 한 PC 를 여럿이 써도 최근 문서 · 임시 저장 · 이력이 섞이지 않게, 저장 자리 이름에 직원 번호(html data-u)를 붙인다.
// 편집 화면보다 먼저 실행되어야 하므로 defer 를 쓰지 않는다
(function () {
  const open = IDBFactory.prototype.open, u = document.documentElement.dataset.u;
  IDBFactory.prototype.open = function (name, ...version) { return open.call(this, name + '-u' + u, ...version); };
})();

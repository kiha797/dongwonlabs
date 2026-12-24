export function parseCsv(b: Uint8Array): any {
  let t: string;
  try { t = new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { t = new TextDecoder("euc-kr").decode(b); }
  t = t.replace(/^\ufeff/, "");
  const head = t.slice(0, 4000), sep = [",", "\t", ";"].map((s) => [head.split(s).length, s] as const).sort((a, b) => b[0] - a[0])[0][1];
  const cells: any = {}; let r = 0, c = 0, cur = "", q = false, was = false, max = 0;
  const end = () => {
    if (cur !== "") {
      const s = cur.trim(), n = s.replace(/,/g, "");
      // 0으로 시작하는 코드(00123)와 15자리가 넘는 번호는 글자로 둔다
      const num = /^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(s) && !/^-?0\d/.test(s) && n.replace(/\D/g, "").length <= 15;
      (cells[r] ??= {})[c] = num && !was ? { v: +n, t: 2 } : { v: cur, t: 1 };
    }
    max = Math.max(max, c); cur = ""; was = false;
  };
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) { if (x === '"') { if (t[i + 1] === '"') { cur += x; i++; } else q = false; } else cur += x; }
    else if (x === '"' && cur === "") { q = true; }
    else if (x === sep) { end(); c++; } else if (x === "\n") { end(); r++; c = 0; } else if (x !== "\r") cur += x;
  }
  end();
  return { cells, rows: r + 1, cols: max + 1 };
}
export const toCsv = (rows: string[][]) => "\ufeff" + rows.map((r) => r.map((x) => /[",\r\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x).join(",")).join("\r\n") + "\r\n";

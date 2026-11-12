/** 打印每个模板的检查结果，用来定位配色问题：node scripts/audit-contrast.mjs */
import { runChecks } from "../src/lib/checks.ts";
import { TEMPLATES } from "../src/data/templates.ts";

globalThis.document = {
  createElement: () => ({
    getContext: () => ({ font: "", measureText: (s) => ({ width: String(s).length * 0.6 }) }),
  }),
};

let total = 0;
for (const t of TEMPLATES) {
  const issues = runChecks(t.build());
  const contrast = issues.filter((i) => i.key.endsWith("-contrast"));
  total += contrast.length;
  console.log(`\n${t.id}  (${contrast.length} 条对比度)`);
  for (const i of issues) console.log(`   [${i.level}] ${i.title} · ${i.detail.slice(0, 60)}`);
}
console.log(`\n合计 ${total} 条`);

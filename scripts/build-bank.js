#!/usr/bin/env node
/**
 * 题库构建脚本（纯 Node 内置模块，无外部依赖）。
 * 读取 questions.json（题目源数组）→ 校验 / 去重 / 统计 → 生成 bank.json。
 * 由 GitHub Actions 定时触发，也可本地手动执行：node scripts/build-bank.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'questions.json');
const OUT = path.join(ROOT, 'bank.json');

const TYPES = ['single', 'judge', 'multi'];
const LETTERS = 'ABCDEFGH';

function pad(n) { return String(n).padStart(2, '0'); }
function nowStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function dateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isValid(q, idx) {
  const errs = [];
  if (q.id === undefined || q.id === null) errs.push('缺少 id');
  if (!TYPES.includes(q.type)) errs.push('type 非法: ' + q.type);
  if (!Array.isArray(q.options) || q.options.length < 2) errs.push('options 不足');
  if (!Array.isArray(q.answer) || !q.answer.length) errs.push('answer 为空');
  if (typeof q.q !== 'string' || !q.q.trim()) errs.push('题干为空');
  if (typeof q.explain !== 'string' || !q.explain.trim()) errs.push('解析为空');
  if (typeof q.source !== 'string' || !q.source.trim()) errs.push('依据为空');
  if (q.options && Array.isArray(q.answer)) {
    q.answer.forEach(a => {
      const i = LETTERS.indexOf(a);
      if (i < 0 || i >= q.options.length) errs.push('答案越界: ' + a);
    });
  }
  if (q.type === 'multi' && Array.isArray(q.answer) && q.answer.length < 2) errs.push('多选答案不足两项');
  if (q.type === 'judge') {
    if (!Array.isArray(q.options) || q.options[0] !== '正确' || q.options[1] !== '错误') errs.push('判断题选项应为[正确,错误]');
  }
  return errs;
}

function main() {
  if (!fs.existsSync(SRC)) { console.error('未找到题目源 questions.json'); process.exit(1); }
  const raw = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  if (!Array.isArray(raw)) { console.error('questions.json 必须是题目数组'); process.exit(1); }

  const seenId = new Map();
  const seenQ = new Map();
  const bad = [];
  const questions = [];

  raw.forEach((q, idx) => {
    const errs = isValid(q, idx);
    if (errs.length) { bad.push({ id: q.id, idx, errs }); return; }

    // 按 id 去重：后出现的覆盖先出现的
    if (seenId.has(q.id)) { seenId.delete(q.id); }
    seenId.set(q.id, q);

    // 题干重复仅告警，不丢弃
    const key = String(q.q).trim();
    if (seenQ.has(key)) console.warn(`[警告] 题干重复: id=${q.id}`);
    seenQ.set(key, true);
  });

  if (bad.length) {
    console.error(`[错误] ${bad.length} 道题校验未通过：`);
    bad.forEach(b => console.error(`  id=${b.id} idx=${b.idx}: ${b.errs.join('; ')}`));
    process.exit(1);
  }

  seenId.forEach(q => questions.push(q));

  // 题目内容指纹：无实质变化时沿用旧版本号与更新时间，避免产生空提交
  const sourceHash = crypto.createHash('sha1').update(JSON.stringify(questions)).digest('hex').slice(0, 12);
  let old = null;
  if (fs.existsSync(OUT)) {
    try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) { old = null; }
  }
  const unchanged = old && old.sourceHash === sourceHash;
  const version = unchanged ? old.version : dateStr();
  const updatedAt = unchanged ? old.updatedAt : nowStr();

  // 统计
  const byType = { single: 0, judge: 0, multi: 0 };
  const byCat = {};
  const singleDist = { A:0, B:0, C:0, D:0, E:0 };
  let multiAll = 0, judgeRight = 0;
  questions.forEach(q => {
    byType[q.type] = (byType[q.type] || 0) + 1;
    byCat[q.cat] = (byCat[q.cat] || 0) + 1;
    if(q.type==='single' && q.answer[0]) singleDist[q.answer[0]] = (singleDist[q.answer[0]]||0)+1;
    if(q.type==='multi' && q.answer.length===q.options.length) multiAll++;
    if(q.type==='judge' && q.answer[0]==='A') judgeRight++;
  });

  // 答案分布合理性告警（不阻断提交，仅提示出题均衡度）
  const nSingle = byType.single, nMulti = byType.multi, nJudge = byType.judge;
  if(nSingle){
    const hot = Object.entries(singleDist).find(([,v])=> v/nSingle > 0.40);
    if(hot) console.warn(`[告警] 单选答案 ${hot[0]} 占比 ${(hot[1]/nSingle*100).toFixed(1)}%，存在扎堆，应打散选项位置`);
  }
  if(nMulti && multiAll/nMulti > 0.30) console.warn(`[告警] 多选全选占比 ${(multiAll/nMulti*100).toFixed(1)}%，偏高，应多设计 2-3 个答案的干扰项`);
  if(nJudge && Math.max(judgeRight, nJudge-judgeRight)/nJudge > 0.70) console.warn(`[告警] 判断正误比失衡（正确 ${judgeRight}/${nJudge}），应平衡正确与错误题`);

  const bank = {
    version,
    updatedAt,
    total: questions.length,
    sourceHash,
    stats: { byType, byCat, singleDist, multiAll, judgeRight },
    questions
  };

  fs.writeFileSync(OUT, JSON.stringify(bank));
  console.log(`[完成] 共 ${questions.length} 题；单选 ${byType.single} / 判断 ${byType.judge} / 多选 ${byType.multi}${unchanged ? '（题目无变化，沿用原版本）' : '（题目已更新）'}`);
  if(nSingle) console.log(`[分布] 单选 ${JSON.stringify(singleDist)}；多选全选 ${multiAll}/${nMulti}；判断正确 ${judgeRight}/${nJudge}`);
  console.log(`[完成] 已写入 ${path.relative(ROOT, OUT)}`);
}

main();

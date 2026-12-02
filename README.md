# jx-fzt-bank

江西辅警招聘刷题题库数据源（公开仓库，供刷题网页跨域拉取）。

## 目录结构

| 文件 | 说明 |
|---|---|
| `questions.json` | 题目源数组，新增题目统一追加到这里（注意使用未占用的新 id）。 |
| `scripts/build-bank.js` | 纯 Node 脚本：校验题目合法性、按 id 去重、分类统计，生成 `bank.json`。无外部依赖。 |
| `bank.json` | 前端实际拉取的全量题库（产物），结构 `{ version, updatedAt, total, sourceHash, stats, questions }`。 |
| `.github/workflows/update-bank.yml` | GitHub Actions 工作流：每小时校验并重新打包 `bank.json`，题目无实质变化则跳过提交。 |

## 题目字段

```json
{
  "id": 1013,
  "type": "single",
  "cat": "法律",
  "case": "可选，案例/材料背景段落（公安情景题、行测资料分析题使用）",
  "q": "题干",
  "options": ["选项A", "选项B", "选项C", "选项D"],
  "answer": ["A"],
  "explain": "解析",
  "source": "依据的法律或条例名称及条款；行测题写“行测·模块（考点）”"
}
```

- `type`：`single` 单选 / `judge` 判断 / `multi` 多选。
- 多选 `answer` ≥ 2 项；判断题 `options` 固定 `["正确","错误"]`，`["A"]`=正确、`["B"]`=错误。
- `cat`：时政 / 法律 / 综合 / 辅警 / 公安情景 / 行测。
- 字段仅限前端已支持的 `id/type/cat/case/q/options/answer/explain/source`，不新增前端不识别的字段；行测子模块名写入 `source` 前缀标注。

## 行测模块（cat = 行测）

对应笔试行测整张试卷，按考场出题顺序拆为五个模块，模块名标注在 `source` 前缀：

| 模块 | 题型范围 | 说明 |
|---|---|---|
| 常识判断 | 单选 | 时政、法律、人文历史、科技生活、地理等常识 |
| 言语理解 | 单选 | 选词填空、片段阅读、语句排序、主旨概括 |
| 数量关系 | 单选 | 工程、行程、利润、和差倍比、排列组合、几何等数学运算 |
| 判断推理 | 单选 | 定义判断、类比推理、逻辑判断；图形推理需配图，暂不入库 |
| 资料分析 | 单选 | 一段材料配 3–5 题，考增长率、比重、倍数、平均数、基期量等；材料写入 `case` 字段逐题复用 |

- 行测题以四选一单选为主；数量关系、资料分析的数字须逐题复核无误后再入库。
- 资料分析材料写入 `case`（前端可渲染的背景框），材料为虚构样例数据时须在 `case` 中标注，正式命题时另行命制。
- 前端仅识别单选/多选/判断三种题型；填空、简答、连线、图形等题型不入库。

## 新增题目流程

1. 在 `questions.json` 末尾追加新题，`id` 避开已占用区间（1–569、1001–1012）。
2. 本地执行 `node scripts/build-bank.js` 校验并刷新 `bank.json`，或等待 Actions 定时自动构建。
3. 提交推送后，刷题网页下次打开（或每小时轮询）即拉到最新题库。

## 本地构建

```bash
node scripts/build-bank.js
```

校验不通过（缺字段、答案越界、多选不足两项等）会报错并退出，不会生成产物。

## 前端拉取地址

- 主地址：`https://cdn.jsdelivr.net/gh/suhekj/jx-fzt-bank@main/bank.json`
- 备用：`https://raw.githubusercontent.com/suhekj/jx-fzt-bank/main/bank.json`

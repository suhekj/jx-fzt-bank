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
  "case": "可选，案例背景段落（公安情景题使用）",
  "q": "题干",
  "options": ["选项A", "选项B", "选项C", "选项D"],
  "answer": ["A"],
  "explain": "解析",
  "source": "依据的法律或条例名称及条款"
}
```

- `type`：`single` 单选 / `judge` 判断 / `multi` 多选。
- 多选 `answer` ≥ 2 项；判断题 `options` 固定 `["正确","错误"]`，`["A"]`=正确、`["B"]`=错误。
- `cat`：时政 / 法律 / 综合 / 辅警 / 公安情景。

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

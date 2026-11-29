# Domain 文件（專案用語與設計決策）

說明 engineering skills 在看程式之前，要怎麼讀這個專案的用語表和設計決策。這個專案是**單一情境（single-context）**。

## 開始看程式之前，先讀這些

- 專案根目錄的 **`GLOSSARY.md`**（專案用語表）
- **`docs/adr/`**：和這次要改的地方有關的設計決策紀錄（ADR）

這些檔案如果還不存在，**直接繼續，不用提**。不要說它們不見了，也不要一開始就建議建立。等用語或決策真的討論定了，`/domain-modeling`（透過 `/grill-with-docs` 或 `/improve-codebase-architecture` 觸發）才會建立它們。GLOSSARY.md 和 ADR 都用繁體中文寫。

## 檔案位置

```
campus_nav/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-xxx.md
│   └── 0002-xxx.md
├── core/
└── ui/
```

注意：`docs/` 同時是 GitHub Pages 的網頁版資料夾，`docs/agents/` 和 `docs/adr/` 只是說明文件，不會影響網頁。

## 使用用語表裡的詞

產出的內容（issue 標題、重構建議、除錯假設、測試名稱）講到專案裡的概念時，要用 `GLOSSARY.md` 定義的詞，不要換成用語表說要避免的同義詞。

需要的概念不在用語表裡，代表兩種可能：你在發明專案不用的說法（要重新考慮），或用語表真的缺了（記下來留給 `/domain-modeling` 補）。

## 和 ADR 衝突時要明說

如果產出的內容和某個 ADR 的決定相反，要明白寫出來，不要默默推翻：

> _和 ADR-0002（坡度花費的算法）相反，但值得重新討論，因為……_

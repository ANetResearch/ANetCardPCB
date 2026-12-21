# incoming

Place an `.epro2` exported from JLCEDA Pro here to hand back local edits for the next revision.

- Name the file after the revision it was edited from, for example `R15-edit-2026-12-22.epro2`.
- Describe the intent of the change in the commit message, for example "Move J2 1 mm to the left".
- The tool chain compares the file semantically with the current revision (`tools/eda/semdiff.py`),
  folds the changes into the placement plan, and regenerates the next revision from
  `original/`. Files in this directory are kept for the record.

在此目录放入从嘉立创EDA专业版导出的 `.epro2`，用于回传本地修改。文件名注明所基于的修订，提交说明写明修改意图。
工具链会做语义比对，把修改并入布局计划，并从 `original/` 重新生成下一修订。

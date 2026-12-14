# 吉他进阶

## 学习与考试

`/guitar-advanced` 提供节奏与拍点、和弦与进行、音阶与指板、弹奏技巧四个模块。用户可从总览继续理论课或练习。练习提交后显示得分依据与解析，更新模块进度。完成 8 节理论与 6 项练习后，`/guitar-advanced/exam` 解锁综合考试。[学习总览](../../../apps/website/components/guitar-advanced/learning-path-overview.tsx) · [课程与题目](../../../apps/website/data/guitar-advanced/) · [评分测试](../../../apps/website/tests/guitar-advanced/grading.test.ts)

考试支持暂存、刷新后继续作答。交卷后根据该次答卷快照生成成绩和错题记录。结果页可查看模块得分与错题，进度页可标记已复习。再次考试后，按新答卷计算同题的复习状态。[考试入口](../../../apps/website/components/guitar-advanced/exam-landing-page.tsx) · [续答与交卷测试](../../../apps/website/tests/guitar-advanced/exam-store.test.ts) · [成绩与复习测试](../../../apps/website/tests/guitar-advanced/results.test.ts)

## 本地记录

当前浏览器通过 `localStorage` 保存进度，读取时可将有效的旧记录迁移到 v4。记录损坏时进入读取保护，保留原数据。写入失败时保留内存中的最新修改，可重试保存。[进度存储](../../../apps/website/stores/guitar-advanced-store.tsx) · [迁移测试](../../../apps/website/tests/guitar-advanced/progress-migration.test.ts) · [读取保护与重试测试](../../../apps/website/tests/guitar-advanced/storage.test.ts)

## 待复核的考试流程

v1 基线仍列有浏览器全流程人工验收项。复核时从干净进度完成前置内容，暂存并刷新续答，提交含错题的答卷。核对结果与答卷、标记复习后刷新，再次考错同题时核对新旧记录。本快照引用仓库中的自动化用例，尚无本轮人工复核结论。[v1 验收范围与历史记录](../../v1/design-baseline/guitar-advanced.md#待核对的产品项) · [现有测试](../../../apps/website/tests/guitar-advanced/)

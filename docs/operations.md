# 运维手册

## 事件：家长收到重复的自动回复
1. **确认去重信息**：检查 WATI Webhook 日志，确认是否出现相同的 `message.id` 重复投递。
2. **重放检查**：在 Supabase 的 `messages` 表里搜索重复的 `wati_message_id`，判断是入站重复还是出站重复。
3. **Edge Function 日志**：查看 `wati-webhook` 的调用日志，确认签名校验是否生效，写入时是否使用了幂等键。
4. **队列 / n8n 递归**：若仅出站重复，检查 n8n 工作流历史，是否因出站 Webhook 回调到同一入口导致循环。
5. **缓解措施**：在 `wati_message_id` 上添加唯一约束并在插入时使用 `on conflict do nothing`，同时将 WATI 重试策略调整为指数退避。

## 准确率提升但转化下降（-15%）
- **可能原因**：回复过于简短、缺少 CTA、预约链接失效、价格信息不匹配、WATI 发送被限流。
- **排查思路**：用 `session_tag` 关联 `messages` 与 `conversions`，按 `ai_version` 运行漏斗查询。
- **重点检查**：
  - 对比 AI 回复中是否包含 CTA，并与转化率关联。
  - 核对 WATI 送达与已读回执。
  - 检查最新的 RAG 文档是否存在过期优惠或错误信息。
  - 在 `analytics_daily` 中对比新旧提示词/模型版本（`ai_success_rate`）做 A/B。

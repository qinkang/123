# 系统架构与运行说明

## A. 多租户 Supabase 设计
- **JWT 声明**：认证钩子会下发 `tenant_id` 与 `role`，`supabase/policies.sql` 中的 RLS 会基于它们限制读写范围。
- **Schema**：`tenants`、`tenant_users`、`contacts`、`conversations`、`messages`、`conversions`（用于转化归因）、`documents/document_chunks`（pgvector），以及用于看板的 `analytics_daily`。
- **隔离**：所有表都带有 `tenant_id`，RLS 确保数据隔离；分析查询按租户聚合，便于统一监控又不互相泄露。

## B. WATI 集成（Edge Functions）
- `edge-functions/wati-webhook/index.ts` 校验 `x-wati-signature`，完成联系人/会话 upsert，写入入站消息，并调用 RAG 函数生成回复。
- WATI 重试通过 `wati_message_id` 实现幂等；可在 `wati_message_id` 上加唯一约束过滤重复。
- `rag-reply` 通过 WATI REST 发送出站消息。

## C. 事件总线与反馈闭环
- 所有 WhatsApp 流量以带标签的 `messages` 记录；转化写入 `conversions`，并结合 `session_tag` 做归因。
- n8n Webhook（`n8n/loopback-feedback.json`）接收外部报名/支付事件写入 `conversions`，为后续按 `ai_version` 做反馈训练。

## D. RAG 编排
- `document_chunks.embedding` 使用 pgvector；`match_document_chunks` 函数按租户做相似度检索。
- `edge-functions/rag-reply` 对入站消息做向量化，检索前 5 个片段，调用 OpenAI，记录回复与置信度，并更新 `analytics_daily`。

## E. 前端（Next.js 14）
- `next-app/app/dashboard/page.tsx` 通过 Supabase Realtime 订阅展示分析数据。
- `next-app/app/conversations/page.tsx` 使用 `postgres_changes` 渠道流式渲染实时消息。
- `next-app/lib/supabaseClient.ts` 配置浏览器端客户端并持久化会话。

## F. DevOps
- `infra/main.tf` 给出 Terraform 草稿，包含 Edge Functions 与环境变量。可配合 GitHub Actions 在合并主分支时执行 `supabase db push` 与 `supabase functions deploy`。

## G. 本地运行步骤
1. 复制 `next-app` 内容到本地 `ai-whatsapp-saas` 项目，执行 `npm install`。
2. 在 `.env.local` 填写 Supabase 的 `NEXT_PUBLIC_SUPABASE_URL` 与 `NEXT_PUBLIC_SUPABASE_ANON_KEY`，然后运行 `npm run dev`。
3. 在 Supabase SQL 控制台依次运行 `supabase/schema.sql` 与 `supabase/policies.sql`。
4. 通过 Supabase CLI 或 Terraform 部署 Edge Functions，并配置 WATI Webhook URL 与 `WATI_WEBHOOK_SECRET`。
5. 导入 n8n 工作流并连接 Supabase 凭证及报名系统来源。

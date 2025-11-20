# AI WhatsApp SaaS（WATI + Supabase + n8n + Next.js）

本仓库提供可运行的入门代码和架构说明，帮助你为游泳学校搭建多租户、RAG 驱动的 WhatsApp 自动化平台。假设你已经在 Supabase 云端创建了 `CaseStudy` 项目，并在本地用 `npx create-next-app ai-whatsapp-saas` 初始化了 Next.js 14 应用。

## 目录
- `supabase/`：SQL 架构、RLS 策略与种子数据。
- `edge-functions/`：Supabase Edge Functions，用于处理 WATI Webhook 与 RAG 回复。
- `next-app/`：可直接覆盖到 Next.js 14（App Router）项目的仪表盘与实时监控页面。
- `n8n/`：示例工作流，演示转化回流与反馈闭环。
- `infra/`：Terraform 草稿，演示基础设施即代码部署。

## 快速开始
1. **应用数据库架构**：运行 `psql "$SUPABASE_DB_URL" -f supabase/schema.sql`，再运行 `psql "$SUPABASE_DB_URL" -f supabase/policies.sql`。
2. **部署 Edge Functions**：在 Supabase CLI 工程中复制 `edge-functions/*`，执行 `supabase functions deploy wati-webhook` 与 `supabase functions deploy rag-reply`。
3. **配置 WATI**：将 WATI Webhook 指向 `https://<your-project>.functions.supabase.co/wati-webhook`，并在环境变量中设置 `WATI_WEBHOOK_SECRET`。
4. **运行 Next.js**：把 `next-app` 文件夹的内容复制到 `ai-whatsapp-saas` 项目根目录，安装依赖后执行 `npm run dev`。
5. **导入 n8n 工作流**：在 n8n 中导入 `n8n/loopback-feedback.json`，并填入凭证。
6. **部署 IaC**：在 `infra/main.tf` 补全密钥后运行 `terraform init && terraform apply`。

每个子目录的文件都包含更详细的说明，请按需查阅。

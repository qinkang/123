import Link from 'next/link'

export default function Home() {
  return (
    <div className="max-w-3xl mx-auto py-16 space-y-6">
      <h1 className="text-3xl font-bold">AI WhatsApp SaaS</h1>
      <p className="text-slate-700">
        This starter pairs Supabase Realtime with WATI webhooks to monitor WhatsApp conversations, RAG answers, and conversions.
      </p>
      <div className="space-x-4">
        <Link className="text-blue-600 underline" href="/dashboard">Dashboard</Link>
        <Link className="text-blue-600 underline" href="/conversations">Live conversations</Link>
      </div>
    </div>
  )
}

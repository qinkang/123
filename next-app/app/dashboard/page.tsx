'use client'

import { useEffect, useState } from 'react'
import { createClient } from '../../lib/supabaseClient'

interface Metrics {
  day: string
  messages_in: number
  messages_out: number
  ai_replies: number
  conversions: number
  ai_success_rate: number | null
}

export default function Dashboard() {
  const supabase = createClient()
  const [rows, setRows] = useState<Metrics[]>([])

  useEffect(() => {
    supabase
      .from('analytics_daily')
      .select('*')
      .order('day', { ascending: false })
      .limit(14)
      .then(({ data }) => setRows(data ?? []))

    const channel = supabase
      .channel('analytics-stream')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'analytics_daily' }, (payload) => {
        setRows((prev) => {
          const filtered = prev.filter((r) => !(r.day === payload.new.day))
          return [payload.new as Metrics, ...filtered].slice(0, 14)
        })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase])

  return (
    <div className="max-w-5xl mx-auto py-12">
      <h1 className="text-2xl font-bold mb-4">WhatsApp 运营表现</h1>
      <table className="w-full text-sm border">
        <thead className="bg-slate-100">
          <tr>
            <th className="p-2 text-left">日期</th>
            <th className="p-2 text-left">入站</th>
            <th className="p-2 text-left">出站</th>
            <th className="p-2 text-left">AI 回复</th>
            <th className="p-2 text-left">转化</th>
            <th className="p-2 text-left">AI 成功率</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.day} className="border-t">
              <td className="p-2">{row.day}</td>
              <td className="p-2">{row.messages_in}</td>
              <td className="p-2">{row.messages_out}</td>
              <td className="p-2">{row.ai_replies}</td>
              <td className="p-2">{row.conversions}</td>
              <td className="p-2">{row.ai_success_rate ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

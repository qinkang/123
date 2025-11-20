import './globals.css'
import type { ReactNode } from 'react'

export const metadata = {
  title: 'AI WhatsApp SaaS',
  description: 'Multi-tenant WATI + Supabase dashboard',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900">
        <main className="min-h-screen">{children}</main>
      </body>
    </html>
  )
}

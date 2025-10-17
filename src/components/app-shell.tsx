"use client"

import { ReactNode } from "react"
import { usePathname } from "next/navigation"
import Sidebar from "@/components/sidebar"

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const isLaunch = pathname?.startsWith("/launch")

  if (isLaunch) {
    return <>{children}</>
  }

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="flex-1">{children}</main>
    </div>
  )
}



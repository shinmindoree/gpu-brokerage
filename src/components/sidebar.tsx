"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import Image from "next/image"
import { ShoppingBag, Server, Settings } from "lucide-react"

interface NavItem {
  label: string
  href: string
  icon: React.ReactNode
}

export default function Sidebar() {
  const pathname = usePathname()

  const items: NavItem[] = [
    { label: "GPU Marketplace", href: "/instances", icon: <ShoppingBag className="w-4 h-4"/> },
    { label: "Running Instances", href: "/running-instances", icon: <Server className="w-4 h-4"/> },
    { label: "Admin", href: "/admin", icon: <Settings className="w-4 h-4"/> },
  ]

  return (
    <aside className="h-screen sticky top-0 border-r bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60 w-56">
      <div className="px-4 py-3 border-b">
        <div className="flex items-center gap-2 font-bold tracking-tight">
          <Image src="/gpufly-logo.png" alt="Logo" width={50} height={50} className="rounded-sm" />
          <span className="text-3xl font-bold tracking-tight">GPUFly</span>
        </div>
      </div>
      <nav className="p-2 space-y-1">
        {items.map((item) => {
          const active = pathname === item.href || pathname?.startsWith(item.href + "/")
          return (
            <Link key={item.href} href={item.href} className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm ${active ? 'bg-blue-50 text-blue-700 font-medium' : 'hover:bg-muted'}`}>
              {item.icon}
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>
    </aside>
  )
}



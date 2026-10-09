import Link from "next/link";

export default function Nav() {
  return (
    <nav className="flex gap-6 border-b border-slate-800 pb-4 mb-8">
      <Link href="/" className="text-slate-300 hover:text-white font-medium">Dashboard</Link>
      <Link href="/seller" className="text-slate-300 hover:text-white font-medium">Seller</Link>
      <Link href="/negotiate" className="text-slate-300 hover:text-white font-medium">Negotiate</Link>
      <Link href="/approvals" className="text-slate-300 hover:text-white font-medium">Approvals</Link>
    </nav>
  );
}
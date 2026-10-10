import Link from "next/link";

export default function Nav() {
  return (
    <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-x-1 gap-y-1 border-b border-slate-800 pb-4">
      <Link href="/" className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-colors duration-200 hover:bg-slate-800/70 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400">
        Dashboard
      </Link>
      <Link href="/seller" className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-colors duration-200 hover:bg-slate-800/70 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400">
        Seller
      </Link>
      <Link href="/negotiate" className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-colors duration-200 hover:bg-slate-800/70 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400">
        Negotiate
      </Link>
      <Link href="/approvals" className="rounded-md px-3 py-2 text-sm font-medium text-slate-300 transition-colors duration-200 hover:bg-slate-800/70 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400">
        Approvals
      </Link>
    </nav>
  );
}
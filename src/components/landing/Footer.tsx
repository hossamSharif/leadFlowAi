export default function Footer() {
  return (
    <footer className="px-4 py-10 border-t border-slate-200">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="font-semibold text-slate-900">LeadFlow AI</span>
        </div>

        <div className="flex items-center gap-6 text-sm text-slate-500">
          <a href="#" className="hover:text-slate-700 transition-colors">Privacy</a>
          <a href="#" className="hover:text-slate-700 transition-colors">Terms</a>
          <a href="#" className="hover:text-slate-700 transition-colors">Contact</a>
        </div>

        <p className="text-sm text-slate-400">
          &copy; {new Date().getFullYear()} LeadFlow AI. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

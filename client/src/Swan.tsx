export function Swan({ portrait = 1, className }: { portrait?: number; className?: string }) {
  const feathers = ['#fffaf0', '#ead9bf', '#65716b', '#d9e2e5'][portrait - 1] ?? '#fffaf0';
  return (
    <svg className={className} viewBox="0 0 240 150" aria-hidden="true" focusable="false">
      <path d="M22 122c42 9 151 12 199 1M48 136c38 5 118 6 157 0" fill="none" stroke="#788f82" strokeWidth="3" strokeLinecap="round" />
      <path d="M35 94c24 7 34-6 51-11 25-8 45 3 62 5 11 1 15-4 13-14-3-12-12-27-9-40 3-15 17-24 31-19 7 3 11 8 12 13l-10 7c-8-6-15-2-13 8 2 12 15 24 19 38 7 24-13 40-40 44-38 5-85-3-116-31Z" fill={feathers} stroke="#344c42" strokeWidth="3" strokeLinejoin="round" />
      <path d="M186 35l10-9 15 9-17 7Z" fill="#b06538" stroke="#344c42" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="185" cy="24" r="2.4" fill="#1c2a29" />
      <path d="M69 100c22 0 37-12 61-8 10 2 18 6 21 10-20 13-50 13-69 8m15-5c13-3 23-6 38-3" fill="none" stroke="#344c42" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

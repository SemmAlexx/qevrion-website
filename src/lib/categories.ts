export const categories = [
  { id: 'ai', name: 'AI & agents', short: 'Intelligence', icon: 'spark', description: 'A new way to think, create, and get things done.', number: '01' },
  { id: 'automation', name: 'Automation', short: 'Momentum', icon: 'workflow', description: 'Less repetition. More room for what matters.', number: '02' },
  { id: 'scrapers', name: 'Web scrapers', short: 'Discovery', icon: 'globe', description: 'Bring the information you need into focus.', number: '03' },
  { id: 'desktop', name: 'Desktop apps', short: 'Your workspace', icon: 'desktop', description: 'Purposeful software, right where you work.', number: '04' },
  { id: 'mobile', name: 'Mobile apps', short: 'In motion', icon: 'mobile', description: 'Useful experiences that move with you.', number: '05' },
  { id: 'saas', name: 'SaaS products', short: 'Connected', icon: 'layers', description: 'Independent products, built for the web.', number: '06' },
  { id: 'developer', name: 'Developer tools', short: 'Possibility', icon: 'code', description: 'Tools for people who build what comes next.', number: '07' },
] as const;

export type CategoryId = (typeof categories)[number]['id'];
export const categoryIds = categories.map((category) => category.id) as [CategoryId, ...CategoryId[]];
export const getCategory = (id: CategoryId) => categories.find((category) => category.id === id)!;

import { z } from 'zod';
import { founders, type Founder } from '@/data/startups';

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Add your name.').max(100),
  email: z.string().trim().email('Add your own valid email address.').max(255),
  education: z.string().trim().max(500),
  companies: z.string().trim().max(500),
  skills: z.string().trim().min(1, 'Add at least one skill.').max(1000),
  interests: z.string().trim().max(1000),
  goal: z.string().trim().min(1, 'Add the opportunity you are looking for.').max(500),
});
export type Profile = z.infer<typeof profileSchema>;
export const emptyProfile: Profile = { name: '', email: '', education: '', companies: '', skills: '', interests: '', goal: '' };
export type Match = { founder: Founder; score: number; reasons: string[]; sharedSchool: boolean; sharedCompany: boolean; topics: string[] };
export type Draft = { founderId: string; subject: string; body: string; status: 'Draft' | 'Test prepared' | 'Test sent' | 'Replied' | 'Closed'; updatedAt: string; notes: string; gmailMessageId?: string | null; gmailThreadId?: string | null };
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const list = (value: string) => value.split(/[,;\n]/).map(normalize).filter(Boolean);

export function rankFounders(profile: Profile, founderList: Founder[] = founders): Match[] {
  const skillText = normalize(profile.skills);
  const interestText = normalize(profile.interests);
  return founderList.map(founder => {
    const sharedSchool = Boolean(founder.education && list(profile.education).includes(normalize(founder.education)));
    const sharedCompany = list(profile.companies).includes(normalize(founder.company));
    const topics = founder.skills.filter(tag => (` ${skillText} `).includes(` ${normalize(tag)} `));
    const sectorInterest = (` ${interestText} `).includes(` ${normalize(founder.sector)} `) || founder.skills.some(tag => (` ${interestText} `).includes(` ${tag} `));
    const reasons = [
      ...(sharedSchool ? [`Same institution: ${founder.education}`] : []),
      ...(sharedCompany ? [`You worked at ${founder.company}`] : []),
      ...(topics.length ? [`Relevant skills: ${topics.join(', ')}`] : []),
      ...(sectorInterest ? [`Your interest in ${founder.sector.toLowerCase()}`] : []),
    ];
    return { founder, sharedSchool, sharedCompany, topics, score: (sharedSchool ? 40 : 0) + (sharedCompany ? 30 : 0) + Math.min(topics.length * 5, 20) + (sectorInterest ? 10 : 0), reasons: reasons.length ? reasons : ['Exploratory contact — no direct overlap found'] };
  }).sort((a, b) => b.score - a.score || a.founder.name.localeCompare(b.founder.name));
}

export function makeDraft(profile: Profile, match: Match): Draft {
  const { founder } = match;
  const connection = match.sharedSchool
    ? `I studied at ${founder.education}, which your public background also lists.`
    : match.sharedCompany
      ? `My background includes work at ${founder.company}.`
      : match.topics.length
        ? `My skills include ${match.topics.join(', ')}, which are relevant to the work at ${founder.company}.`
        : `I am exploring opportunities at ${founder.company}.`;
  return { founderId: founder.id, subject: `${profile.goal} — ${profile.name} × ${founder.company}`, body: `Hi ${founder.name.split(' ')[0]},\n\nI'm ${profile.name}${profile.education ? `, with an education background at ${profile.education}` : ''}. ${connection}\n\n${founder.description} I'd love to learn how I could contribute to your team. I'm looking for ${profile.goal.toLowerCase()}.\n\nWould you be open to a brief conversation, or pointing me to the right person?\n\nBest,\n${profile.name}`, status: 'Draft', updatedAt: new Date().toISOString(), notes: '' };
}

// The only recipient comes from the user's profile, never a founder address.
export function selfTestMailto(profile: Profile, draft: Draft): string {
  const valid = profileSchema.parse(profile);
  if (!draft.subject.trim() || !draft.body.trim()) throw new Error('Add a subject and message first.');
  return `mailto:${encodeURIComponent(valid.email)}?subject=${encodeURIComponent(`[Test] ${draft.subject.slice(0, 300)}`)}&body=${encodeURIComponent(draft.body.slice(0, 5000))}`;
}

export function extractFacts(text: string): Partial<Profile> {
  const lines = text.split(/\n/).map(line => line.trim()).filter(Boolean);
  const skills = ['react', 'typescript', 'javascript', 'python', 'sql', 'engineering', 'product', 'design', 'payments', 'fintech', 'education', 'teaching', 'api', 'finance', 'retail', 'ecommerce'].filter(skill => new RegExp(`\\b${skill}\\b`, 'i').test(text));
  const interests = ['fintech', 'edtech', 'consumer', 'ecommerce', 'payments', 'saas', 'investing', 'trading', 'ai'].filter(topic => new RegExp(`\\b${topic}\\b`, 'i').test(text));
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? '';
  const education = lines.filter(line => /university|institute|college|\biit\b|\biim\b|bachelor|master/i.test(line)).slice(0, 3).join(', ');
  const companies = lines.filter(line => /worked at|intern at|engineer at|experience:|company:/i.test(line)).map(line => line.replace(/^.*?(?:worked at|intern at|engineer at|experience:|company:)\s*/i, '')).slice(0, 3).join(', ');
  return { email, education, companies, skills: skills.join(', '), interests: interests.join(', ') };
}

export function verificationEstimate(founderCount: number, minutesPerFounder = 5, hourlyRate = 250) {
  const hours = founderCount * minutesPerFounder / 60;
  return { hours, labourInr: Math.round(hours * hourlyRate), apiCostInr: 0 };
}
import { describe, expect, it } from 'vitest';
import { founders } from '@/data/startups';
import { emptyProfile, rankFounders, makeDraft, selfTestMailto, verificationEstimate, extractFacts } from './outreach';

const profile = { ...emptyProfile, name: 'Asha Rao', email: 'asha@example.com', education: 'IIT Roorkee', skills: 'engineering, payments, api', interests: 'fintech', goal: 'Engineering internship' };
describe('Assignment rules', () => {
  it('recommends from a sourced pool of startups in India', () => {
    expect(new Set(founders.map(f => f.company)).size).toBe(5);
    expect(founders.every(f => f.country === 'India' && f.source.startsWith('https://'))).toBe(true);
  });
  it('ranks founders using real common background', () => {
    const first = rankFounders(profile)[0];
    expect(first.founder.company).toBe('Razorpay');
    expect(first.score).toBe(65);
    expect(first.sharedSchool).toBe(true);
  });
  it('never claims a shared institution on a partial school match', () => {
    expect(rankFounders({ ...profile, education: 'IIT Delhi' }).every(m => !m.sharedSchool)).toBe(true);
  });
  it('only prepares a test to the user, not a founder', () => {
    const draft = makeDraft(profile, rankFounders(profile)[0]);
    const url = selfTestMailto(profile, draft);
    expect(decodeURIComponent(url.split('?')[0])).toBe('mailto:asha@example.com');
    expect(url).not.toContain('@razorpay.com');
    expect(draft.status).toBe('Draft');
  });
  it('rejects injected recipients in the user email', () => {
    expect(() => selfTestMailto({ ...profile, email: 'asha@example.com?cc=founder@razorpay.com' }, makeDraft(profile, rankFounders(profile)[0]))).toThrow();
  });
  it('uses no paid API and labels labour as a separate estimate for 1,000 founders', () => {
    expect(verificationEstimate(1000)).toEqual({ hours: 1000 * 5 / 60, labourInr: 20833, apiCostInr: 0 });
  });
  it('extracts actual profile facts rather than fabricating them', () => {
    expect(extractFacts('IIT Roorkee\nReact Python engineering\nIntern at Razorpay\nasha@example.com')).toMatchObject({ education: 'IIT Roorkee', companies: 'Razorpay', skills: 'react, python, engineering', email: 'asha@example.com' });
  });
});
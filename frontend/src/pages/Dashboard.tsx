import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { AnimatedLogo } from '@/components/base/animated-logo';
import { apiRequest, apiUpload, ApiError } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';
import { useToast } from '@/hooks/use-toast';
import { founders as fallbackFounders, type Founder } from '@/data/startups';
import domainChecks from '@/data/email-domain-checks.json';
import {
  emptyProfile,
  extractFacts,
  makeDraft,
  profileSchema,
  rankFounders,
  verificationEstimate,
  type Draft,
  type Match,
  type Profile,
} from '@/lib/outreach';
import { readResume } from '@/lib/resume';
import signinBg from '@/assets/auth/signin-bg.jpg';
import {
  Calculator,
  CheckCircle2,
  ExternalLink,
  FileText,
  FileUp,
  Loader2,
  LogOut,
  Mail,
  Menu,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

type SectionId = 'matches' | 'compose' | 'tracker' | 'background' | 'methodology';

const STATUS_OPTIONS: Draft['status'][] = [
  'Draft',
  'Test prepared',
  'Test sent',
  'Replied',
  'Closed',
];

export default function Dashboard() {
  const {
    user,
    gmailAccessToken,
    connectGmail,
    clearGmailToken,
    signOut,
  } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState<SectionId>('matches');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isParsingCv, setIsParsingCv] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSyncingReplies, setIsSyncingReplies] = useState(false);

  const [profile, setProfile] = useState<Profile>({
    ...emptyProfile,
    name: user?.displayName || '',
    email: user?.email || '',
  });
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);
  const [foundersList, setFoundersList] = useState<Founder[]>(fallbackFounders);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [selectedFounderId, setSelectedFounderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState('All');

  // Cost estimator state (for Sourcing & Cost section)
  const [founderCount, setFounderCount] = useState(1000);
  const [minutesPerFounder, setMinutesPerFounder] = useState(5);
  const [hourlyRate, setHourlyRate] = useState(250);

  useEffect(() => {
    if (!user) return;
    let active = true;

    (async () => {
      try {
        const [profileRes, foundersRes, outreachRes] = await Promise.allSettled([
          apiRequest<{ profile: (Profile & { resume_url?: string | null }) | null }>('/api/profile'),
          apiRequest<{ founders: Founder[] }>('/api/founders'),
          apiRequest<{ drafts: Draft[] }>('/api/outreach'),
        ]);

        if (!active) return;

        if (profileRes.status === 'fulfilled' && profileRes.value.profile) {
          const p = profileRes.value.profile;
          const isComplete = Boolean(
            p.resume_url &&
              p.name?.trim() &&
              p.email?.trim() &&
              p.skills?.trim() &&
              p.goal?.trim()
          );

          if (!isComplete) {
            navigate('/upload-resume', { replace: true });
            return;
          }

          setProfile({
            name: p.name || user.displayName || '',
            email: p.email || user.email || '',
            education: p.education || '',
            companies: p.companies || '',
            skills: p.skills || '',
            interests: p.interests || '',
            goal: p.goal || '',
          });
          setResumeUrl(p.resume_url || null);
        } else {
          navigate('/upload-resume', { replace: true });
          return;
        }

        if (
          foundersRes.status === 'fulfilled' &&
          Array.isArray(foundersRes.value.founders) &&
          foundersRes.value.founders.length > 0
        ) {
          setFoundersList(foundersRes.value.founders);
        }

        if (outreachRes.status === 'fulfilled' && Array.isArray(outreachRes.value.drafts)) {
          const map: Record<string, Draft> = {};
          outreachRes.value.drafts.forEach((d) => {
            map[d.founderId] = d;
          });
          setDrafts(map);
        }
      } catch (err) {
        console.error('Failed to load workspace:', err);
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user, navigate]);

  const matches = useMemo(
    () => rankFounders(profile, foundersList),
    [profile, foundersList]
  );

  const sectors = useMemo(() => {
    const unique = Array.from(new Set(foundersList.map((f) => f.sector)));
    return ['All', ...unique];
  }, [foundersList]);

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      const matchesSector =
        sectorFilter === 'All' || m.founder.sector === sectorFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        m.founder.name.toLowerCase().includes(q) ||
        m.founder.company.toLowerCase().includes(q) ||
        m.founder.role.toLowerCase().includes(q) ||
        m.founder.skills.some((s) => s.toLowerCase().includes(q));
      return matchesSector && matchesQuery;
    });
  }, [matches, sectorFilter, searchQuery]);

  const selectedMatch: Match | null = useMemo(() => {
    if (!selectedFounderId) return matches[0] ?? null;
    return matches.find((m) => m.founder.id === selectedFounderId) ?? matches[0] ?? null;
  }, [matches, selectedFounderId]);

  const activeDraft: Draft | null = useMemo(() => {
    if (!selectedMatch) return null;
    const existing = drafts[selectedMatch.founder.id];
    if (existing) return existing;
    return makeDraft(
      {
        ...profile,
        name: profile.name || user?.displayName || 'Your Name',
        goal: profile.goal || 'a product / engineering role',
      },
      selectedMatch
    );
  }, [selectedMatch, drafts, profile, user]);

  const costEstimate = useMemo(
    () => verificationEstimate(founderCount, minutesPerFounder, hourlyRate),
    [founderCount, minutesPerFounder, hourlyRate]
  );

  const trackedList = useMemo(
    () =>
      Object.values(drafts).sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      ),
    [drafts]
  );

  const handleCvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsingCv(true);
    try {
      const text = await readResume(file);
      const facts = extractFacts(text);
      setProfile((prev) => ({
        ...prev,
        email: prev.email || facts.email || '',
        education: facts.education || prev.education,
        companies: facts.companies || prev.companies,
        skills: facts.skills || prev.skills,
        interests: facts.interests || prev.interests,
      }));
      if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
        const formData = new FormData();
        formData.append('file', file);
        const uploadRes = await apiUpload<{ resumeUrl: string }>(
          '/api/profile/upload-resume',
          formData
        );
        setResumeUrl(uploadRes.resumeUrl);
      }

      trackEvent('cv_uploaded');
      toast({
        title: 'CV updated',
        description: 'Extracted education, companies, and skills from your CV.',
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not read CV',
        description: err instanceof Error ? err.message : 'Please upload a valid PDF.',
      });
    } finally {
      setIsParsingCv(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = profileSchema.safeParse(profile);
    if (!parsed.success) {
      toast({
        variant: 'destructive',
        title: 'Check your profile',
        description: parsed.error.errors[0]?.message || 'Please complete required fields.',
      });
      return;
    }

    setIsSavingProfile(true);
    try {
      await apiRequest('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ ...parsed.data, resume_url: resumeUrl }),
      });
      trackEvent('profile_saved');
      toast({
        title: 'Background saved',
        description: 'Founders are now ranked by what you have in common.',
      });
      setActiveSection('matches');
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not save profile.',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSelectFounder = (founderId: string) => {
    setSelectedFounderId(founderId);
    setActiveSection('compose');
    setIsMobileSidebarOpen(false);
  };

  const updateLocalDraft = (founderId: string, patch: Partial<Draft>) => {
    if (!selectedMatch) return;
    setDrafts((prev) => {
      const base =
        prev[founderId] ||
        makeDraft(
          {
            ...profile,
            name: profile.name || user?.displayName || 'Your Name',
            goal: profile.goal || 'a product / engineering role',
          },
          selectedMatch
        );
      return {
        ...prev,
        [founderId]: {
          ...base,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  };

  const persistDraft = async (draftToSave: Draft) => {
    setIsSavingDraft(true);
    try {
      const res = await apiRequest<{ draft: Draft }>(
        `/api/outreach/${draftToSave.founderId}`,
        {
          method: 'PUT',
          body: JSON.stringify(draftToSave),
        }
      );
      setDrafts((prev) => ({ ...prev, [res.draft.founderId]: res.draft }));
      toast({
        title: 'Outreach saved',
        description: `Saved draft (${res.draft.status}) to your tracker.`,
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not save draft.',
      });
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleSendViaGmail = async () => {
    if (!activeDraft) return;

    const recipientEmail = (profile.email || user?.email || '').trim();
    if (!recipientEmail) {
      toast({
        variant: 'destructive',
        title: 'Email missing',
        description: 'Add your email in Background so we can send a test email via Gmail.',
      });
      return;
    }

    setIsSavingDraft(true);
    try {
      let token = gmailAccessToken;
      if (!token) {
        const { token: freshToken, error } = await connectGmail();
        if (error || !freshToken) {
          throw error || new Error('Gmail authorization is required to send automatically.');
        }
        token = freshToken;
      }

      const sendWithToken = (accessToken: string) =>
        apiRequest<{ sent: boolean; mode: string; messageId?: string; draft: Draft }>(
          `/api/outreach/${activeDraft.founderId}/send`,
          {
            method: 'POST',
            body: JSON.stringify({
              subject: `[Test] ${activeDraft.subject}`,
              body: activeDraft.body,
              notes: activeDraft.notes,
              recipientEmail,
              gmailAccessToken: accessToken,
            }),
          }
        );

      let res;
      try {
        res = await sendWithToken(token);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearGmailToken();
          const { token: freshToken, error } = await connectGmail();
          if (error || !freshToken) {
            throw error || new Error('Please authorize Gmail access to send emails.');
          }
          res = await sendWithToken(freshToken);
        } else {
          throw err;
        }
      }

      setDrafts((prev) => ({ ...prev, [res.draft.founderId]: res.draft }));
      trackEvent('email_sent', {
        founder_id: activeDraft.founderId,
        company: selectedMatch?.founder.company || '',
        method: 'gmail',
      });
      toast({
        title: 'Sent automatically via Gmail!',
        description: `Dispatched test email to ${recipientEmail} on your behalf.`,
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Gmail send failed',
        description:
          err instanceof Error
            ? err.message
            : 'Could not send email via Gmail. Please try again.',
      });
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleUpdateTrackedStatus = async (
    draft: Draft,
    status: Draft['status'],
    notes?: string
  ) => {
    const updated: Draft = {
      ...draft,
      status,
      notes: notes !== undefined ? notes : draft.notes,
      updatedAt: new Date().toISOString(),
    };
    setDrafts((prev) => ({ ...prev, [draft.founderId]: updated }));
    try {
      await apiRequest(`/api/outreach/${draft.founderId}`, {
        method: 'PUT',
        body: JSON.stringify(updated),
      });
      trackEvent('outreach_status_updated', {
        founder_id: draft.founderId,
        status,
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Could not update tracker.',
      });
    }
  };

  const handleDeleteDraft = async (founderId: string) => {
    try {
      await apiRequest(`/api/outreach/${founderId}`, { method: 'DELETE' });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[founderId];
        return next;
      });
      toast({ title: 'Removed from tracker' });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not delete entry.',
      });
    }
  };

  const handleSyncReplies = async () => {
    setIsSyncingReplies(true);
    try {
      let token = gmailAccessToken;
      if (!token) {
        const { token: freshToken, error } = await connectGmail();
        if (error || !freshToken) {
          throw error || new Error('Gmail authorization is required to check replies.');
        }
        token = freshToken;
      }

      const syncWithToken = (accessToken: string) =>
        apiRequest<{ checked: number; updated: number; updatedDrafts: Draft[] }>(
          '/api/outreach/sync-replies',
          {
            method: 'POST',
            body: JSON.stringify({ gmailAccessToken: accessToken }),
          }
        );

      let res;
      try {
        res = await syncWithToken(token);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearGmailToken();
          const { token: freshToken, error } = await connectGmail();
          if (error || !freshToken) {
            throw error || new Error('Please authorize Gmail access to check replies.');
          }
          res = await syncWithToken(freshToken);
        } else {
          throw err;
        }
      }

      if (res.updatedDrafts?.length) {
        setDrafts((prev) => {
          const next = { ...prev };
          res.updatedDrafts.forEach((d) => {
            next[d.founderId] = d;
          });
          return next;
        });
      }

      trackEvent('replies_synced', {
        checked: res.checked,
        updated: res.updated,
      });

      toast({
        title: 'Gmail replies checked',
        description:
          res.updated > 0
            ? `Found ${res.updated} new ${res.updated === 1 ? 'reply' : 'replies'} across ${res.checked} tracked threads.`
            : `Checked ${res.checked} tracked ${res.checked === 1 ? 'thread' : 'threads'} — no new replies yet.`,
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Reply sync failed',
        description:
          err instanceof Error ? err.message : 'Could not check Gmail replies.',
      });
    } finally {
      setIsSyncingReplies(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading your outreach workspace...</p>
        </div>
      </div>
    );
  }

  const navItems: {
    id: SectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'matches', label: 'Find People', icon: Users, badge: filteredMatches.length },
    { id: 'compose', label: 'Profile & Email', icon: Mail },
    { id: 'tracker', label: 'Track Outreach', icon: UserCheck, badge: trackedList.length },
    { id: 'background', label: 'My Background', icon: Sparkles },
    { id: 'methodology', label: 'Sourcing & Cost', icon: Calculator },
  ];

  const sectionMeta: Record<SectionId, { title: string; subtitle: string }> = {
    matches: {
      title: 'Find Indian Startup Founders',
      subtitle: 'Ranked by shared institution, past companies, skills, and sector interests.',
    },
    compose: {
      title: 'Founder Profile & Cold Email',
      subtitle: 'Review the founder’s background and send a personalized test email via Gmail.',
    },
    tracker: {
      title: 'Outreach Tracker',
      subtitle: 'Track sent emails, sync Gmail replies automatically, and log next steps.',
    },
    background: {
      title: 'Your Background',
      subtitle: 'Keep your profile details and Cloudinary PDF resume up to date.',
    },
    methodology: {
      title: 'Sourcing, Verification & Cost',
      subtitle: 'How Indian startups are sourced, how emails are verified, and cost per 1,000 founders.',
    },
  };

  const sentCount = trackedList.filter((d) => d.status === 'Test sent' || d.status === 'Replied').length;
  const repliedCount = trackedList.filter((d) => d.status === 'Replied').length;

  const SidebarContent = () => (
    <div className="flex flex-col h-full justify-between p-5">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 no-underline">
            <AnimatedLogo />
            <div className="flex flex-col">
              <span className="font-bold text-lg font-display leading-tight text-foreground">
                Hello Founder
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                India Startups
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-full hover:bg-muted"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            Workspace
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setIsMobileSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-full text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-foreground text-background shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                      isActive
                        ? 'bg-background/20 text-background'
                        : 'bg-muted text-foreground'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Overview Stats inside Sidebar */}
        <div className="rounded-[24px] border border-[#f1f1f1] bg-[#fafafa] p-4 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Overview
          </p>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-2xl bg-white border border-[#f1f1f1] p-2.5">
              <p className="text-lg font-bold font-display">{foundersList.length}</p>
              <p className="text-[11px] text-muted-foreground">Founders</p>
            </div>
            <div className="rounded-2xl bg-white border border-[#f1f1f1] p-2.5">
              <p className="text-lg font-bold font-display">{sentCount}</p>
              <p className="text-[11px] text-muted-foreground">Sent</p>
            </div>
            <div className="rounded-2xl bg-white border border-[#f1f1f1] p-2.5">
              <p className="text-lg font-bold font-display">{trackedList.length}</p>
              <p className="text-[11px] text-muted-foreground">Tracked</p>
            </div>
            <div className="rounded-2xl bg-white border border-[#f1f1f1] p-2.5">
              <p className="text-lg font-bold font-display">{repliedCount}</p>
              <p className="text-[11px] text-muted-foreground">Replied</p>
            </div>
          </div>

          {resumeUrl && (
            <a
              href={resumeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-full bg-white border border-[#f1f1f1] px-3.5 py-2 text-xs font-medium text-foreground hover:border-primary/40 transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                <span className="truncate">Resume PDF</span>
              </span>
              <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0" />
            </a>
          )}
        </div>
      </div>

      {/* User & Sign Out */}
      <div className="pt-4 border-t border-[#f1f1f1] space-y-3">
        <div className="flex items-center gap-3 px-1">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'User'}
              className="w-9 h-9 rounded-full border border-border shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0">
              {(profile.name || user?.email || 'U')[0]?.toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">
              {profile.name || user?.displayName || 'Founder Seeker'}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {profile.email || user?.email}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={signOut}
          className="w-full rounded-full justify-center"
        >
          <LogOut className="h-4 w-4 mr-2" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#fafafa] flex">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-[290px] shrink-0 bg-white border-r border-[#f1f1f1] sticky top-0 h-screen overflow-y-auto">
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[290px] max-w-[85vw] bg-white h-full overflow-y-auto shadow-2xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Mobile Bar */}
        <header className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#f1f1f1] px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="p-2 rounded-full hover:bg-muted"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <AnimatedLogo />
            <span className="font-bold font-display">Hello Founder</span>
          </div>
          <Badge variant="secondary">{navItems.find((n) => n.id === activeSection)?.label}</Badge>
        </header>

        <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-[1200px] w-full mx-auto space-y-6">
          {/* Gradient Header Banner matching website design */}
          <div
            className="rounded-[30px] p-6 sm:p-8 bg-cover bg-center border border-[#f1f1f1]"
            style={{ backgroundImage: `url(${signinBg})` }}
          >
            <div className="bg-white/90 backdrop-blur-sm rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold font-display text-foreground">
                  {sectionMeta[activeSection].title}
                </h1>
                <p className="text-muted-foreground text-sm sm:text-base mt-1">
                  {sectionMeta[activeSection].subtitle}
                </p>
              </div>
              {activeSection === 'tracker' && (
                <Button
                  type="button"
                  variant="invofy"
                  size="invofy"
                  disabled={isSyncingReplies}
                  onClick={handleSyncReplies}
                  className="shrink-0"
                >
                  {isSyncingReplies ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  Check Replies (Gmail)
                </Button>
              )}
            </div>
          </div>

          {/* SECTION 1: FIND PEOPLE */}
          {activeSection === 'matches' && (
            <div className="space-y-5">
              <div className="bg-white rounded-[30px] border border-[#f1f1f1] p-4 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 absolute left-4 top-3.5 text-muted-foreground" />
                  <Input
                    className="pl-10 h-11 rounded-full border-border bg-[#fafafa]"
                    placeholder="Search founders, companies, roles, or skills..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <Select value={sectorFilter} onValueChange={setSectorFilter}>
                  <SelectTrigger className="w-full sm:w-[190px] h-11 rounded-full bg-[#fafafa]">
                    <SelectValue placeholder="Sector" />
                  </SelectTrigger>
                  <SelectContent>
                    {sectors.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredMatches.map((match) => {
                  const { founder, score, reasons } = match;
                  const existingDraft = drafts[founder.id];
                  return (
                    <div
                      key={founder.id}
                      className="bg-white rounded-[30px] border border-[#f1f1f1] p-6 flex flex-col justify-between gap-5 hover:border-primary/40 transition-colors"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-lg font-bold font-display text-foreground">
                              {founder.name}
                            </h3>
                            <p className="text-sm text-muted-foreground">
                              {founder.role} · {founder.company}
                            </p>
                          </div>
                          <Badge variant={score > 0 ? 'default' : 'secondary'} className="rounded-full">
                            {score} pts
                          </Badge>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="outline" className="rounded-full">
                            {founder.sector}
                          </Badge>
                          <Badge variant="outline" className="rounded-full">
                            {founder.domain}
                          </Badge>
                          {existingDraft && (
                            <Badge variant="secondary" className="rounded-full">
                              {existingDraft.status}
                            </Badge>
                          )}
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Why relevant
                          </p>
                          <ul className="text-sm space-y-1.5">
                            {reasons.map((reason, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                                <span className="text-foreground/90">{reason}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <Button
                        variant="invofy"
                        size="invofy"
                        className="w-full"
                        onClick={() => handleSelectFounder(founder.id)}
                      >
                        <Mail className="h-4 w-4 mr-2" />
                        View Profile &amp; Draft
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 2: PROFILE & EMAIL */}
          {activeSection === 'compose' && (
            selectedMatch && activeDraft ? (
              <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
                {/* Founder Profile Card */}
                <div className="xl:col-span-2 bg-white rounded-[30px] border border-[#f1f1f1] p-6 sm:p-8 space-y-5 h-fit">
                  <div className="flex items-center justify-between">
                    <Badge className="rounded-full">{selectedMatch.founder.sector}</Badge>
                    <Badge variant="secondary" className="rounded-full">
                      {selectedMatch.score} match pts
                    </Badge>
                  </div>

                  <div>
                    <h2 className="text-2xl font-bold font-display">
                      {selectedMatch.founder.name}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      {selectedMatch.founder.role} at {selectedMatch.founder.company} ({selectedMatch.founder.country})
                    </p>
                  </div>

                  <div className="space-y-4 text-sm">
                    <div>
                      <p className="font-semibold text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                        About {selectedMatch.founder.company}
                      </p>
                      <p>{selectedMatch.founder.description}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                        Experience
                      </p>
                      <p>{selectedMatch.founder.experience}</p>
                    </div>
                    {selectedMatch.founder.education && (
                      <div>
                        <p className="font-semibold text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                          Education
                        </p>
                        <p>{selectedMatch.founder.education}</p>
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                        Skills &amp; Focus
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedMatch.founder.skills.map((skill) => (
                          <Badge key={skill} variant="outline" className="rounded-full">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
                        What you have in common
                      </p>
                      <ul className="list-disc pl-4 space-y-1">
                        {selectedMatch.reasons.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                    {selectedMatch.founder.source && (
                      <a
                        href={selectedMatch.founder.source}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium pt-1"
                      >
                        Verified public source
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Email Editor Card */}
                <div className="xl:col-span-3 bg-white rounded-[30px] border border-[#f1f1f1] p-6 sm:p-8 space-y-5">
                  <div>
                    <h2 className="text-xl font-bold font-display flex items-center gap-2">
                      <Mail className="h-5 w-5 text-primary" />
                      Review &amp; Send via Gmail
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Personalized from your shared background. Assignment test sends go to your email ({profile.email || user?.email}).
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>Switch Founder</Label>
                    <Select
                      value={selectedMatch.founder.id}
                      onValueChange={setSelectedFounderId}
                    >
                      <SelectTrigger className="h-12 rounded-full bg-[#fafafa]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {matches.map((m) => (
                          <SelectItem key={m.founder.id} value={m.founder.id}>
                            {m.founder.name} — {m.founder.company} ({m.score} pts)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject</Label>
                    <Input
                      id="subject"
                      value={activeDraft.subject}
                      onChange={(e) =>
                        updateLocalDraft(selectedMatch.founder.id, {
                          subject: e.target.value,
                        })
                      }
                      className="h-12 rounded-full bg-[#fafafa] px-5"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="body">Message</Label>
                    <Textarea
                      id="body"
                      rows={10}
                      value={activeDraft.body}
                      onChange={(e) =>
                        updateLocalDraft(selectedMatch.founder.id, {
                          body: e.target.value,
                        })
                      }
                      className="rounded-[24px] bg-[#fafafa] p-4"
                    />
                  </div>

                  <div className="flex flex-wrap gap-3 justify-end pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      onClick={() =>
                        updateLocalDraft(
                          selectedMatch.founder.id,
                          makeDraft(profile, selectedMatch)
                        )
                      }
                    >
                      Regenerate Draft
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      className="rounded-full"
                      disabled={isSavingDraft}
                      onClick={() => persistDraft(activeDraft)}
                    >
                      {isSavingDraft ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4 mr-2" />
                      )}
                      Save Draft
                    </Button>
                    <Button
                      type="button"
                      variant="invofy"
                      size="invofy"
                      disabled={isSavingDraft}
                      onClick={handleSendViaGmail}
                    >
                      {isSavingDraft ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4 mr-2" />
                      )}
                      Send via Gmail (Test)
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-[30px] border border-[#f1f1f1] p-12 text-center text-muted-foreground">
                Select a founder in Find People to view their profile and draft an email.
              </div>
            )
          )}

          {/* SECTION 3: TRACK OUTREACH */}
          {activeSection === 'tracker' && (
            <div className="bg-white rounded-[30px] border border-[#f1f1f1] p-6 sm:p-8">
              {trackedList.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <Users className="h-10 w-10 mx-auto text-muted-foreground" />
                  <p className="text-muted-foreground">
                    No outreach drafts yet. Pick a founder in &ldquo;Find People&rdquo; to draft and test-send your first email.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {trackedList.map((draft) => {
                    const founder = foundersList.find((f) => f.id === draft.founderId);
                    return (
                      <div
                        key={draft.founderId}
                        className="rounded-[24px] border border-[#f1f1f1] bg-[#fafafa] p-5 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-bold font-display text-lg">
                                {founder ? `${founder.name} — ${founder.company}` : draft.founderId}
                              </h3>
                              {draft.gmailThreadId && (
                                <Badge variant="outline" className="rounded-full text-[11px] bg-white">
                                  Gmail Thread Tracked
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground">{draft.subject}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Select
                              value={draft.status}
                              onValueChange={(val) =>
                                handleUpdateTrackedStatus(draft, val as Draft['status'])
                              }
                            >
                              <SelectTrigger className="w-[160px] rounded-full bg-white">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {STATUS_OPTIONS.map((st) => (
                                  <SelectItem key={st} value={st}>
                                    {st}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              variant="outline"
                              size="sm"
                              className="rounded-full bg-white"
                              onClick={() => handleSelectFounder(draft.founderId)}
                            >
                              Open
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteDraft(draft.founderId)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
                          <Input
                            placeholder="Notes: e.g. Test email received cleanly, follow up next week..."
                            value={draft.notes}
                            className="rounded-full bg-white px-4"
                            onChange={(e) =>
                              handleUpdateTrackedStatus(
                                draft,
                                draft.status,
                                e.target.value
                              )
                            }
                          />
                          <span className="text-xs text-muted-foreground whitespace-nowrap">
                            Updated {new Date(draft.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SECTION 4: MY BACKGROUND */}
          {activeSection === 'background' && (
            <div className="bg-white rounded-[30px] border border-[#f1f1f1] p-6 sm:p-8">
              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div className="rounded-[24px] border border-dashed border-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#fafafa]">
                  <div>
                    <p className="font-semibold text-sm">Replace PDF Resume (Cloudinary)</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Uploading a new PDF updates your saved resume and re-extracts background fields.
                    </p>
                    {resumeUrl && (
                      <a
                        href={resumeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary font-medium hover:underline mt-1.5"
                      >
                        View saved PDF resume
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <label className="cursor-pointer shrink-0">
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={handleCvUpload}
                      disabled={isParsingCv}
                    />
                    <span className="inline-flex items-center gap-2 rounded-full bg-foreground text-background px-5 py-2.5 text-sm font-medium hover:opacity-90">
                      {isParsingCv ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <FileUp className="h-4 w-4" />
                      )}
                      {isParsingCv ? 'Uploading...' : 'Upload New PDF'}
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name *</Label>
                    <Input
                      id="name"
                      value={profile.name}
                      onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                      className="h-12 rounded-full bg-[#fafafa] px-5"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Your Email (for Gmail test sends) *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      className="h-12 rounded-full bg-[#fafafa] px-5"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="education">Education</Label>
                    <Input
                      id="education"
                      value={profile.education}
                      onChange={(e) => setProfile({ ...profile, education: e.target.value })}
                      className="h-12 rounded-full bg-[#fafafa] px-5"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companies">Past Companies</Label>
                    <Input
                      id="companies"
                      value={profile.companies}
                      onChange={(e) => setProfile({ ...profile, companies: e.target.value })}
                      className="h-12 rounded-full bg-[#fafafa] px-5"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="skills">Skills (comma-separated) *</Label>
                    <Input
                      id="skills"
                      value={profile.skills}
                      onChange={(e) => setProfile({ ...profile, skills: e.target.value })}
                      className="h-12 rounded-full bg-[#fafafa] px-5"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="interests">Interests / Sectors</Label>
                    <Input
                      id="interests"
                      value={profile.interests}
                      onChange={(e) => setProfile({ ...profile, interests: e.target.value })}
                      className="h-12 rounded-full bg-[#fafafa] px-5"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="goal">What opportunity are you looking for? *</Label>
                  <Input
                    id="goal"
                    value={profile.goal}
                    onChange={(e) => setProfile({ ...profile, goal: e.target.value })}
                    className="h-12 rounded-full bg-[#fafafa] px-5"
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" variant="invofy" size="invofy" disabled={isSavingProfile}>
                    {isSavingProfile ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Save &amp; Rank Founders
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* SECTION 5: SOURCING & COST */}
          {activeSection === 'methodology' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-[30px] border border-[#f1f1f1] p-6 sm:p-8 space-y-3 text-sm">
                  <h2 className="text-xl font-bold font-display">
                    How We Source &amp; Find Founder Emails
                  </h2>
                  <p>
                    <strong>1. Startup &amp; Founder Sourcing:</strong> Curated directly from official company leadership pages (<code>zerodha.com/about</code>, <code>pw.live/about-us</code>, <code>lenskart.com/corporate/about</code>) and Y Combinator company directories, stored in Supabase (<code>public.founders</code>).
                  </p>
                  <p>
                    <strong>2. Email Pattern Discovery:</strong> Using each startup&apos;s verified domain, generate candidate addresses (<code>first@domain</code>, <code>first.last@domain</code>, <code>f.last@domain</code>) and cross-check public press/investor pages.
                  </p>
                  <p>
                    <strong>3. Verification Pipeline (Without Spamming):</strong>
                  </p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Syntax &amp; disposable domain filter (free, local).</li>
                    <li>DNS MX record lookup to confirm the domain accepts mail (free, Node <code>dns.resolveMx</code>).</li>
                    <li>SMTP handshake (<code>EHLO</code> → <code>MAIL FROM</code> → <code>RCPT TO</code>) + catch-all detection before sending any message.</li>
                  </ul>
                </div>

                <div className="bg-white rounded-[30px] border border-[#f1f1f1] p-6 sm:p-8 space-y-4">
                  <h2 className="text-xl font-bold font-display">
                    Cost Calculator per 1,000 Founders
                  </h2>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Founders</Label>
                      <Input
                        type="number"
                        value={founderCount}
                        onChange={(e) => setFounderCount(Number(e.target.value) || 0)}
                        className="rounded-full bg-[#fafafa]"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Mins / Founder</Label>
                      <Input
                        type="number"
                        value={minutesPerFounder}
                        onChange={(e) => setMinutesPerFounder(Number(e.target.value) || 0)}
                        className="rounded-full bg-[#fafafa]"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Rate (INR/hr)</Label>
                      <Input
                        type="number"
                        value={hourlyRate}
                        onChange={(e) => setHourlyRate(Number(e.target.value) || 0)}
                        className="rounded-full bg-[#fafafa]"
                      />
                    </div>
                  </div>
                  <div className="rounded-[20px] bg-[#fafafa] border border-[#f1f1f1] p-4 space-y-1.5 text-sm">
                    <p>
                      <strong>Estimated Research Time:</strong> {costEstimate.hours.toFixed(1)} hours
                    </p>
                    <p>
                      <strong>DIY Labour Cost:</strong> ₹{costEstimate.labourInr.toLocaleString('en-IN')}
                    </p>
                    <p>
                      <strong>DNS MX + SMTP Verification API Cost:</strong> ₹{costEstimate.apiCostInr} (free via Node DNS/SMTP; commercial bulk verifiers run ~$5–$8 / ₹420–₹680 per 1,000 checks)
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-[30px] border border-[#f1f1f1] p-6 sm:p-8 space-y-4">
                <div>
                  <h2 className="text-xl font-bold font-display">
                    Sample Domain Verification Log
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Recorded checks from <code>src/data/email-domain-checks.json</code>
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {domainChecks.map((check) => (
                    <div
                      key={check.domain}
                      className="rounded-[20px] border border-[#f1f1f1] bg-[#fafafa] p-4 text-sm"
                    >
                      <p className="font-semibold">{check.domain}</p>
                      <p className="text-xs text-muted-foreground">
                        Checked: {check.checkedAt}
                      </p>
                      <p className="text-xs mt-1">{check.status}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

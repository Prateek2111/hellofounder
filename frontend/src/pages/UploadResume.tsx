import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { AnimatedLogo } from '@/components/base/animated-logo';
import { apiRequest, apiUpload } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';
import { useToast } from '@/hooks/use-toast';
import {
  emptyProfile,
  extractFacts,
  profileSchema,
  type Profile,
} from '@/lib/outreach';
import { readResume } from '@/lib/resume';
import signinBg from '@/assets/auth/signin-bg.jpg';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  FileUp,
  Loader2,
  LogOut,
  Sparkles,
} from 'lucide-react';

interface StoredProfile extends Profile {
  resume_url?: string | null;
}

export default function UploadResume() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [profile, setProfile] = useState<Profile>({
    ...emptyProfile,
    name: user?.displayName || '',
    email: user?.email || '',
  });
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isSetupComplete, setIsSetupComplete] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;

    apiRequest<{ profile: StoredProfile | null }>('/api/profile')
      .then((res) => {
        if (!active) return;
        if (res.profile) {
          const p = res.profile;
          const loaded: Profile = {
            name: p.name || user.displayName || '',
            email: p.email || user.email || '',
            education: p.education || '',
            companies: p.companies || '',
            skills: p.skills || '',
            interests: p.interests || '',
            goal: p.goal || '',
          };
          setProfile(loaded);

          if (p.resume_url) {
            setResumeUrl(p.resume_url);
            const complete = Boolean(
              loaded.name.trim() &&
                loaded.email.trim() &&
                loaded.skills.trim() &&
                loaded.goal.trim()
            );
            setIsSetupComplete(complete);
          }
        }
      })
      .catch((err) => {
        console.warn('Could not load existing profile:', err);
      })
      .finally(() => {
        if (active) setIsLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const processPdfFile = async (file: File) => {
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      toast({
        variant: 'destructive',
        title: 'PDF required',
        description: 'Only PDF resumes (.pdf) are allowed.',
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        variant: 'destructive',
        title: 'File too large',
        description: 'Please choose a PDF smaller than 5 MB.',
      });
      return;
    }

    setIsUploading(true);
    setUploadedFileName(file.name);

    try {
      // 1. Parse PDF locally to auto-extract education, companies, skills, and interests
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

      // 2. Upload PDF to Cloudinary via backend
      const formData = new FormData();
      formData.append('file', file);
      const uploadRes = await apiUpload<{ resumeUrl: string }>(
        '/api/profile/upload-resume',
        formData
      );
      setResumeUrl(uploadRes.resumeUrl);

      trackEvent('cv_uploaded', { format: 'pdf', storage: 'cloudinary' });
      toast({
        title: 'Resume uploaded!',
        description: 'Auto-filled your background from the PDF. Complete Step 2 to continue.',
      });
      setStep(2);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Resume upload failed',
        description:
          err instanceof Error
            ? err.message
            : 'Could not upload PDF resume to Cloudinary.',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processPdfFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processPdfFile(file);
    }
  };

  const handleSaveAndContinue = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!resumeUrl) {
      toast({
        variant: 'destructive',
        title: 'Resume required',
        description: 'Please upload your PDF resume in Step 1 first.',
      });
      setStep(1);
      return;
    }

    const parsed = profileSchema.safeParse(profile);
    if (!parsed.success) {
      toast({
        variant: 'destructive',
        title: 'Complete required fields',
        description:
          parsed.error.errors[0]?.message || 'Please fill in your name, email, skills, and goal.',
      });
      return;
    }

    setIsSaving(true);
    try {
      await apiRequest('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          ...parsed.data,
          resume_url: resumeUrl,
        }),
      });
      setIsSetupComplete(true);
      trackEvent('profile_saved');
      toast({
        title: 'Profile setup complete!',
        description: 'Redirecting to your Indian startup outreach dashboard...',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Could not save your profile.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoadingProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header matching website style */}
      <header className="px-5 md:px-10 pt-6 pb-2">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2 no-underline">
            <AnimatedLogo />
            <span className="text-foreground text-xl sm:text-[1.5rem] font-bold font-display leading-[1.2]">
              Hello Founder
            </span>
          </Link>

          <div className="flex items-center gap-3">
            {user?.photoURL && (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                className="w-8 h-8 rounded-full border border-border hidden sm:block"
              />
            )}
            {isSetupComplete && (
              <Button variant="ghost" size="sm" asChild>
                <Link to="/dashboard">Dashboard</Link>
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-5 md:px-10 py-6">
        <div className="w-full max-w-[1440px] rounded-[48px] md:rounded-[64px] overflow-hidden">
          <div
            className="w-full p-5 sm:p-10 md:p-16 lg:p-20 bg-cover bg-center"
            style={{ backgroundImage: `url(${signinBg})` }}
          >
            <div className="bg-white rounded-[30px] p-6 sm:p-8 md:p-12 w-full max-w-[780px] mx-auto shadow-xl">
              {/* Step Indicator */}
              <div className="flex items-center justify-center gap-2 mb-6">
                <div
                  className={`h-2 w-12 rounded-full transition-colors ${
                    step === 1 ? 'bg-primary' : 'bg-primary/30'
                  }`}
                />
                <div
                  className={`h-2 w-12 rounded-full transition-colors ${
                    step === 2 ? 'bg-primary' : 'bg-border'
                  }`}
                />
              </div>

              {step === 1 ? (
                /* STEP 1: ONLY RESUME UPLOAD ALLOWED */
                <div>
                  <div className="text-center mb-8 space-y-2">
                    <Badge variant="secondary" className="mb-1">
                      <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                      Step 1 · Your Background
                    </Badge>
                    <h1 className="text-foreground text-2xl sm:text-4xl font-bold font-display">
                      Upload Your Resume
                    </h1>
                    <p className="text-muted-foreground text-sm sm:text-base max-w-[520px] mx-auto">
                      Upload your PDF resume to continue. We will store it on Cloudinary and automatically extract your background for Step 2.
                    </p>
                  </div>

                  <label
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={`block cursor-pointer rounded-[24px] border-2 border-dashed p-8 sm:p-12 text-center transition-colors ${
                      isDragging
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-[#fafafa] hover:border-primary/60'
                    }`}
                  >
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={handleFileChange}
                      disabled={isUploading}
                    />
                    <div className="flex flex-col items-center gap-4">
                      <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                        {isUploading ? (
                          <Loader2 className="h-7 w-7 animate-spin" />
                        ) : resumeUrl ? (
                          <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                        ) : (
                          <FileUp className="h-7 w-7" />
                        )}
                      </div>

                      {isUploading ? (
                        <div>
                          <p className="font-semibold text-foreground text-lg">
                            Uploading {uploadedFileName} to Cloudinary...
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Extracting your education, companies, and skills
                          </p>
                        </div>
                      ) : resumeUrl ? (
                        <div className="space-y-2">
                          <p className="font-semibold text-foreground text-lg flex items-center justify-center gap-2">
                            <FileText className="h-5 w-5 text-primary" />
                            {uploadedFileName || 'Resume PDF uploaded'}
                          </p>
                          <div className="flex items-center justify-center gap-3 text-sm">
                            <a
                              href={resumeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-primary font-medium hover:underline"
                            >
                              View uploaded PDF
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                            <span className="text-muted-foreground">· Click box to replace</span>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <p className="font-semibold text-foreground text-lg">
                            Drop your PDF resume here, or <span className="text-primary underline">browse</span>
                          </p>
                          <p className="text-xs text-muted-foreground mt-1.5">
                            PDF format only (.pdf) · Max 5 MB
                          </p>
                        </div>
                      )}
                    </div>
                  </label>

                  {resumeUrl && !isUploading && (
                    <div className="flex justify-end mt-6">
                      <Button
                        type="button"
                        variant="invofy"
                        size="invofy"
                        onClick={() => setStep(2)}
                      >
                        Continue to Step 2
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                /* STEP 2: YOUR BACKGROUND (AUTO-FILLED FROM PDF) */
                <div>
                  <div className="text-center mb-6 space-y-2">
                    <Badge variant="secondary" className="mb-1">
                      <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                      Step 2 · Your Background
                    </Badge>
                    <h1 className="text-foreground text-2xl sm:text-3xl font-bold font-display">
                      Complete Your Background
                    </h1>
                    <p className="text-muted-foreground text-sm sm:text-base max-w-[520px] mx-auto">
                      Fields below were auto-filled from your PDF resume. Review them and save to unlock the Dashboard.
                    </p>
                  </div>

                  {/* Uploaded PDF status bar */}
                  {resumeUrl && (
                    <div className="rounded-2xl border border-border bg-[#fafafa] px-4 py-3 mb-6 flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 font-medium text-foreground">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{uploadedFileName || 'PDF Resume uploaded'}</span>
                        <a
                          href={resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline text-xs ml-1"
                        >
                          View PDF
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="text-xs font-medium text-muted-foreground hover:text-foreground underline underline-offset-4"
                      >
                        Replace PDF
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleSaveAndContinue} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Full Name *</Label>
                        <Input
                          id="name"
                          value={profile.name}
                          onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                          placeholder="e.g. Ananya Sharma"
                          className="h-12 rounded-full border-border bg-background px-5"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">Your Email (for Gmail test sends) *</Label>
                        <Input
                          id="email"
                          type="email"
                          value={profile.email}
                          onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                          placeholder="you@gmail.com"
                          className="h-12 rounded-full border-border bg-background px-5"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="education">Education</Label>
                        <Input
                          id="education"
                          value={profile.education}
                          onChange={(e) => setProfile({ ...profile, education: e.target.value })}
                          placeholder="e.g. IIT Roorkee, IIT BHU"
                          className="h-12 rounded-full border-border bg-background px-5"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="companies">Past Companies</Label>
                        <Input
                          id="companies"
                          value={profile.companies}
                          onChange={(e) => setProfile({ ...profile, companies: e.target.value })}
                          placeholder="e.g. Razorpay, Zerodha"
                          className="h-12 rounded-full border-border bg-background px-5"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="skills">Skills (comma-separated) *</Label>
                        <Input
                          id="skills"
                          value={profile.skills}
                          onChange={(e) => setProfile({ ...profile, skills: e.target.value })}
                          placeholder="e.g. react, fintech, payments, api, engineering"
                          className="h-12 rounded-full border-border bg-background px-5"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="interests">Interests / Sectors</Label>
                        <Input
                          id="interests"
                          value={profile.interests}
                          onChange={(e) => setProfile({ ...profile, interests: e.target.value })}
                          placeholder="e.g. fintech, edtech, consumer"
                          className="h-12 rounded-full border-border bg-background px-5"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="goal">What opportunity are you looking for? *</Label>
                      <Input
                        id="goal"
                        value={profile.goal}
                        onChange={(e) => setProfile({ ...profile, goal: e.target.value })}
                        placeholder="e.g. Software Engineering Intern / Product Role"
                        className="h-12 rounded-full border-border bg-background px-5"
                      />
                    </div>

                    <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-4 pt-4">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setStep(1)}
                      >
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Back to Step 1
                      </Button>
                      <Button
                        type="submit"
                        variant="invofy"
                        size="invofy"
                        disabled={isSaving}
                        className="w-full sm:w-auto"
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            Save &amp; Go to Dashboard
                            <ArrowRight className="h-4 w-4 ml-2" />
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

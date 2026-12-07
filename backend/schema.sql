-- Supabase SQL Schema for Hello Founder (Indian Startup Outreach Tool)
-- Auth: Firebase (Google Sign-In + Gmail OAuth Consent) | Database: Supabase
-- Run this in your Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Users table (keyed by Firebase UID)
create table if not exists public.users (
  id text primary key,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. User Background / CV Profiles table
create table if not exists public.profiles (
  user_id text primary key references public.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  education text not null default '',
  companies text not null default '',
  skills text not null default '',
  interests text not null default '',
  goal text not null default '',
  resume_url text,
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists resume_url text,
  drop column if exists background;

-- 3. Indian Startups & Founders database
create table if not exists public.founders (
  id text primary key,
  name text not null,
  role text not null,
  company text not null,
  country text not null default 'India',
  sector text not null,
  domain text not null,
  education text not null default '',
  experience text not null default '',
  description text not null default '',
  skills text[] not null default '{}',
  source text not null default '',
  checked_at text not null default '2026-12-06',
  photo text,
  created_at timestamptz not null default now()
);

-- 4. Outreach Drafts & Tracking table
create table if not exists public.outreach_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  founder_id text not null references public.founders(id) on delete cascade,
  subject text not null,
  body text not null,
  status text not null default 'Draft' check (status in ('Draft', 'Test prepared', 'Test sent', 'Replied', 'Closed')),
  notes text not null default '',
  gmail_message_id text,
  gmail_thread_id text,
  updated_at timestamptz not null default now(),
  unique (user_id, founder_id)
);

alter table public.outreach_drafts
  add column if not exists gmail_message_id text,
  add column if not exists gmail_thread_id text;

create index if not exists outreach_drafts_user_id_idx on public.outreach_drafts(user_id);
create index if not exists outreach_drafts_founder_id_idx on public.outreach_drafts(founder_id);

-- Ensure backend service_role has full access (fixes "permission denied for table users")
alter table public.users disable row level security;
alter table public.profiles disable row level security;
alter table public.founders disable row level security;
alter table public.outreach_drafts disable row level security;

grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- Seed initial Indian Startup Founders pool
insert into public.founders (id, name, role, company, country, sector, domain, education, experience, description, skills, source, checked_at)
values
  ('harshil', 'Harshil Mathur', 'Co-founder & CEO', 'Razorpay', 'India', 'Fintech', 'razorpay.com', 'IIT Roorkee', 'Co-founded Razorpay in 2014.', 'Developer-friendly payments and money management for Indian businesses.', array['payments','fintech','api','engineering'], 'https://www.ycombinator.com/companies/razorpay', '2026-12-06'),
  ('shashank', 'Shashank Kumar', 'Co-founder', 'Razorpay', 'India', 'Fintech', 'razorpay.com', 'IIT Roorkee', 'Co-founded Razorpay in 2014.', 'Developer-friendly payments and money management for Indian businesses.', array['payments','fintech','api','engineering'], 'https://www.ycombinator.com/companies/razorpay', '2026-12-06'),
  ('nithin', 'Nithin Kamath', 'Founder & CEO', 'Zerodha', 'India', 'Fintech', 'zerodha.com', '', 'Bootstrapped Zerodha in 2010 to address the challenges he faced as a trader.', 'An Indian brokerage focused on accessible investing and trading.', array['investing','finance','trading','fintech'], 'https://zerodha.com/about/', '2026-12-06'),
  ('nikhil', 'Nikhil Kamath', 'Co-founder & CFO', 'Zerodha', 'India', 'Fintech', 'zerodha.com', '', 'Co-founder of Zerodha, listed on its official leadership page.', 'An Indian brokerage focused on accessible investing and trading.', array['investing','finance','trading','fintech'], 'https://zerodha.com/about/', '2026-12-06'),
  ('alakh', 'Alakh Pandey', 'Founder & CEO', 'Physics Wallah', 'India', 'Edtech', 'pw.live', '', 'Co-founded Physics Wallah in 2020 with Prateek Maheshwari to make education accessible across India.', 'Affordable education and exam preparation for students across Bharat.', array['education','teaching','edtech','community'], 'https://www.pw.live/about-us', '2026-12-06'),
  ('prateek', 'Prateek Maheshwari', 'Co-founder', 'Physics Wallah', 'India', 'Edtech', 'pw.live', 'IIT BHU', 'Mechanical engineering graduate from IIT (BHU), Varanasi; co-founded Physics Wallah in 2020.', 'Affordable education and exam preparation for students across Bharat.', array['education','edtech','engineering','technology'], 'https://www.pw.live/about-us', '2026-12-06'),
  ('peyush', 'Peyush Bansal', 'Co-founder & CEO', 'Lenskart', 'India', 'Consumer', 'lenskart.com', '', 'Co-founded the business incorporated as Valyoo Technologies in 2008; online operations began in 2010.', 'Accessible eyewear through online and offline retail.', array['consumer','retail','ecommerce','product'], 'https://www.lenskart.com/corporate/about', '2026-12-06'),
  ('akash', 'Akash Sinha', 'Co-founder', 'Cashfree Payments', 'India', 'Fintech', 'cashfree.com', '', 'Co-founder of Cashfree Payments, a Y Combinator Summer 2017 company.', 'Payment collection, payouts, API banking and verification for Indian businesses.', array['fintech','payments','api','engineering'], 'https://www.ycombinator.com/companies/cashfree-payments', '2026-12-06'),
  ('reeju', 'Reeju Datta', 'Co-founder', 'Cashfree Payments', 'India', 'Fintech', 'cashfree.com', '', 'Co-founder of Cashfree Payments, listed in Y Combinator’s company directory.', 'Payment collection, payouts, API banking and verification for Indian businesses.', array['fintech','payments','api','engineering'], 'https://www.ycombinator.com/companies/cashfree-payments', '2026-12-06')
on conflict (id) do nothing;

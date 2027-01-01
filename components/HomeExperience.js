'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, MapPin, ArrowUpRight, ArrowRight, BriefcaseBusiness, GraduationCap, Laptop, HeartPulse, Leaf, Palette, Bookmark, Sparkles, Building2, CalendarDays, CheckCircle2 } from 'lucide-react';

const tracks = [
  { name: 'Technology & Digital', description: 'Software, data, cybersecurity and digital careers.', icon: Laptop, key: 'technology' },
  { name: 'Business & Strategy', description: 'Operations, finance, marketing and leadership.', icon: BriefcaseBusiness, key: 'business' },
  { name: 'Education & Research', description: 'Academic roles, research and learning programmes.', icon: GraduationCap, key: 'education' },
  { name: 'Health & Wellbeing', description: 'Healthcare, public health and life sciences.', icon: HeartPulse, key: 'health' },
  { name: 'Climate & Sustainability', description: 'Energy, environment and sustainable development.', icon: Leaf, key: 'climate' },
  { name: 'Creative & Design', description: 'Design, communication and creative work.', icon: Palette, key: 'design' },
];

function dateLabel(value) {
  if (!value) return 'Recently posted';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Recently posted' : date.toLocaleDateString('en', { day: 'numeric', month: 'short' });
}

export default function HomeExperience() {
  const router = useRouter();
  const [jobs, setJobs] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/jobs').then((r) => { if (!r.ok) throw new Error(); return r.json(); }),
      fetch('/api/opportunities').then((r) => r.ok ? r.json() : { opportunities: [] }).catch(() => ({ opportunities: [] })),
      fetch('/api/settings').then((r) => r.ok ? r.json() : null).catch(() => null),
    ]).then(([jobData, opportunityData, settingData]) => {
      setJobs(jobData.jobs || []);
      setOpportunities(opportunityData.opportunities || []);
      setSettings(settingData?.settings || null);
    }).catch(() => setFailed(true)).finally(() => setLoading(false));
  }, []);

  const featured = useMemo(() => jobs.slice(0, 6), [jobs]);
  const companies = useMemo(() => [...new Map(jobs.filter((job) => job.company).map((job) => [job.company, job])).values()].slice(0, 4), [jobs]);
  const demo = jobs.some((job) => job.is_demo);

  function search(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (location.trim()) params.set('location', location.trim());
    router.push(params.size ? `/jobs?${params}` : '/jobs');
  }

  return <div className="rafa-home">
    <section className="rafa-hero">
      <div className="rafa-hero-copy">
        <p className="rafa-kicker"><span/> OPPORTUNITIES THAT MOVE YOU FORWARD</p>
        <h1>{settings?.hero_heading || <>Work worth your ambition.<br/><em>Find where you belong.</em></>}</h1>
        <p className="rafa-hero-description">{settings?.hero_copy || 'Discover meaningful jobs, scholarships and career opportunities from organisations shaping what comes next.'}</p>
        <form className="rafa-search" onSubmit={search} role="search">
          <label><Search size={19}/><span className="sr-only">Job title or keyword</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Job title, skill or company"/></label>
          <i/>
          <label><MapPin size={19}/><span className="sr-only">Location</span><input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="City or remote"/></label>
          <button type="submit">Search roles <ArrowUpRight size={17}/></button>
        </form>
        <div className="rafa-popular"><span>Popular searches</span><Link href="/jobs?q=Software">Software</Link><Link href="/jobs?q=Graduate">Graduate</Link><Link href="/jobs?q=Remote">Remote</Link><Link href="/opportunities">Scholarships</Link></div>
        <div className="rafa-proof"><span><CheckCircle2 size={15}/> Curated opportunities</span><span><CheckCircle2 size={15}/> Clear application details</span></div>
      </div>
      <div className="rafa-hero-visual">
        <img src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85" alt="Bright modern collaborative workspace"/>
        <div className="rafa-visual-caption"><span className="rafa-caption-icon"><Sparkles size={18}/></span><div><strong>Your next chapter starts here.</strong><small>Explore roles that match your goals.</small></div><ArrowUpRight size={18}/></div>
        <div className="rafa-visual-note"><strong>{loading ? '…' : jobs.length + opportunities.length}</strong><span>opportunities to explore</span></div>
      </div>
    </section>

    <section className="rafa-section rafa-tracks">
      <div className="rafa-section-head"><div><p className="rafa-kicker">EXPLORE BY INTEREST</p><h2>Find your career direction.</h2></div><p>Start with an area that interests you. Discover roles and programmes that help you take the next step.</p></div>
      <div className="rafa-track-grid">{tracks.map(({ name, description, icon: Icon, key }) => <Link className="rafa-track-card" key={key} href={`/jobs?q=${encodeURIComponent(name.split(' ')[0])}`}><span className="rafa-track-icon"><Icon size={20}/></span><ArrowUpRight className="rafa-card-arrow" size={18}/><h3>{name}</h3><p>{description}</p><span className="rafa-card-link">Explore area <ArrowRight size={14}/></span></Link>)}</div>
    </section>

    <section className="rafa-section rafa-featured">
      <div className="rafa-section-head"><div><p className="rafa-kicker">HANDPICKED FOR YOUR NEXT MOVE</p><h2>Featured opportunities.</h2></div><Link className="rafa-text-link" href="/jobs">Browse all jobs <ArrowUpRight size={17}/></Link></div>
      {demo && <p className="rafa-data-note">Some listings are sample content while the platform is being configured.</p>}
      {failed ? <div className="rafa-empty">We couldn’t load the latest listings. Please refresh the page.</div> : loading ? <div className="rafa-feature-grid">{[1,2,3,4,5,6].map((n) => <div className="rafa-loading-card" key={n}/>)}</div> : featured.length ? <div className="rafa-feature-grid">{featured.map((job) => <article className="rafa-job-card" key={job.id}>
        <div className="rafa-job-top"><span className="rafa-company-mark">{(job.company || 'R').slice(0,1).toUpperCase()}</span><span className="rafa-job-type">{job.workplace || job.employment_type || 'Opportunity'}</span><Link href={`/jobs/${job.id}`} aria-label={`View ${job.title}`}><ArrowUpRight size={18}/></Link></div>
        <p className="rafa-company-name">{job.company}</p><h3><Link href={`/jobs/${job.id}`}>{job.title}</Link></h3>
        <p className="rafa-job-description">{job.description || 'Explore this opportunity and see whether it aligns with your experience and career goals.'}</p>
        <div className="rafa-job-meta"><span><MapPin size={14}/>{job.location || 'Location not specified'}</span><span><CalendarDays size={14}/>{dateLabel(job.posted_at)}</span></div>
        <div className="rafa-job-bottom"><span>{job.category || 'Career opportunity'}</span><Link href={`/jobs/${job.id}`}>View role <ArrowUpRight size={15}/></Link></div>
      </article>)}</div> : <div className="rafa-empty">New job listings will appear here as they become available. <Link href="/opportunities">Explore other opportunities</Link>.</div>}
    </section>

    <section className="rafa-section rafa-companies">
      <div className="rafa-section-head"><div><p className="rafa-kicker">EMPLOYERS & INSTITUTIONS</p><h2>Organisations to know.</h2></div><p>Explore the employers and institutions currently represented in our listings.</p></div>
      {companies.length ? <div className="rafa-company-grid">{companies.map((job) => <Link className="rafa-company-card" href="/jobs" key={job.company}><span>{(job.company || 'R').slice(0,2).toUpperCase()}</span><div><strong>{job.company}</strong><small>{job.location || 'Opportunities available'}</small></div><ArrowUpRight size={17}/></Link>)}</div> : <div className="rafa-empty">Employer profiles will appear as verified listings are added.</div>}
    </section>

    <section className="rafa-opportunity-band"><div><p className="rafa-kicker">BEYOND THE JOB SEARCH</p><h2>Make your next move count.</h2><p>Explore scholarships, fellowships, internships and development programmes in one place.</p></div><Link href="/opportunities">Explore opportunities <ArrowUpRight size={17}/></Link></section>

    <section className="rafa-section rafa-how"><div><p className="rafa-kicker">A CLEARER WAY FORWARD</p><h2>From discovery to your next step.</h2></div><div className="rafa-how-grid"><article><span>01</span><h3>Discover</h3><p>Search roles and programmes based on your interests and goals.</p></article><article><span>02</span><h3>Shortlist</h3><p>Save the opportunities you want to revisit and compare.</p></article><article><span>03</span><h3>Take action</h3><p>Review the details and follow the application process.</p></article></div></section>
  </div>;
}

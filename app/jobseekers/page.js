import Link from 'next/link';
import { ArrowRight, Search, Compass } from 'lucide-react';

export const metadata = {
  title: 'For jobseekers',
  description: 'Explore career paths and find opportunities without an account.',
};

export default function JobseekersPage() {
  return <div className="page-shell info-page">
    <section className="page-hero compact-hero">
      <p className="eyebrow">For jobseekers</p>
      <h1>Find your next opportunity.</h1>
      <p>Browse jobs and career paths without signing in.</p>
    </section>
    <section className="action-grid">
      <Link href="/jobs" className="action-tile">
        <Search aria-hidden="true"/>
        <span className="eyebrow">Discover</span>
        <h2>Find your next role</h2>
        <p>Filter by title, company, place, and work style. Results update as you type.</p>
        <span className="action-end">Explore jobs <ArrowRight aria-hidden="true"/></span>
      </Link>
      <Link href="/jobs?kind=scholarship" className="action-tile">
        <Compass aria-hidden="true"/>
        <span className="eyebrow">Study</span>
        <h2>Find scholarships</h2>
        <p>See eligibility, deadlines and official application links.</p>
        <span className="action-end">Explore scholarships <ArrowRight aria-hidden="true"/></span>
      </Link>
      <Link href="/career-path" className="action-tile">
        <Compass aria-hidden="true"/>
        <span className="eyebrow">Grow</span>
        <h2>Explore your path</h2>
        <p>Pick a direction and jump straight to the openings that match it.</p>
        <span className="action-end">Explore career paths <ArrowRight aria-hidden="true"/></span>
      </Link>
    </section>
  </div>;
}

'use client';

import { useEffect, useState } from 'react';
import { MapPin, Mail, Phone, Send } from 'lucide-react';

export default function ContactPage() {
  const [status, setStatus] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(null);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => setDetails(data?.settings || null))
      .catch(() => setDetails(null));
  }, []);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setStatus('');
    setOk(false);
    const data = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: `${data.firstName || ''} ${data.lastName || ''}`.trim(),
          email: data.email,
          phone: data.phone,
          subject: data.subject,
          message: data.message,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'We couldn’t send your message.');
      setOk(true);
      setStatus('Message received. We’ll reply to the address you gave us.');
      form.reset();
    } catch (error) {
      setStatus(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="page-shell contact-page">
    <section className="page-hero contact-heading">
      <p className="eyebrow">WE’RE HERE TO HELP</p>
      <h1>Contact <em>Us</em></h1>
      <p>Questions about a listing, need support, or have feedback? Send us a message.</p>
    </section>

    <div className="contact-card">
      <aside className="contact-info">
        <p className="eyebrow">SAY HELLO</p>
        <h2>Contact<br/>Information</h2>
        <p>Something on your mind? We’d love to hear from you.</p>
        {details?.contact_phone && <div className="contact-detail"><Phone aria-hidden="true"/><a href={`tel:${details.contact_phone}`}>{details.contact_phone}</a></div>}
        {details?.contact_email && <div className="contact-detail"><Mail aria-hidden="true"/><a href={`mailto:${details.contact_email}`}>{details.contact_email}</a></div>}
        {details?.contact_address && <div className="contact-detail"><MapPin aria-hidden="true"/><span>{details.contact_address}</span></div>}
        {!details?.contact_phone && !details?.contact_email && !details?.contact_address && <p className="contact-detail-note">Please use the form to send us a message. Our team will respond to the email address you provide.</p>}
        <div className="contact-orbit" aria-hidden="true"/>
      </aside>

      <form className="contact-form" onSubmit={submit}>
        <div className="form-grid">
          <label>First name<input name="firstName" required autoComplete="given-name" placeholder="e.g. Muhammad" maxLength={50}/></label>
          <label>Last name<input name="lastName" required autoComplete="family-name" placeholder="e.g. Ahmed" maxLength={50}/></label>
          <label>Email<input name="email" type="email" required autoComplete="email" placeholder="e.g. name@gmail.com" maxLength={254}/></label>
          <label>Phone number<input name="phone" type="tel" autoComplete="tel" placeholder="e.g. +92 300 1234567" maxLength={40}/></label>
        </div>
        <fieldset>
          <legend>Select subject</legend>
          <label><input type="radio" name="subject" value="General inquiry" defaultChecked/> General inquiry</label>
          <label><input type="radio" name="subject" value="Hiring team"/> Hiring team</label>
          <label><input type="radio" name="subject" value="Job seeker support"/> Job seeker support</label>
        </fieldset>
        <label className="wide-label">Message<textarea name="message" rows="4" required minLength={10} maxLength={4000} placeholder="Write your message…"/></label>
        <button className="button-dark" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send message'} <Send size={16} aria-hidden="true"/></button>
        {status && <p className={`form-status${ok ? ' success' : ''}`} role={ok ? 'status' : 'alert'}>{status}</p>}
      </form>
    </div>
  </div>;
}

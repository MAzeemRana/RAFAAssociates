import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy',
  description: 'Learn how RAFA Associates handles information submitted through its website.',
};

export default function PrivacyPolicyPage() {
  return <div className="page-shell legal-page">
    <section className="page-hero">
      <p className="eyebrow">RAFA ASSOCIATES</p>
      <h1>Privacy <em>Policy</em></h1>
      <p>How information is handled when you use the RAFA Associates website.</p>
      <p className="legal-updated">Last updated: 30 December 2026</p>
    </section>

    <article className="legal-content">
      <p>This Privacy Policy explains what information may be collected when you use the RAFA Associates website, why it is used, and the choices available to you. It applies to information you submit when browsing jobs, creating an account, saving jobs, applying for a role, or contacting us.</p>

      <section>
        <h2>1. Information you provide</h2>
        <p>Depending on how you use the website, you may provide:</p>
        <ul>
          <li>Account details, such as your name and email address. If you use Google sign-in, basic account information made available by Google is used to authenticate your account. Your sign-in credentials are handled by the authentication provider.</li>
          <li>Application details, such as your name, email address, the role you apply for and any cover note you submit.</li>
          <li>Contact details and the message you send through the Contact Us form, including an optional phone number.</li>
          <li>Job preferences or saved-job information associated with your account.</li>
        </ul>
      </section>

      <section>
        <h2>2. How information is used</h2>
        <p>Information is used to operate the website, create and secure accounts, process job applications, maintain saved jobs, respond to enquiries, administer job listings and protect the service against misuse.</p>
      </section>

      <section>
        <h2>3. Applications and messages</h2>
        <p>When you submit a job application, the information in the form is stored so the application can be managed by the website team. When you submit a contact message, your name, email, optional phone number, subject and message are stored so the team can review and respond. Only submit information you are comfortable sharing for these purposes.</p>
      </section>

      <section>
        <h2>4. Accounts and service providers</h2>
        <p>Account authentication is provided through Neon Authentication. If you choose Google sign-in, Google also processes the information needed to authenticate you. Website data is stored using the Neon database service, and the website is hosted through Cloudflare. These providers process information as needed to deliver their services and are subject to their own terms and privacy documentation.</p>
      </section>

      <section>
        <h2>5. Cookies and local storage</h2>
        <p>The website may use authentication-related cookies to maintain your signed-in session. It also stores your display-theme preference and, when you use saved jobs while signed out, your saved-job list in your browser's local storage. These features support core website functionality and your chosen display settings.</p>
      </section>

      <section>
        <h2>6. Access and security</h2>
        <p>Account and application information is available to authorised website administrators for operational purposes. The website also uses request network information, such as an IP address supplied in request headers, for short-lived rate-limiting checks intended to reduce automated or abusive submissions. These temporary checks are held in application memory and are not saved as a persistent user profile by that rate-limiting feature. We use service features and safeguards intended to protect information, but no internet transmission or storage system can be guaranteed to be completely secure.</p>
      </section>

      <section>
        <h2>7. Retention</h2>
        <p>Information is retained for as long as it is needed to operate the website, manage accounts, applications and enquiries, meet legitimate operational requirements, or address security and legal matters. Actual retention periods may depend on the type of information and applicable requirements.</p>
      </section>

      <section>
        <h2>8. Your choices and requests</h2>
        <p>You can choose what information to include in optional fields. If you want to ask about, correct or request deletion of information you submitted, contact us through the <Link href="/contact">Contact Us</Link> page. We may need to verify your request before taking action, and some records may need to be retained for operational or legal reasons.</p>
      </section>

      <section>
        <h2>9. Changes to this policy</h2>
        <p>This policy may be updated as the website and its features change. The latest version and its update date will be published on this page.</p>
      </section>

      <section>
        <h2>10. Contact</h2>
        <p>For privacy questions or requests, please use our <Link href="/contact">Contact Us</Link> form.</p>
      </section>
    </article>
  </div>;
}

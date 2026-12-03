import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for using MitiTask.",
};

const contactEmail = "mititask.support@jenish-shrestha.com.np";

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="December 3, 2026">
      <section>
        <h2>Using MitiTask</h2>
        <p>
          By using MitiTask, you agree to these terms. MitiTask provides tools
          for organizing recurring tasks with the Bikram Sambat calendar. Use
          the service only as permitted by applicable laws and these terms.
        </p>
      </section>
      <section>
        <h2>Your account and information</h2>
        <p>
          You are responsible for keeping your sign-in credentials secure and
          for activity under your account. Keep your account information
          accurate and tell us promptly if you believe your account has been
          accessed without permission. You retain responsibility for the
          content you add and for keeping any copies you may need.
        </p>
      </section>
      <section>
        <h2>Acceptable use</h2>
        <p>
          Do not misuse, disrupt, or attempt to gain unauthorized access to
          MitiTask or its connected services. Do not use the service in a way
          that violates another person’s rights or applicable law.
        </p>
      </section>
      <section>
        <h2>Third-party services</h2>
        <p>
          You may choose to connect Google Calendar. That integration is
          governed by Google’s terms and permissions, and you can revoke access
          through your Google Account. Third-party services may change or
          become unavailable independently of MitiTask.
        </p>
      </section>
      <section>
        <h2>Availability and changes</h2>
        <p>
          We work to keep MitiTask available and accurate, but the service is
          provided without a guarantee of uninterrupted availability or
          error-free calendar calculations. We may change, suspend, or
          discontinue features. We may update these terms; continued use after
          an updated version is posted means you accept the revised terms.
        </p>
      </section>
      <section>
        <h2>Termination</h2>
        <p>
          You may stop using MitiTask at any time. We may suspend or end access
          if needed to protect the service, comply with law, or address a
          material violation of these terms. To request account or data
          deletion, contact{" "}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>
          Questions about these terms? Email{" "}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      </section>
    </LegalPage>
  );
}

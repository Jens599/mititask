import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How MitiTask handles account, task, and connected calendar information.",
};

const contactEmail = "mititask.support@jenish-shrestha.com.np";

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="December 3, 2026">
      <section>
        <h2>About this policy</h2>
        <p>
          This policy explains how MitiTask handles information when you use the
          service. MitiTask helps you organize recurring tasks using the Bikram
          Sambat calendar. If you have questions or want to make a privacy
          request, contact us at{" "}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
        </p>
      </section>
      <section>
        <h2>Information we handle</h2>
        <ul>
          <li>
            <strong className="text-foreground">Account information:</strong>{" "}
            information used to create and secure your account, such as your
            email address and sign-in provider details.
          </li>
          <li>
            <strong className="text-foreground">Tasks:</strong> task names,
            recurrence settings, dates, and completion status that you save.
          </li>
          <li>
            <strong className="text-foreground">Google Calendar information (optional):</strong>{" "}
            if you connect Google Calendar, the app uses the permissions you
            grant to show calendar events and sync MitiTask reminders. Calendar
            information is used to provide these features, not sold or used for
            advertising.
          </li>
          <li>
            <strong className="text-foreground">Basic technical information:</strong>{" "}
            information processed by our hosting and infrastructure providers
            to operate, protect, and troubleshoot the service.
          </li>
        </ul>
      </section>
      <section>
        <h2>How we use information</h2>
        <p>
          We use this information to provide your account and task features,
          calculate calendar dates, provide optional Google Calendar features,
          maintain security, and respond to support requests.
        </p>
      </section>
      <section>
        <h2>Providers and sharing</h2>
        <p>
          MitiTask relies on service providers for authentication, database
          storage, hosting, and—if you choose to connect it—Google services.
          They process information as needed to provide their services. We do
          not sell your personal information. We may disclose information if
          required by law or necessary to protect the service and its users.
        </p>
      </section>
      <section>
        <h2>Google Calendar and your choices</h2>
        <p>
          Connecting Google Calendar is optional and separate from signing in
          to MitiTask. Imported calendar events are displayed read-only; task
          reminders may be synced to your calendar when the integration is
          connected. You can manage or revoke Google access at{" "}
          <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">
            Google Account permissions
          </a>
          . Revoking access may stop calendar features from working.
        </p>
      </section>
      <section>
        <h2>Storage, security, and retention</h2>
        <p>
          Account and task information is stored by the services that operate
          MitiTask. We use reasonable safeguards, but no online service can
          guarantee absolute security. We keep information for as long as
          needed to provide the service and meet legitimate operational or
          legal needs.
        </p>
        <p>
          Completion history is kept with its task so past calendar dates remain
          accurate. Deleting a task deletes its completion records; account
          deletion requests can be sent to the support address above.
        </p>
      </section>
      <section>
        <h2>Your requests and deletion</h2>
        <p>
          You can request access to, correction of, or deletion of information
          associated with your account by emailing{" "}
          <a href={`mailto:${contactEmail}`}>{contactEmail}</a>. We may need to
          verify your request. Some information may remain for a limited time
          where required for security, legal, or operational reasons. You can
          also revoke Google access through your Google Account.
        </p>
      </section>
      <section>
        <h2>Children and policy changes</h2>
        <p>
          MitiTask is not intended for children under 13. We may update this
          policy as the service changes; the updated date at the top indicates
          when the current version took effect.
        </p>
      </section>
    </LegalPage>
  );
}

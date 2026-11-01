import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicHeader, Footer } from "@/components/public-shell";
const content: Record<string, { title: string; intro: string; sections: [string, string][] }> = {
  about: {
    title: "A universe built around progress.",
    intro:
      "Codeverse AI brings structured learning, deliberate practice and project work into one place.",
    sections: [
      [
        "What is available now",
        "The initial curriculum contains representative foundation courses, original practice questions and projects. It is a starting collection, not a complete professional or GATE syllabus.",
      ],
      [
        "How learning is measured",
        "Lessons, quizzes and first-time correct practice answers contribute to XP. Mastery and recommendations use transparent rules derived from saved activity. They are not scientifically validated assessments.",
      ],
      [
        "Original by design",
        "Codeverse uses its own identity and learning content. It does not claim affiliation with IITs, GATE organizing institutes or other learning platforms.",
      ],
    ],
  },
  pricing: {
    title: "Start with the foundations. For free.",
    intro: "All currently published foundation courses and original practice sets are free to use.",
    sections: [
      [
        "Included in the starter experience",
        "Courses, quizzes, progress tracking, projects, GATE practice, practice tests, notes and completion certificates.",
      ],
      [
        "Premium access",
        "Paid plans are not enabled. No payment details are collected. Future premium features will be clearly priced before you choose to purchase.",
      ],
      [
        "AI tutoring",
        "Without a configured provider, the tutor uses labeled predefined study prompts. A live AI service may have separate usage limits.",
      ],
    ],
  },
  privacy: {
    title: "Your learning data, explained.",
    intro:
      "This is the development platform’s privacy notice. The operator must add its identity, contact details, retention periods and applicable rights process before a public launch.",
    sections: [
      [
        "Data stored",
        "Account name, email, hashed credentials, session records, learning preferences, course progress, quiz and practice responses, notes, projects and achievements are stored to provide the learning experience. Session security metadata may include IP address and user agent.",
      ],
      [
        "Public information",
        "Profiles and leaderboard visibility are off by default. If enabled, your name and learning milestones are displayed. Certificate verification links disclose only the recipient name, completed course and issue date; treat the certificate link as shareable.",
      ],
      [
        "Tutor conversations",
        "Conversation storage is opt-in. When a live AI provider is configured, prompts and selected context are sent to that provider to answer your question, even if saving is disabled. Avoid sharing sensitive information. Saved conversations can be deleted in Settings.",
      ],
      [
        "Service providers and cookies",
        "The app uses essential session cookies. Email, database, hosting and optional AI providers process data when configured by the operator. No advertising trackers are included in this implementation.",
      ],
      [
        "Retention and requests",
        "Settings lets you download your personal learning records as JSON. Student account deletion requires your current password and typed confirmation, and removes your account, sessions, learning history, exams, notes, certificates and saved conversations from the active database. Accounts with staff duties, administrative audit records or billing records require operator review. Existing backups may still contain earlier records; local backups follow a 30-day retention target with operator-managed expiry and deletion replay before any restored database returns to service. Before public launch, the operator must publish its identity, contact details and a jurisdiction-reviewed retention schedule, including provider data. This development policy does not establish legal compliance.",
      ],
    ],
  },
  terms: {
    title: "Learning platform terms.",
    intro:
      "These development terms describe the current product. A responsible operator and jurisdiction-specific review are required before public launch.",
    sections: [
      [
        "Educational purpose",
        "Course content and explanations are educational material. They do not guarantee employment, exam results, admission or professional certification. Codeverse completion certificates are not accredited qualifications.",
      ],
      [
        "Account use",
        "Keep account credentials private. Do not access other users’ records, disrupt the service, automate abusive requests or submit material you do not have rights to use.",
      ],
      [
        "Submitted content",
        "Only submit project links, notes and questions you own or are authorized to provide. Administrators must preserve source metadata for imported question material. A report mechanism is available on practice questions.",
      ],
      [
        "Availability and limitations",
        "The initial release contains representative content and configurable integrations. GATE practice estimates are unofficial and sample-dependent. Verify important educational claims with authoritative material.",
      ],
      [
        "No paid subscription",
        "Payment processing is not enabled in the starter application. Any future paid offering requires a separate clear pricing and cancellation policy.",
      ],
    ],
  },
  "cookie-policy": {
    title: "Only the essentials.",
    intro:
      "Codeverse uses browser storage to keep your session secure and remember your display preference.",
    sections: [
      [
        "Session cookies",
        "The authentication provider sets essential session cookies so the server can recognize your account. Production cookies use secure transport. Signing out revokes the active session.",
      ],
      [
        "Theme preference",
        "The selected dark or light theme is stored in this browser’s local storage. It is not used for tracking and can be cleared with your browser’s site data controls.",
      ],
      [
        "No advertising analytics",
        "This implementation does not include advertising pixels or cross-site analytics cookies. Any new provider must be reflected in the published policy before use.",
      ],
    ],
  },
  contact: {
    title: "A clear way to get help.",
    intro: "This local development instance has no configured public support inbox.",
    sections: [
      [
        "Question corrections",
        "Use “Report a problem” on a practice question. The report is saved for an administrator to review in the admin console.",
      ],
      [
        "Account help",
        "Use the password-reset flow to recover access. In local development, email is written to the private .local/mailbox.ndjson file until an email provider is configured.",
      ],
      [
        "Before public launch",
        "The platform operator must add a real support address, organization details and a process for privacy requests. No invented contact address is presented here.",
      ],
    ],
  },
};
export async function generateMetadata({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  return { title: content[page]?.title ?? "Page", alternates: { canonical: `/${page}` } };
}
export default async function Page({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const data = content[page];
  if (!data) notFound();
  return (
    <>
      <PublicHeader />
      <main id="main" className="long-content">
        <div className="eyebrow">Codeverse AI</div>
        <h1>{data.title}</h1>
        <p>{data.intro}</p>
        {data.sections.map(([h, p]) => (
          <section key={h}>
            <h2>{h}</h2>
            <p>{p}</p>
          </section>
        ))}
        <Link className="button primary" href="/courses">
          Explore courses
        </Link>
      </main>
      <Footer />
    </>
  );
}

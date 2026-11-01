import Link from "next/link";
import { BrainCircuit, Check, Layers } from "lucide-react";
import { db } from "@/server/db";
import { Footer, GateDisclaimer } from "@/components/public-shell";
import { CourseCard } from "@/components/ui";
import SculptureHero from "@/components/ui/liquid-sculpture-hero";
export const dynamic = "force-dynamic";
export default async function Home() {
  const [courses, lessons, questions, projects, categories] = await Promise.all([
    db.course.findMany({
      where: { published: true },
      include: { modules: { include: { lessons: { select: { id: true } } } } },
      orderBy: { createdAt: "asc" },
    }),
    db.lesson.count({ where: { module: { course: { published: true } } } }),
    db.gateQuestion.count({ where: { status: "VERIFIED" } }),
    db.project.count(),
    db.category.findMany({ include: { _count: { select: { courses: true } } } }),
  ]);
  return (
    <>
      <main id="main">
        <SculptureHero
          brand="codeverse AI"
          navLinks={[
            { label: "Courses", href: "/courses" },
            { label: "Learning paths", href: "/learning-paths" },
            { label: "GATE prep", href: "/gate" },
            { label: "Projects", href: "/projects" },
            { label: "Sign in", href: "/sign-in", keepVisible: true },
          ]}
          navCta={{ label: "Start learning", mobileLabel: "Join free", href: "/sign-up" }}
          eyebrow="Code. Create. Become."
          headline={"Small steps.\nInfinite possibilities."}
          headlineAccent="possibilities."
          body="Build real skills in coding, AI and computer science. Learn the foundations, practice for GATE CS, and turn your curiosity into projects you can share."
          primaryCta={{ label: "Start learning free", href: "/sign-up" }}
          secondaryCta={{ label: "Explore courses", href: "/courses" }}
          imageAlt="Interwoven metallic threads forming a connected sculpture, a visual expression of the Codeverse learning universe"
          backdropText="codeverse"
          theme="dark"
          syncPageTheme
          background="#F4F5FA"
          darkBackground="#090B12"
          headingFont="Arial, Helvetica, sans-serif"
          accentFont="Georgia, 'Times New Roman', serif"
          bodyFont="Arial, Helvetica, sans-serif"
          loadFonts={false}
          particleDensity={0.8}
          height="100svh"
          showCredit={false}
        />
        <div className="public-main">
          <section className="metrics-strip" aria-label="Available learning content">
            {[
              [courses.length, "Foundation courses"],
              [lessons, "Authored lessons"],
              [questions, "Original practice questions"],
              [projects, "Hands-on projects"],
            ].map(([value, label]) => (
              <div key={label}>
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </section>
          <section className="section">
            <div className="section-head">
              <div>
                <div className="eyebrow">Find your starting point</div>
                <h2>Make curiosity your superpower.</h2>
                <p>Focused foundations. Practical examples. A path forward.</p>
              </div>
              <Link className="text-link" href="/courses">
                View all courses
              </Link>
            </div>
            <div className="grid grid-3">
              {courses.slice(0, 3).map((c) => (
                <CourseCard key={c.id} course={c} />
              ))}
            </div>
            <div className="tags" style={{ marginTop: 26 }}>
              {categories.map((c) => (
                <Link
                  className="badge"
                  key={c.id}
                  href={`/courses?category=${encodeURIComponent(c.name)}`}
                >
                  {c.name} · {c._count.courses}
                </Link>
              ))}
            </div>
          </section>
          <section className="gate-banner">
            <div>
              <div className="eyebrow">GATE CS · Practice with purpose</div>
              <h2>
                Know your weak spots.
                <br />
                Build your next advantage.
              </h2>
              <p>
                Go beyond a question bank. Review where you lose marks, revisit difficult topics and
                practice with a clear next step.
              </p>
              <Link className="button primary" href="/gate">
                Enter GATE command center
              </Link>
            </div>
            <div className="feature-list">
              {[
                "MCQ, MSQ & numerical answers",
                "Timed practice tests",
                "Topic mastery tracking",
                "A personal mistake book",
                "Adaptive practice priorities",
                "A manageable revision plan",
              ].map((s) => (
                <div key={s}>
                  <Check />
                  {s}
                </div>
              ))}
              <p className="tiny" style={{ gridColumn: "1/-1", margin: "10px 0 0" }}>
                The starter bank contains original practice questions. Official PYQs can be added
                through the authorized-source import workflow.
              </p>
            </div>
          </section>
          <section className="section">
            <div className="section-head">
              <div>
                <div className="eyebrow">Progress that means something</div>
                <h2>From “I wonder” to “I built it.”</h2>
              </div>
            </div>
            <div className="grid grid-4 steps">
              {[
                ["01", "Learn", "Build understanding with focused lessons and worked examples."],
                ["02", "Practice", "Test your reasoning, review mistakes, and try again."],
                ["03", "Build", "Turn what you know into projects you can share."],
                ["04", "Master", "Track real progress, earn XP, and choose your next challenge."],
              ].map(([n, t, d]) => (
                <div className="card step" key={n}>
                  <span>{n}</span>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </div>
              ))}
            </div>
          </section>
          <section className="grid grid-2">
            <div className="card">
              <Layers className="accent" style={{ marginBottom: 20 }} />
              <h2>A path, not a pile of tabs.</h2>
              <p>
                Follow connected foundations for full stack development, AI engineering or GATE
                computer science.
              </p>
              <Link className="button secondary" href="/learning-paths">
                Explore learning paths
              </Link>
            </div>
            <div className="card">
              <BrainCircuit className="accent" style={{ marginBottom: 20 }} />
              <h2>Think it through with a tutor.</h2>
              <p>
                Ask for an explanation, a hint or a study plan. The local experience includes
                clearly labeled study prompts until an AI provider is connected.
              </p>
              <Link className="button secondary" href="/ai-tutor">
                Open the tutor
              </Link>
            </div>
          </section>
          <section className="section faq">
            <div className="eyebrow">A few things to know</div>
            <h2>Your questions, answered.</h2>
            {[
              [
                "Can I start as a complete beginner?",
                "Yes. The foundation courses introduce concepts through short readings, examples and knowledge checks. Choose Beginner in your learning preferences.",
              ],
              [
                "Are the GATE questions official previous-year questions?",
                "The initial questions are original Codeverse practice material and are labeled PRACTICE. Administrators can import authorized official questions with source metadata and a verification workflow.",
              ],
              [
                "What does a certificate represent?",
                "A Codeverse completion certificate records that you completed the course lessons and passed its knowledge checkpoint. It is not an accredited qualification.",
              ],
              [
                "Does the platform predict my official GATE score?",
                "No. After at least three completed practice tests, an estimate summarizes your recent normalized practice performance. It is not an official score or rank prediction.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
            <GateDisclaimer />
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
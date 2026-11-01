import Link from "next/link";
import { redirect } from "next/navigation";
import { Flame, Zap, BookOpen, Target, Play, Sparkles, ChevronRight, Orbit } from "lucide-react";
import { pageUser } from "@/server/session";
import { db } from "@/server/db";
import { Heading, Stat, Card, Progress, Empty, Badge } from "@/components/ui";
import { nextLevelXP, activityDay } from "@/lib/learning";
import { courseRequirements } from "@/server/course-progress";
import { rankCourses } from "@/lib/recommendations";
export default async function Dashboard() {
  const user = await pageUser();
  if (!user.profile?.onboardingComplete) redirect("/onboarding");
  const [enrollments, completed, xp, achievements, mastery, notebookCount, sourceCount, resourceCount] = await Promise.all([
    db.enrollment.findMany({
      where: { userId: user.id },
      include: {
        course: {
          include: {
            modules: {
              where: { status: "PUBLISHED" },
              orderBy: { position: "asc" },
              include: {
                lessons: {
                  where: { status: "PUBLISHED" },
                  orderBy: { position: "asc" },
                  include: { progress: { where: { userId: user.id } } },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.lessonProgress.count({ where: { userId: user.id } }),
    db.xPTransaction.findMany({
      where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 7 * 86400000) } },
    }),
    db.userAchievement.findMany({
      where: { userId: user.id },
      include: { achievement: true },
      take: 3,
      orderBy: { createdAt: "desc" },
    }),
    db.gateTopicMastery.findMany({
      where: { userId: user.id },
      include: { topic: true },
      orderBy: { mastery: "asc" },
      take: 3,
    }),
    db.studyNotebook.count({ where: { userId: user.id } }),
    db.studySource.count({ where: { notebook: { userId: user.id } } }),
    db.studyResource.count({ where: { notebook: { userId: user.id } } }),
  ]);
  const courses = enrollments
    .filter((e) => !e.completedAt || e.course.curriculumState === "PARTIAL")
    .slice(0, 2);
  const profile = user.profile;
  const recommended = rankCourses(
    await db.course.findMany({ where: { published: true } }),
    profile.goals,
    profile.experience,
    enrollments.map((e) => e.courseId),
  )[0];
  const summaries = new Map(
    await Promise.all(
      enrollments.map(
        async (e) => [e.courseId, await courseRequirements(user.id, e.courseId)] as const,
      ),
    ),
  );
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.now() - (6 - i) * 86400000);
    return {
      day: new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "Asia/Kolkata" }).format(
        date,
      ),
      xp: xp
        .filter((x) => activityDay(x.createdAt) === activityDay(date))
        .reduce((s, x) => s + x.amount, 0),
    };
  });
  const max = Math.max(...days.map((d) => d.xp), 1);
  const gate = profile.goals.includes("GATE");
  return (
    <>
      <Heading
        eyebrow="Your learning overview"
        title={`Welcome back, ${user.name.split(" ")[0]}.`}
        description="A little more curious. A little more capable. Let’s keep going."
        action={
          <Link href="/courses" className="button secondary">
            Explore courses
          </Link>
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link className="card p-4 rounded-2xl border border-[var(--line)] bg-[var(--panel)] hover:border-indigo-500/50 hover:shadow-md transition-all group" href="/practice#coding-assistant">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center text-xs font-bold border border-indigo-500/20 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              &lt;/&gt;
            </span>
            <strong className="text-xs md:text-sm font-bold text-[var(--text)]">AI Coding Assistant</strong>
          </div>
          <p className="text-[11px] text-[var(--muted)]">Review & debug code in the playground</p>
        </Link>
        <Link className="card p-4 rounded-2xl border border-[var(--line)] bg-[var(--panel)] hover:border-indigo-500/50 hover:shadow-md transition-all group" href="/notebooks">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center text-xs font-bold border border-indigo-500/20 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Sparkles className="w-4 h-4" />
            </span>
            <strong className="text-xs md:text-sm font-bold text-[var(--text)]">AI Study Notebook</strong>
          </div>
          <p className="text-[11px] text-[var(--muted)]">
            {notebookCount
              ? `${notebookCount} active notebook${notebookCount > 1 ? "s" : ""}`
              : "Learn with source-grounded AI"}
          </p>
        </Link>
        <Link className="card p-4 rounded-2xl border border-[var(--line)] bg-[var(--panel)] hover:border-indigo-500/50 hover:shadow-md transition-all group" href="/notebooks#my-notebooks">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center text-xs font-bold border border-indigo-500/20 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <BookOpen className="w-4 h-4" />
            </span>
            <strong className="text-xs md:text-sm font-bold text-[var(--text)]">My Sources</strong>
          </div>
          <p className="text-[11px] text-[var(--muted)]">
            {sourceCount
              ? `${sourceCount} indexed document${sourceCount > 1 ? "s" : ""}`
              : "Private grounded knowledge library"}
          </p>
        </Link>
        <Link className="card p-4 rounded-2xl border border-[var(--line)] bg-[var(--panel)] hover:border-indigo-500/50 hover:shadow-md transition-all group" href="/notebooks#my-notebooks">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center text-xs font-bold border border-indigo-500/20 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Target className="w-4 h-4" />
            </span>
            <strong className="text-xs md:text-sm font-bold text-[var(--text)]">Study Resources</strong>
          </div>
          <p className="text-[11px] text-[var(--muted)]">
            {resourceCount
              ? `${resourceCount} notes, cards & quizzes`
              : "Saved flashcards & revision sheets"}
          </p>
        </Link>
      </div>
      <div className="grid grid-4">
        <Stat
          label="Learning streak"
          value={
            <>
              {profile.streak} <span style={{ fontSize: "1rem", fontWeight: 400 }}>days</span>
            </>
          }
          detail="Built one day at a time"
          icon={<Flame />}
        />
        <Stat
          label="Total experience"
          value={profile.totalXP.toLocaleString()}
          detail={`${Math.max(0, nextLevelXP(profile.currentLevel) - profile.totalXP)} XP to your next level`}
          icon={<Zap />}
        />
        <Stat
          label="Lessons completed"
          value={completed}
          detail={`${enrollments.filter((e) => e.completedAt && e.course.curriculumState !== "PARTIAL").length} courses completed`}
          icon={<BookOpen />}
        />
        <Stat
          label="Explorer level"
          value={String(profile.currentLevel).padStart(2, "0")}
          detail="Keep learning to level up"
          icon={<Target />}
        />
      </div>
      <div className="dashboard-grid">
        <div className="stack">
          <section>
            <div className="row between" style={{ marginBottom: 18 }}>
              <h2 style={{ margin: 0 }}>Continue your journey</h2>
              <Link href="/my-learning" className="text-link">
                My learning
              </Link>
            </div>
            <div className="stack">
              {courses.length ? (
                courses.map((e) => {
                  const lessons = e.course.modules.flatMap((m) => m.lessons);
                  const done = lessons.filter((l) => l.progress.length).length;
                  const summary = summaries.get(e.courseId)!;
                  const next = lessons.find((l) => l.id === summary.resumeLessonId);
                  const progress = summary.percent;
                  return (
                    <Card key={e.id} className="continue-card">
                      <div className="continue-art">
                        {e.course.skills[0] === "Python" ? "Py" : "</>"}
                      </div>
                      <div>
                        <Badge tone="violet">{e.course.level}</Badge>
                        <h3>{e.course.title}</h3>
                        <p>{next?.title}</p>
                        <p className="tiny">
                          {summary.completedModules}/{summary.modules.length} published modules
                          complete
                          {e.course.curriculumState === "PARTIAL"
                            ? " · Full course in development"
                            : ""}
                        </p>
                        <div className="row between tiny muted">
                          <span>
                            {done} of {lessons.length} lessons
                          </span>
                          <span>{progress}%</span>
                        </div>
                        <Progress value={progress} />
                      </div>
                      <Link
                        className="button secondary small"
                        href={
                          next ? `/learn/${e.course.slug}/${next.id}` : `/courses/${e.course.slug}`
                        }
                      >
                        <Play size={13} />
                        Resume
                      </Link>
                    </Card>
                  );
                })
              ) : (
                <Card>
                  <Empty
                    title="Your first course is waiting."
                    description="Pick a foundation course and turn curiosity into progress."
                    href="/courses"
                    label="Find your first course"
                  />
                </Card>
              )}
            </div>
          </section>
          <Card>
            <div className="row between">
              <h2 style={{ margin: 0 }}>Your learning rhythm</h2>
              <Badge>Last 7 days</Badge>
            </div>
            <div className="row between" style={{ marginTop: 15 }}>
              <span className="muted tiny">Experience earned through completed work</span>
              <b className="accent">{xp.reduce((s, x) => s + x.amount, 0)} XP</b>
            </div>
            <div className="activity-bars" aria-label="XP earned by day">
              {days.map((d, i) => (
                <div key={i} className="activity-column">
                  <div
                    style={{ height: `${Math.max(2, (d.xp / max) * 100)}px` }}
                    title={`${d.day}: ${d.xp} XP`}
                  />
                  <span>{d.day}</span>
                  <span>{d.xp}</span>
                </div>
              ))}
            </div>
          </Card>
          {gate && (
            <Card>
              <div className="row between">
                <h2 style={{ margin: 0 }}>Your GATE focus</h2>
                <Link href="/gate" className="text-link">
                  Command center
                </Link>
              </div>
              {mastery.length ? (
                mastery.map((m) => (
                  <div className="list-row" key={m.id}>
                    <div>
                      <h3>{m.topic.name}</h3>
                      <p>
                        {Math.round((m.correct / m.attempted) * 100)}% accuracy across {m.attempted}{" "}
                        attempts
                      </p>
                    </div>
                    <Link href={`/gate/pyq?topic=${m.topicId}`} className="button secondary small">
                      Practice
                    </Link>
                  </div>
                ))
              ) : (
                <Empty
                  title="Find your starting point."
                  description="A short diagnostic will help you decide what to practice next."
                  href="/gate/mock-tests"
                  label="Take the diagnostic"
                />
              )}
            </Card>
          )}
        </div>
        <div className="stack dashboard-side">
          {recommended && (
            <Card>
              <div className="eyebrow">Selected for your goals</div>
              <h3>{recommended.title}</h3>
              <p className="tiny">{recommended.subtitle}</p>
              <p className="tiny muted">Recommended from your interests and experience level.</p>
              <Link className="button secondary" href={`/courses/${recommended.slug}`}>
                Explore this course
              </Link>
            </Card>
          )}
          <Card className="challenge">
            <div className="row between">
              <div className="challenge-icon">
                <Sparkles size={22} />
              </div>
              <Badge tone="violet">TODAY’S FOCUS</Badge>
            </div>
            <h3>{gate ? "A question worth thinking about." : "Make something small."}</h3>
            <p>
              {gate
                ? "Try the daily practice set. Focus on your reasoning, then review the explanation."
                : "Explore the coding playground and build an accessible page with HTML and CSS."}
            </p>
            <div className="row tiny muted">
              <Zap size={14} />
              XP for your first correct answer
            </div>
            <Link className="button primary" href={gate ? "/gate/daily-challenge" : "/practice"}>
              {gate ? "Start daily practice" : "Open playground"}
            </Link>
          </Card>
          <Card>
            <h2>Recent achievements</h2>
            {achievements.length ? (
              achievements.map((a) => (
                <div className="list-row" key={a.id}>
                  <div className="row">
                    <Orbit className="accent" size={22} />
                    <div>
                      <h3>{a.achievement.title}</h3>
                      <p>{a.achievement.description}</p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="tiny">
                Complete your first lesson to unlock First Step. Your achievements will appear here.
              </p>
            )}
            <Link className="text-link row" href="/achievements">
              View all achievements
              <ChevronRight size={14} />
            </Link>
          </Card>
          <Card>
            <div className="eyebrow">Your daily intention</div>
            <h3>{profile.dailyMinutes} minutes of possibility.</h3>
            <p className="tiny">
              Your goal is a guide. Start where you are, and come back when you can.
            </p>
            <Link className="text-link" href="/settings">
              Adjust your learning goals
            </Link>
          </Card>
        </div>
      </div>
    </>
  );
}

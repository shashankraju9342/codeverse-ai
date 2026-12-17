import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import {
  Flame,
  BookOpen,
  Play,
  Sparkles,
  ChevronRight,
  Trophy,
  Layers,
  Code2,
  Files,
  Star,
} from "lucide-react";
import { pageUser } from "@/server/session";
import { db } from "@/server/db";
import { Card, Progress, Empty, Badge, CourseCard } from "@/components/ui";
import { nextLevelXP, activityDay } from "@/lib/learning";
import { courseRequirements } from "@/server/course-progress";
import { rankCourses } from "@/lib/recommendations";
export default async function Dashboard() {
  const user = await pageUser();
  if (!user.profile?.onboardingComplete) redirect("/onboarding");
  const [
    enrollments,
    completed,
    xp,
    achievements,
    mastery,
    notebookCount,
    sourceCount,
    resourceCount,
  ] = await Promise.all([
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
  const recommendations = rankCourses(
    await db.course.findMany({ where: { published: true } }),
    profile.goals,
    profile.experience,
    enrollments.map((e) => e.courseId),
  );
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
    <div className="dashboard-reference-grid">
      <div className="stack">
        <section className="dashboard-welcome" aria-label="Welcome back">
          <Image src="/images/pixel/learning-arcade.svg" alt="" width={116} height={116} priority />
          <h1 className="dashboard-welcome-message">
            Welcome back <strong>{user.name}</strong>, start learning something new!
          </h1>
        </section>
        <section>
          <div className="dashboard-section-heading">
            <h2 style={{ fontSize: 36, margin: 0 }}>Your enrolled courses</h2>
            <Link className="text-link" href="/my-learning">
              View all
            </Link>
          </div>
          <div className="stack">
            {courses.length ? (
              courses.map((enrollment) => {
                const progress = summaries.get(enrollment.courseId)!;
                const lessons = enrollment.course.modules.flatMap((module) => module.lessons);
                const done = lessons.filter((lesson) => lesson.progress.length).length;
                const next = lessons.find((lesson) => lesson.id === progress.resumeLessonId);
                return (
                  <Card className="continue-card" key={enrollment.id}>
                    <div className="continue-art">
                      <Image src="/images/pixel/quest-books.svg" alt="" width={82} height={82} />
                    </div>
                    <div>
                      <Badge tone="violet">{enrollment.course.level}</Badge>
                      <h3>{enrollment.course.title}</h3>
                      <p>{next?.title ?? "Review your published lessons"}</p>
                      <p className="tiny">
                        {progress.completedModules}/{progress.modules.length} published modules
                        complete
                        {enrollment.course.curriculumState === "PARTIAL"
                          ? " · Full course in development"
                          : ""}
                      </p>
                      <div className="row between tiny">
                        <span>
                          {done} of {lessons.length} lessons
                        </span>
                        <b>{progress.percent}%</b>
                      </div>
                      <Progress value={progress.percent} />
                    </div>
                    <Link
                      className="button primary small"
                      href={
                        next
                          ? `/learn/${enrollment.course.slug}/${next.id}`
                          : `/courses/${enrollment.course.slug}`
                      }
                    >
                      <Play size={13} /> Resume
                    </Link>
                  </Card>
                );
              })
            ) : (
              <Card className="dashboard-enrolled-empty">
                <Empty
                  title="Your first course is waiting."
                  description="You don't have any enrolled courses. Pick a foundation and start your adventure."
                  href="/courses"
                  label="Browse all courses"
                />
              </Card>
            )}
          </div>
        </section>
        <section>
          <div className="dashboard-section-heading">
            <h2>Explore other courses</h2>
            <Link className="button primary small" href="/courses">
              View all
            </Link>
          </div>
          <div className="grid dashboard-recommended">
            {recommendations.slice(0, 2).map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
          {!recommendations.length && (
            <Card>
              <p>You’ve explored the available courses. Revisit a favorite or try a project.</p>
              <Link className="text-link" href="/projects">
                Explore projects
              </Link>
            </Card>
          )}
        </section>
        <section>
          <div className="dashboard-section-heading">
            <h2>Your learning toolkit</h2>
          </div>
          <div className="dashboard-tools">
            <Link className="card" href="/practice#coding-assistant">
              <Code2 />
              <div>
                <strong>AI Coding Assistant</strong>
                <p className="tiny">Review code with Cursor</p>
              </div>
            </Link>
            <Link className="card" href="/notebooks">
              <BookOpen />
              <div>
                <strong>AI Study Notebook</strong>
                <p className="tiny">
                  {notebookCount
                    ? `${notebookCount} active notebooks`
                    : "Learn from your materials"}
                </p>
              </div>
            </Link>
            <Link className="card" href="/notebooks#my-notebooks">
              <Files />
              <div>
                <strong>My sources</strong>
                <p className="tiny">{sourceCount} indexed documents</p>
              </div>
            </Link>
            <Link className="card" href="/notebooks#my-notebooks">
              <Layers />
              <div>
                <strong>Saved study resources</strong>
                <p className="tiny">{resourceCount} notes, cards & quizzes</p>
              </div>
            </Link>
          </div>
        </section>
        <Card className="dashboard-rhythm">
          <div className="row between wrap">
            <h2 style={{ margin: 0 }}>Your learning rhythm</h2>
            <Badge>Last 7 days</Badge>
          </div>
          <div className="row between" style={{ marginTop: 15 }}>
            <span className="muted tiny">Experience earned through completed work</span>
            <b className="accent">{xp.reduce((sum, entry) => sum + entry.amount, 0)} XP</b>
          </div>
          <div className="activity-bars" aria-label="XP earned by day">
            {days.map((day, index) => (
              <div key={index} className="activity-column">
                <div
                  style={{ height: `${Math.max(2, (day.xp / max) * 100)}px` }}
                  title={`${day.day}: ${day.xp} XP`}
                />
                <span>{day.day}</span>
                <span>{day.xp}</span>
              </div>
            ))}
          </div>
        </Card>
        {gate && (
          <Card>
            <div className="row between wrap">
              <h2>Your GATE focus</h2>
              <Link href="/gate" className="text-link">
                Command center
              </Link>
            </div>
            {mastery.length ? (
              mastery.map((item) => (
                <div className="list-row" key={item.id}>
                  <div>
                    <h3>{item.topic.name}</h3>
                    <p>
                      {Math.round((item.correct / item.attempted) * 100)}% accuracy across{" "}
                      {item.attempted} attempts
                    </p>
                  </div>
                  <Link href={`/gate/pyq?topic=${item.topicId}`} className="button secondary small">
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
      <aside className="stack" aria-label="Your learning profile">
        <section className="dashboard-profile">
          <div className="dashboard-profile-user">
            <Image src="/images/pixel/learning-arcade.svg" alt="" width={58} height={58} />
            <div>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
          </div>
          <div className="dashboard-profile-stats">
            <div>
              <Star />
              <div>
                <b>{profile.totalXP.toLocaleString()}</b>
                <span>Total XP</span>
              </div>
            </div>
            <div>
              <Trophy />
              <div>
                <b>{achievements.length}</b>
                <span>Recent badges</span>
              </div>
            </div>
            <div>
              <Flame />
              <div>
                <b>{profile.streak}</b>
                <span>Daily streak</span>
              </div>
            </div>
            <div>
              <BookOpen />
              <div>
                <b>{completed}</b>
                <span>Lessons completed</span>
              </div>
            </div>
          </div>
          <p className="tiny" style={{ margin: "24px 0 0" }}>
            Level {profile.currentLevel} ·{" "}
            {Math.max(0, nextLevelXP(profile.currentLevel) - profile.totalXP)} XP to your next level
          </p>
        </section>
        <section className="dashboard-quest">
          <Sparkles />
          <h2>{gate ? "Your daily challenge" : "Build something new"}</h2>
          <p>
            {gate
              ? "Try the daily practice set. Focus on your reasoning, then review the explanation."
              : "Turn what you've learned into something real. Your coding playground is ready."}
          </p>
          <Link className="button primary" href={gate ? "/gate/daily-challenge" : "/practice"}>
            {gate ? "Start daily practice" : "Open playground"}
          </Link>
        </section>
        <Card>
          <h2>Recent achievements</h2>
          {achievements.length ? (
            achievements.map((entry) => (
              <div className="list-row" key={entry.id}>
                <div className="row">
                  <Trophy className="accent" size={24} />
                  <div>
                    <h3>{entry.achievement.title}</h3>
                    <p>{entry.achievement.description}</p>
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
            View all achievements <ChevronRight size={14} />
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
      </aside>
    </div>
  );
}

import Link from "next/link";
import { pageUser } from "@/server/session";
import { db } from "@/server/db";
import { Heading, Empty } from "@/components/ui";
import { GateNav } from "@/components/gate-nav";
import { PracticePlayer } from "./practice-player";
import { practiceQuestions } from "@/server/practice-query";
export async function PracticePage({
  params,
  smart = false,
  daily = false,
}: {
  params: Record<string, string | undefined>;
  smart?: boolean;
  daily?: boolean;
}) {
  const user = await pageUser();
  const [data, subjects] = await Promise.all([
    practiceQuestions(user.id, params, smart, daily),
    db.gateSubject.findMany({ include: { topics: true }, orderBy: { position: "asc" } }),
  ]);
  const path = smart ? "/gate/smart-practice" : daily ? "/gate/daily-challenge" : "/gate/pyq";
  const pageHref = (page: number) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
    query.set("page", String(page));
    return `${path}?${query}`;
  };
  return (
    <>
      <Heading
        eyebrow="GATE CS · Deliberate practice"
        title={
          smart
            ? "The right next question."
            : daily
              ? "Your daily five."
              : "Understand. Solve. Repeat."
        }
        description={
          smart
            ? "Rule-based priorities favor weak topics, due revision, mistakes and unseen questions."
            : daily
              ? "A rotating set of five original questions. Your first correct answer earns XP."
              : "Explore original practice questions and authorized PYQs as they are added."
        }
      />
      <GateNav active={path} />
      <p className="notice">
        Demo and original practice questions are labelled by source. They are not official
        previous-year questions. Wrong MCQs deduct the displayed penalty; MSQ has exact-set scoring
        and no partial credit; MSQ/NAT have no negative marking.
      </p>
      <form className="filter-bar">
        <label>
          Subject
          <select name="subject" defaultValue={params.subject ?? ""}>
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Topic
          <select name="topic" defaultValue={params.topic ?? ""}>
            <option value="">All topics</option>
            {subjects
              .flatMap((s) => s.topics)
              .map((t) => (
                <option value={t.id} key={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Type
          <select name="type" defaultValue={params.type ?? ""}>
            <option value="">All types</option>
            {["MCQ", "MSQ", "NAT"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          History
          <select name="status" defaultValue={params.status ?? ""}>
            <option value="">All questions</option>
            {["unattempted", "attempted", "correct", "incorrect", "bookmarked"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        {smart ? (
          <label>
            Session size
            <select name="count" defaultValue={params.count ?? "10"}>
              {[5, 10, 20, 30].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        ) : null}
        <label>
          Difficulty
          <select name="difficulty" defaultValue={params.difficulty ?? ""}>
            <option value="">All difficulties</option>
            {["Easy", "Medium", "Hard"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Exam year
          <input
            name="year"
            type="number"
            min="1990"
            max="2100"
            placeholder="Any year"
            defaultValue={params.year ?? ""}
          />
        </label>
        {
          <label>
            Source
            <select name="source" defaultValue={params.source ?? ""}>
              <option value="">All sources</option>
              <option value="PRACTICE">Original practice</option>
              <option value="DEMO">Demo workflow questions</option>
              <option value="SAMPLE">Sample questions</option>
              <option value="OFFICIAL">Official PYQ</option>
            </select>
          </label>
        }
        <button className="button secondary">{smart ? "Build session" : "Apply"}</button>
      </form>
      {data.questions.length ? (
        <PracticePlayer
          key={JSON.stringify(params) + data.questions.map((q) => q.id).join()}
          questions={data.questions}
          bookmarks={data.bookmarks}
          session={smart || daily}
        />
      ) : (
        <Empty
          title="No questions in this selection."
          description="The starter bank contains original practice questions. Try broader filters or return after authorized PYQs are imported."
          href={path}
          label="Clear filters"
        />
      )}
      {!smart && !daily && data.total > 20 && (
        <div className="pagination">
          {data.page > 1 && (
            <Link href={pageHref(data.page - 1)} className="button secondary">
              Previous page
            </Link>
          )}
          <span>
            Page {data.page} · {data.total} matching questions
          </span>
          {data.page * 20 < data.total && (
            <Link href={pageHref(data.page + 1)} className="button secondary">
              Next page
            </Link>
          )}
        </div>
      )}
    </>
  );
}

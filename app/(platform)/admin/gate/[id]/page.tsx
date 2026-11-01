import { notFound } from "next/navigation";
import { adminPageUser } from "@/server/session";
import { db } from "@/server/db";
import { Heading, Card } from "@/components/ui";
import { QuestionEditor } from "@/features/admin/question-editor";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await adminPageUser();
  const { id } = await params;
  const [q, topics] = await Promise.all([
    db.gateQuestion.findUnique({ where: { id } }),
    db.gateTopic.findMany({ select: { id: true, name: true } }),
  ]);
  if (!q) notFound();
  return (
    <>
      <Heading
        title="Question editor"
        description="Changes require a new review before learners can use this question."
      />
      <Card>
        <QuestionEditor
          id={id}
          topics={topics}
          initial={{
            topicId: q.topicId,
            type: q.type,
            text: q.text,
            options: q.options,
            correctOptions: q.correctOptions,
            numericAnswer: q.numericAnswer,
            numericTolerance: q.numericTolerance,
            explanation: q.explanation,
            marks: q.marks,
            negativeMarks: q.negativeMarks,
            difficulty: q.difficulty,
            sourceLabel: q.sourceLabel,
            sourceName: q.sourceName,
            sourceUrl: q.sourceUrl,
            year: q.year,
            paperSet: q.paperSet,
            questionNumber: q.questionNumber,
          }}
        />
      </Card>
    </>
  );
}

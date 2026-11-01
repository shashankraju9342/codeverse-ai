import { adminPageUser } from "@/server/session";
import Link from "next/link";
import { db } from "@/server/db";
import { Heading, Card, Badge } from "@/components/ui";
import { CourseForm } from "@/features/admin/admin-forms";
import { ActionButton } from "@/components/action-button";
export default async function Page() {
  await adminPageUser();
  const [courses, categories] = await Promise.all([
    db.course.findMany({ include: { _count: { select: { modules: true } } } }),
    db.category.findMany(),
  ]);
  return (
    <>
      <Heading
        title="Course content studio."
        description="Create drafts, edit curriculum and publish when the material is ready."
      />
      <div className="grid grid-2">
        <Card>
          <h2>Course library</h2>
          {courses.map((c) => (
            <div className="list-row" key={c.id}>
              <div>
                <Link href={`/admin/courses/${c.id}`}>
                  <h3>{c.title}</h3>
                </Link>
                <Badge tone={c.published ? "green" : ""}>
                  {c.published ? "Published" : "Draft"}
                </Badge>
              </div>
              <ActionButton
                action="admin-publish"
                body={{ id: c.id, published: !c.published }}
                variant="secondary"
              >
                {c.published ? "Unpublish" : "Publish"}
              </ActionButton>
            </div>
          ))}
        </Card>
        <Card>
          <h2>New course</h2>
          <CourseForm categories={categories} />
        </Card>
      </div>
    </>
  );
}

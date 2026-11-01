import { Heading } from "@/components/ui";
import { NotebookWorkspace } from "@/features/notebooks/notebook-workspace";
import { pageUser } from "@/server/session";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await pageUser();
  const { id } = await params;
  return (
    <>
      <Heading
        title="AI Study Notebook"
        description="Read, question, practice and revisit—with your sources alongside you."
      />
      <NotebookWorkspace key={id} notebookId={id} />
    </>
  );
}

import { PracticePage } from "@/features/gate/practice-page";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return <PracticePage params={await searchParams} smart />;
}

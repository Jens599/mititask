import { NewTaskForm } from "@/components/tasks/new-task-form";

export const metadata = {
  title: "New task",
};

export default async function NewTaskPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const selectedDate = typeof params.date === "string" ? params.date : undefined;
  return <NewTaskForm selectedDate={selectedDate} />;
}

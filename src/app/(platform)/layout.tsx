import { getAuthUser } from "@/app/_lib/auth";
import { redirect } from "next/navigation";

export default async function PlatformLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthUser();
  if (!auth) redirect("/");

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <nav className="border-b border-gray-800 px-6 py-4">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <a href="/meeting-notes" className="text-lg font-bold">
            Meeting Mode
          </a>
          <div className="flex gap-4 text-sm">
            <a href="/meeting-notes" className="hover:text-white">
              Meetings
            </a>
          </div>
        </div>
      </nav>
      <main className="max-w-6xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}

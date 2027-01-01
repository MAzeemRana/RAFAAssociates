import { redirect } from "next/navigation";
import { currentUser } from "../../lib/session";

export const metadata = {
  title: 'Saved jobs',
  description: 'The roles you have shortlisted.',
};

export default async function SavedLayout({ children }) {
  if (!(await currentUser())) redirect("/login");
  return children;
}

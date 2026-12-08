import Explorer from "@/components/Explorer";
import { publicClient } from "@/lib/supabase";
import type { Item } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Home() {
  const now = new Date();
  const nowDb = now.toISOString().replace("Z", "");
  let items: Item[] = [];
  let problem: string | null = null;
  try {
    const { data, error } = await publicClient()
      .from("items")
      .select("*")
      .or(`date_start.gte.${nowDb},date_end.gte.${nowDb},date_start.is.null`)
      .limit(500);
    if (error) problem = "Could not load events right now.";
    else items = (data ?? []) as Item[];
  } catch {
    problem = "The site is not connected to its database yet.";
  }

  return (
    <main className="wrap">
      <h1>Nabby</h1>
      <p className="tag">Events near you in Metro Vancouver. Free ones first.</p>
      {problem ? <div className="empty">{problem}</div> : <Explorer items={items} nowIso={now.toISOString()} />}
      <footer>
        Events from <a href="https://604now.com">604 Now</a> and Ticketmaster. Ratings are summarised from public
        posts on r/vancouver using VADER sentiment. Map © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors.
      </footer>
    </main>
  );
}

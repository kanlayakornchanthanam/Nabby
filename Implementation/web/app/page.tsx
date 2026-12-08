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
    const db = publicClient();
    const upcoming = `date_start.gte.${nowDb},date_end.gte.${nowDb},date_start.is.null`;
    // Montréal alone has ~1,800 events: fetch it separately so it can never crowd out British Columbia
    const [bc, mtl] = await Promise.all([
      db.from("items").select("*").or(upcoming).neq("source", "montreal").order("date_start", { ascending: true }).limit(1000),
      db.from("items").select("*").or(upcoming).eq("source", "montreal").order("date_start", { ascending: true }).limit(600),
    ]);
    if (bc.error || mtl.error) problem = "Could not load events right now.";
    else items = [...(bc.data ?? []), ...(mtl.data ?? [])] as Item[];
  } catch {
    problem = "The site is not connected to its database yet.";
  }

  return (
    <div id="top">
      {problem ? <main className="wrap"><div className="empty">{problem}</div></main> : <Explorer items={items} nowIso={now.toISOString()} />}
      <footer className="site-footer" id="about">
        <div className="foot-grid">
          <div>
            <h4>Explore</h4>
            <a href="#results">Upcoming events</a>
            <a href="#top">Back to top</a>
          </div>
          <div>
            <h4>Where the data comes from</h4>
            <a href="https://604now.com" target="_blank" rel="noopener noreferrer">604 Now events calendar</a>
            <a href="https://www.coquitlam.ca/Calendar.aspx" target="_blank" rel="noopener noreferrer">City of Coquitlam events calendar</a>
            <a href="https://donnees.montreal.ca/dataset/evenements-publics" target="_blank" rel="noopener noreferrer">City of Montréal open data (CC BY 4.0)</a>
            <a href="https://vancouverfoodster.com" target="_blank" rel="noopener noreferrer">Vancouver Foodster</a>
            <a href="https://www.vancitybuzz.com" target="_blank" rel="noopener noreferrer">Vancity Buzz (new openings and deals)</a>
            <span>Public posts on r/vancouver and r/montreal</span>
            <span>Google Maps venue ratings</span>
          </div>
          <div>
            <h4>About Nabby</h4>
            <span>A Douglas College data analytics project. Free events first, then everything else.</span>
            <span>Your location stays in your browser. It is sent (rounded to about 1 km, not stored) only if you press a nearby-places button.</span>
          </div>
          <div>
            <h4>Credits</h4>
            <span>Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors</span>
            <span>Sentiment: VADER</span>
          </div>
        </div>
        <p className="legal">© 2026 Nabby · Event details belong to their organizers; follow the links for the official page.</p>
      </footer>
    </div>
  );
}

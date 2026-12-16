import { discoverySources, fetchBoard } from "@/lib/discovery";
import { publicOpenings } from "@/lib/openings";

export async function GET() {
  const feeds = discoverySources().map((source) => ({
    prefix: `${source.provider}-${source.board}-`,
    name: source.company,
    load: () => fetchBoard(source),
  }));
  if (process.env.PUBLIC_JOB_FEED !== "off") {
    feeds.push({prefix:"simplify-", name:"Simplify", load:publicOpenings});
  }
  const results = await Promise.allSettled(feeds.map((feed) => feed.load()));
  const boards = results.flatMap((result, index) => result.status === "fulfilled"
    ? [{prefix:feeds[index].prefix, jobs:result.value}] : []);
  const unavailable = results.flatMap((result, index) => result.status === "rejected" ? [feeds[index].name] : []);
  return Response.json({boards, unavailable, configured:feeds.length > 0}, { status:feeds.length && !boards.length ? 502 : 200 });
}

import { discoverySources, fetchBoard } from "@/lib/discovery";

export async function GET() {
  const sources = discoverySources();
  const results = await Promise.allSettled(sources.map(fetchBoard));
  const boards = results.flatMap((result, index) => result.status === "fulfilled"
    ? [{prefix:`${sources[index].provider}-${sources[index].board}-`, jobs:result.value}] : []);
  const unavailable = results.flatMap((result, index) => result.status === "rejected" ? [sources[index].company] : []);
  return Response.json({boards, unavailable, configured:sources.length > 0}, { status:sources.length && !boards.length ? 502 : 200 });
}

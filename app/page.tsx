import { connection } from "next/server";
import { JobPilot } from "@/components/job-pilot";

export default async function Page() {
  await connection();
  return <JobPilot localAI={Boolean(process.env.LOCALAI_BASE_URL && process.env.LOCALAI_MODEL)} discoveryConfigured={process.env.PUBLIC_JOB_FEED !== "off" || Boolean(process.env.AUTHORIZED_JOB_BOARDS)} />;
}

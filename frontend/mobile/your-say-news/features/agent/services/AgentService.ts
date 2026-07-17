import Constants from "expo-constants";
import { YsnHttpClient } from "@/features/auth";
import type { AgentJob } from "../types";

const extra = Constants.expoConfig?.extra ?? {};
const AGENT_URL = `${extra.POST_SERVICE_HOST}${extra.POST_SERVICE_PORT}/agent/jobs`;

export async function startJob(prompt: string): Promise<AgentJob> {
  const { data } = await YsnHttpClient.getSecure().post<AgentJob>(AGENT_URL, { request: prompt });
  return data;
}

export async function pollJob(jobId: string): Promise<AgentJob> {
  const { data } = await YsnHttpClient.getSecure().get<AgentJob>(`${AGENT_URL}/${jobId}`);
  return data;
}

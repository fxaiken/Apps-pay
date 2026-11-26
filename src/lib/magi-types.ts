export type JobStatus = "queued" | "running" | "done" | "failed";

export interface RemoteJob {
  id: string;
  prompt: string;
  seed: number;
  status: JobStatus;
  created_at: number;
  started_at: number | null;
  finished_at: number | null;
  error: string | null;
  has_video: boolean;
  position?: number;
}

export interface StoredJob {
  id: string;
  prompt: string;
  seed: number;
  status: JobStatus;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  error: string | null;
  hasImage: boolean;
  position?: number;
}

export interface ServerStatus {
  configured: boolean;
  online: boolean;
  queue?: number;
}

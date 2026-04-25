const KIE_API_URL = process.env.KIE_API_URL || "https://api.kie.ai";

function getApiKey(): string {
  const key = process.env.KIE_API_KEY;
  if (!key) throw new Error("KIE_API_KEY is not set");
  return key;
}

export interface CreateTaskParams {
  modelId: string;
  prompt: string;
  negativePrompt?: string;
  aspectRatio?: string;
  quality?: string;
  batchSize?: number;
  seed?: string;
  extraParams?: Record<string, unknown>;
}

export interface CreateTaskResponse {
  code: number;
  data: {
    taskId: string;
  };
  message?: string;
}

export interface TaskRecord {
  taskId: string;
  status: "pending" | "processing" | "completed" | "failed";
  progress?: number;
  images?: Array<{
    url: string;
    width: number;
    height: number;
  }>;
  errorMessage?: string;
}

export interface RecordInfoResponse {
  code: number;
  data: TaskRecord;
  message?: string;
}

export class KieApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public responseBody?: string
  ) {
    super(message);
    this.name = "KieApiError";
  }

  get isRetryable(): boolean {
    return this.statusCode >= 500 || this.statusCode === 0;
  }
}

async function kieRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${KIE_API_URL}/${path.replace(/^\//, "")}`;
  const apiKey = getApiKey();

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...options.headers,
      },
    });
  } catch (err) {
    throw new KieApiError(
      `Network error: ${err instanceof Error ? err.message : String(err)}`,
      0
    );
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new KieApiError(
      `Kie.ai API error ${response.status}: ${body}`,
      response.status,
      body
    );
  }

  return response.json() as Promise<T>;
}

export async function createTask(
  params: CreateTaskParams
): Promise<CreateTaskResponse> {
  const body: Record<string, unknown> = {
    modelId: params.modelId,
    prompt: params.prompt,
    aspectRatio: params.aspectRatio || "1:1",
    quality: params.quality || "1K",
    batchSize: params.batchSize || 4,
  };

  if (params.negativePrompt) body.negativePrompt = params.negativePrompt;
  if (params.seed) body.seed = params.seed;
  if (params.extraParams) Object.assign(body, params.extraParams);

  return kieRequest<CreateTaskResponse>("api/v1/jobs/createTask", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function getTaskStatus(
  taskId: string
): Promise<RecordInfoResponse> {
  return kieRequest<RecordInfoResponse>(
    `api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`
  );
}

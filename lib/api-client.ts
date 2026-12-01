export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Handle network failures and HTML error pages as well as JSON API errors. */
export async function requestJson<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new ApiError(
      "Could not reach the app. Check your connection and try again.",
      0,
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status === 401
        ? "Your session has expired. Please sign in again."
        : typeof data?.error === "string"
          ? data.error
          : "The server could not complete this request. Please try again.",
      response.status,
    );
  }
  if (!data || typeof data !== "object")
    throw new ApiError(
      "The server returned an unexpected response. Please retry.",
      response.status,
    );
  return data as T;
}

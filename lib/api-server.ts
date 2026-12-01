import { NextResponse } from "next/server";

export class RequestError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = "INVALID_REQUEST",
  ) {
    super(message);
  }
}

export async function readJsonBody(
  request: Request,
): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new RequestError("Send a valid JSON request.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestError("The request must contain a JSON object.");
  }
  return body as Record<string, unknown>;
}

/** Never send credentials, connection strings or raw database errors to a browser. */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof RequestError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }
  const failure = error as {
    name?: string;
    code?: string | number;
    message?: string;
    cause?: { code?: string };
  };
  const name = failure?.name ?? "Error";
  const code = failure?.code ?? failure?.cause?.code;
  console.error("API request failed", { name, code });
  let message = "Could not complete this request. Please try again.";
  let status = 500;
  let publicCode = "REQUEST_FAILED";
  if (code === 18 || code === "AuthenticationFailed") {
    message =
      "The guest database could not sign in. Ask the team to check its database credentials.";
    status = 503;
    publicCode = "DATABASE_AUTH_FAILED";
  } else if (code === 13 || code === "Unauthorized") {
    message =
      "The database account does not have permission to manage this event’s guest list.";
    status = 503;
    publicCode = "DATABASE_ACCESS_DENIED";
  } else if (
    name === "MongoParseError" ||
    failure?.message === "MONGODB_URI is not set"
  ) {
    message =
      "The guest database is not configured correctly. Ask the team to check the deployment settings.";
    status = 503;
    publicCode = "DATABASE_CONFIG_ERROR";
  } else if (code === 11000) {
    message =
      "A ticket code conflicted with an existing ticket. Please try again.";
    status = 409;
    publicCode = "TICKET_CONFLICT";
  } else if (
    /Mongo|BSON/.test(name) ||
    ["ENOTFOUND", "ECONNREFUSED", "ETIMEDOUT", "EAI_AGAIN"].includes(
      String(code),
    )
  ) {
    message =
      "The guest database is unavailable. Please retry; if this continues, ask the team to check database access.";
    status = 503;
    publicCode = "DATABASE_UNAVAILABLE";
  }
  return NextResponse.json({ error: message, code: publicCode }, { status });
}

export async function apiRoute(
  action: () => Promise<Response>,
): Promise<Response> {
  try {
    return await action();
  } catch (error) {
    return errorResponse(error);
  }
}

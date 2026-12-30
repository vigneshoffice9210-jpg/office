/** Kept apart from http.ts so code used by the socket server doesn't load next/server. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export const notFound = (what = "That page or item") => new ApiError(404, "not_found", `${what} could not be found.`);

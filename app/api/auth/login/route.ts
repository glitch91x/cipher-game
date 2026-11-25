import { NextResponse } from "next/server";

import { setSessionCookie } from "@/lib/auth";
import { getAdminClient } from "@/lib/supabase/admin";
import { errorResponse, isSameOrigin, readJsonObject } from "@/lib/http";
import {
  normalizeCollegeId,
  normalizeUsername,
  validateCollegeId,
  validateUsername,
} from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return errorResponse("This request did not originate from the archive.", 403);
  }

  const body = await readJsonObject(request);
  if (!body) return errorResponse("A valid request body is required.", 400);

  const collegeId =
    typeof body.collegeId === "string" ? normalizeCollegeId(body.collegeId) : "";
  const username = typeof body.username === "string" ? normalizeUsername(body.username) : "";

  const collegeIdError = validateCollegeId(collegeId);
  if (collegeIdError) {
    return errorResponse("Enter a valid college ID.", 400, {
      fieldErrors: { collegeId: collegeIdError },
    });
  }

  if (username) {
    const usernameError = validateUsername(username);
    if (usernameError) {
      return errorResponse("Enter a valid username.", 400, {
        fieldErrors: { username: usernameError },
      });
    }
  }

  const { data, error } = await getAdminClient()
    .from("profiles")
    .select("id, username, college_id")
    .eq("college_id", collegeId)
    .maybeSingle();

  if (error) {
    console.error("Login lookup failed", error);
    return errorResponse("Login is temporarily unavailable.", 500);
  }

  if (!data) {
    return errorResponse("No account was found for that college ID.", 401, {
      fieldErrors: { collegeId: "No account found for this ID." },
    });
  }

  if (username && String(data.username).toLowerCase() !== username.toLowerCase()) {
    return errorResponse("That username does not match this college ID.", 401, {
      fieldErrors: { username: "Username does not match this ID." },
    });
  }

  await setSessionCookie(data.id as string);

  return NextResponse.json(
    { user: { id: data.id, username: data.username } },
    { headers: { "Cache-Control": "no-store" } }
  );
}

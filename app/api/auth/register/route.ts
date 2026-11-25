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

  const username = typeof body.username === "string" ? normalizeUsername(body.username) : "";
  const collegeId =
    typeof body.collegeId === "string" ? normalizeCollegeId(body.collegeId) : "";

  const fieldErrors: Record<string, string> = {};
  const usernameError = validateUsername(username);
  const collegeIdError = validateCollegeId(collegeId);
  if (usernameError) fieldErrors.username = usernameError;
  if (collegeIdError) fieldErrors.collegeId = collegeIdError;

  if (Object.keys(fieldErrors).length > 0) {
    return errorResponse("Check the highlighted fields.", 400, { fieldErrors });
  }

  const admin = getAdminClient();

  const [collegeMatch, usernameMatch] = await Promise.all([
    admin.from("profiles").select("id").eq("college_id", collegeId).maybeSingle(),
    admin.from("profiles").select("id").eq("username_key", username.toLowerCase()).maybeSingle(),
  ]);

  if (collegeMatch.error || usernameMatch.error) {
    console.error("Registration lookup failed", collegeMatch.error ?? usernameMatch.error);
    return errorResponse("Registration is temporarily unavailable.", 500);
  }

  if (collegeMatch.data) {
    return errorResponse("This college ID is already registered. Use Log in instead.", 409, {
      fieldErrors: { collegeId: "This college ID already has an account." },
    });
  }

  if (usernameMatch.data) {
    return errorResponse("That username is already taken. Choose another.", 409, {
      fieldErrors: { username: "That username is already taken." },
    });
  }

  const { data, error } = await admin
    .from("profiles")
    .insert({ username, college_id: collegeId })
    .select("id, username, college_id, created_at")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      const [duplicateCollege, duplicateName] = await Promise.all([
        admin.from("profiles").select("id").eq("college_id", collegeId).maybeSingle(),
        admin
          .from("profiles")
          .select("id")
          .eq("username_key", username.toLowerCase())
          .maybeSingle(),
      ]);
      if (duplicateCollege.data) {
        return errorResponse("This college ID is already registered. Use Log in instead.", 409, {
          fieldErrors: { collegeId: "This college ID already has an account." },
        });
      }
      if (duplicateName.data) {
        return errorResponse("That username is already taken. Choose another.", 409, {
          fieldErrors: { username: "That username is already taken." },
        });
      }
    }
    console.error("Registration insert failed", error);
    return errorResponse("Registration could not be completed.", 500);
  }

  if (!data) return errorResponse("Registration could not be completed.", 500);

  await setSessionCookie(data.id as string);

  return NextResponse.json(
    { user: { id: data.id, username: data.username } },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}

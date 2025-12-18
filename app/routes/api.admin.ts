import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { requireUserSession } from "~/utils/session.service";
import { executeWithPermission } from "~/server/reflection-executor.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const session = await requireUserSession(request);
  const userId = session.get("userId");

  const url = new URL(request.url);
  const app_type = url.searchParams.get("app_type");
  const run_type = url.searchParams.get("run_type");

  if (!app_type || !run_type) {
    return Response.json(
      { success: false, message: "Missing params" },
      { status: 400 }
    );
  }

  const data = await executeWithPermission({ userId, app_type, run_type: run_type ?? undefined, });
  return Response.json({ success: true, data });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await requireUserSession(request);
  const userId = session.get("userId");

  const body = await request.json();
  const { app_type, run_type, payload } = body ?? {};

  if (!app_type || !run_type) {
    return Response.json(
      { success: false, message: "Missing params" },
      { status: 400 }
    );
  }

  console.log(")))))))))))", userId, app_type, run_type, payload);


  const data = await executeWithPermission({ userId, app_type, run_type: run_type ?? undefined, payload: Array.isArray(payload) ? payload : [payload], });
  return Response.json({ success: true, data });
};

import { redirect, useLoaderData } from "react-router";
import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useMemo } from "react";
import { ResellerTable } from "~/components/ResellerTable";
import { AppLayout } from "~/components/Layout";
import type { Reseller } from "~/services/ResellerAppService.service";
import { requireUserSession } from "~/utils/session.service";
import { executeWithPermission } from "~/server/reflection-executor.server";

type LoaderData = {
  resellers: Reseller[];
  userId: number;
};

function getParams(request: Request, keys: string[]) {
  const url = new URL(request.url);
  const params: Record<string, string | null> = {};
  for (const key of keys) {
    params[key] = url.searchParams.get(key);
  }
  return params;
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  console.time("Reflection Loader");
  console.time("Session");
  const session = await requireUserSession(request);
  console.timeEnd("Session");
  const userId = session.get("userId");
  const { app_type, run_type } = getParams(request, ["app_type", "run_type",]);

  if (!app_type) {
    throw new Response("Missing app_type", { status: 400 });
  }

  const resellers = await executeWithPermission({ userId, app_type, run_type: run_type ?? undefined, });
  console.timeEnd("Reflection Loader");
  return { resellers: resellers as Reseller[], userId, };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const session = await requireUserSession(request);
  const userId = session.get("userId");
  const formData = await request.formData();

  const { app_type } = getParams(request, ["app_type"]);
  const run_type = formData.get("run_type")?.toString();
  const delete_id = formData.get("delete_id");

  if (!app_type) {
    throw new Response("Missing app_type", { status: 400 });
  }

  // DELETE
  if (delete_id) {
    await executeWithPermission({ userId, app_type, run_type, payload: [Number(delete_id)] });
    return redirect(`/reflection?app_type=${app_type}&run_type=GET_RESELLER`);
  }

  // CREATE / UPDATE
  const payload: Record<string, any> = {};
  const id = formData.get("id");
  if (id) payload.id = Number(id);

  for (const [key, value] of formData.entries()) {
    if (["app_type", "run_type", "id"].includes(key)) continue;

    const raw = value.toString().trim();
    const num = Number(raw);
    payload[key] = raw !== "" && !Number.isNaN(num) ? num : raw;
  }

  await executeWithPermission({ userId, app_type, run_type, payload: [payload], });
  return redirect(`/reflection?app_type=${app_type}&run_type=GET_RESELLER`);
};

export default function ResellersPage() {
  const { resellers, userId } = useLoaderData<LoaderData>();

  const columns = useMemo(
    () => [
      { key: "id", label: "ID" },
      { key: "name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "companyName", label: "Company" },
      { key: "resellerType", label: "Type" },
      { key: "status", label: "Status" },
    ], []);

  return (
    <AppLayout>
      <ResellerTable initialData={resellers} columns={columns} userId={userId} />
    </AppLayout>
  );
}

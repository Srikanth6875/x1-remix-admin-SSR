import { ReflectionRegistry } from "~/shared-library/reflection-registry.service";
import { AuthService } from "~/user-auth/AuthService.service";

type ExecuteArgs = {
  userId: number;
  app_type: string;
  run_type?: string;
  payload?: any[];
};

export async function executeWithPermission({ userId, app_type, run_type, payload = [], }: ExecuteArgs) {
  console.time("Auth Check");
  const auth = new AuthService();
  const permission = await auth.checkUserPermission(userId, app_type, run_type);
  console.timeEnd("Auth Check");

  if (!permission) {
    throw new Response("Forbidden", { status: 403 });
  }
  console.time("Reflection Execute");

  const { class_Name, class_Method_Name } = permission;
  const result = await ReflectionRegistry.executeReflectionEngine(class_Name, class_Method_Name, payload);
  console.timeEnd("Reflection Execute");
  return result;
}

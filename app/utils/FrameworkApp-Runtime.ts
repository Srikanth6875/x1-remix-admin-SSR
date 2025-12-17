// import { redirect } from "react-router";
// import { ReflectionRegistry } from "~/shared-library/reflection-registry.service";
// import { AuthService } from "~/user-auth/AuthService.service";
// import { sessionStorage } from "~/utils/session.service";
// import { RuntimeMetadataService } from "~/services/ResellerAppService.service";

// class FrameworkRuntime {
//   private meta = new RuntimeMetadataService();

//   async loader(request: Request) {
//     const { app_type, run_type, delete_id } = this.params(request);

//     await this.authorize(request, app_type, run_type);

//     const meta = await this.meta.resolve(app_type, run_type);
//     if (!meta) throw new Response("Invalid page", { status: 404 });

//     if (delete_id) {
//       await ReflectionRegistry.executeReflectionEngine(
//         meta.className,
//         meta.methodName,
//         [Number(delete_id)]
//       );

//       return redirect(`/reflection?app_type=${app_type}&run_type=GET_${app_type}`);
//     }

//     const data = await ReflectionRegistry.executeReflectionEngine(
//       meta.className,
//       meta.methodName,
//       []
//     );

//     return {
//       app_type,
//       run_type,
//       view: meta.view,
//       columns: meta.columns,
//       formSchema: meta.formSchema,
//       data,
//     };
//   }

//   async action(request: Request) {
//     const form = await request.formData();
//     const app_type = form.get("app_type")!.toString();
//     const run_type = form.get("run_type")!.toString();

//     await this.authorize(request, app_type, run_type);

//     const meta = await this.meta.resolve(app_type, run_type);
//     if (!meta) throw new Response("Invalid action", { status: 400 });

//     const payload: Record<string, any> = {};
//     for (const [k, v] of form.entries()) {
//       if (["app_type", "run_type"].includes(k)) continue;
//       payload[k] = v.toString();
//     }

//     await ReflectionRegistry.executeReflectionEngine(
//       meta.className,
//       meta.methodName,
//       [payload]
//     );

//     return redirect(`/reflection?app_type=${app_type}&run_type=GET_${app_type}`);
//   }

//   /* helpers */
//   private params(req: Request) {
//     const url = new URL(req.url);
//     return {
//       app_type: url.searchParams.get("app_type")!,
//       run_type: url.searchParams.get("run_type")!,
//       delete_id: url.searchParams.get("delete_id"),
//     };
//   }

//   private async authorize(req: Request, appType: string, runType: string) {
//     const auth = new AuthService();
//     const session = await sessionStorage.getSession(req.headers.get("Cookie"));
//     const userId = session.get("userId");
//     if (!await auth.checkUserPermission(userId, appType, runType))
//       throw new Response("Forbidden", { status: 403 });
//   }
// }

// export const FrameworkEngine = new FrameworkRuntime();

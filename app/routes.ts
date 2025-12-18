import { type RouteConfig, index } from "@react-router/dev/routes";

export default [
  // Home page (will redirect to dashboard if logged in)
  index("routes/home.tsx"),
  {
    path: "/login",
    file: "routes/login.tsx",
  },
  {
    path: "/reflection",
    file: "routes/reflection.tsx",
  },
  {
    path: "/clients",
    file: "routes/clients.tsx",
  },
  {
    path: "/logout",
    file: "routes/logout.tsx",
  },
  {
    path: "/api/admin", // for apis execution
    file: "routes/api.admin.ts",
  }
] satisfies RouteConfig;

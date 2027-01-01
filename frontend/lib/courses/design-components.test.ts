import { expect, test } from "vite-plus/test";
import { iconForNode } from "./design-components.ts";

test("a box gets the logo of the product it names, else the icon of its part or kind", () => {
  const icon = (label: string, detail = "", kind: "service" | "database" = "service") => iconForNode({ label, detail, kind });
  expect(icon("Session store", "Redis, 1 day TTL")).toBe("redis");
  expect(icon("Postgres (primary)")).toBe("postgresql");
  expect(icon("Kafka", "feeds Elasticsearch")).toBe("apachekafka");
  expect(icon("Next.js.")).toBe("nextdotjs");
  expect(icon("Main load balancer")).toBe("split");
  expect(icon("Go to the app", "clients react to it")).toBe("server");
  expect(icon("Orders", "", "database")).toBe("database");
});

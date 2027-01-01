import type { DesignNodeKind } from "@/lib/design";
import type { DesignIconName } from "@/lib/courses/design-icons";

export interface DesignComponent {
  name: string;
  icon: DesignIconName;
  kind: DesignNodeKind;
  product?: true;
  aliases?: string[];
}

const KIND_ICONS: Record<DesignNodeKind, DesignIconName> = {
  client: "monitor",
  service: "server",
  gateway: "waypoints",
  database: "database",
  cache: "zap",
  queue: "list-ordered",
  external: "cloud",
};

export const DESIGN_COMPONENTS: DesignComponent[] = [
  { name: "Web Client", icon: "monitor", kind: "client" },
  { name: "Mobile App", icon: "smartphone", kind: "client" },
  { name: "User", icon: "user", kind: "client" },
  { name: "DNS", icon: "globe", kind: "gateway" },
  { name: "CDN", icon: "earth", kind: "gateway" },
  { name: "Load Balancer", icon: "split", kind: "gateway" },
  { name: "API Gateway", icon: "waypoints", kind: "gateway" },
  { name: "Firewall", icon: "shield", kind: "gateway" },
  { name: "Rate Limiter", icon: "gauge", kind: "gateway" },
  { name: "Server", icon: "server", kind: "service" },
  { name: "Microservice", icon: "box", kind: "service" },
  { name: "Worker", icon: "cog", kind: "service" },
  { name: "Scheduler", icon: "clock", kind: "service" },
  { name: "Auth Service", icon: "lock", kind: "service" },
  { name: "WebSocket Server", icon: "cable", kind: "service" },
  { name: "ML Model", icon: "brain", kind: "service" },
  { name: "Video Service", icon: "video", kind: "service" },
  { name: "Database", icon: "database", kind: "database" },
  { name: "Search Index", icon: "search", kind: "database" },
  { name: "Object Storage", icon: "hard-drive", kind: "database" },
  { name: "Data Warehouse", icon: "warehouse", kind: "database" },
  { name: "Cache", icon: "zap", kind: "cache" },
  { name: "Message Queue", icon: "list-ordered", kind: "queue" },
  { name: "Pub/Sub", icon: "radio-tower", kind: "queue" },
  { name: "Dead Letter Queue", icon: "archive", kind: "queue" },
  { name: "Notifications", icon: "bell", kind: "external" },
  { name: "Email", icon: "mail", kind: "external" },
  { name: "Payments", icon: "credit-card", kind: "external" },
  { name: "Webhook", icon: "webhook", kind: "external" },
  { name: "Monitoring", icon: "activity", kind: "external" },
  { name: "Logs", icon: "scroll-text", kind: "external" },
  { name: "Third-party API", icon: "cloud", kind: "external" },
  { name: "PostgreSQL", icon: "postgresql", kind: "database", product: true, aliases: ["Postgres"] },
  { name: "MySQL", icon: "mysql", kind: "database", product: true },
  { name: "MongoDB", icon: "mongodb", kind: "database", product: true },
  { name: "Cassandra", icon: "apachecassandra", kind: "database", product: true },
  { name: "CockroachDB", icon: "cockroachlabs", kind: "database", product: true },
  { name: "Neo4j", icon: "neo4j", kind: "database", product: true },
  { name: "ClickHouse", icon: "clickhouse", kind: "database", product: true },
  { name: "InfluxDB", icon: "influxdb", kind: "database", product: true },
  { name: "Snowflake", icon: "snowflake", kind: "database", product: true },
  { name: "Elasticsearch", icon: "elasticsearch", kind: "database", product: true },
  { name: "Redis", icon: "redis", kind: "cache", product: true },
  { name: "Kafka", icon: "apachekafka", kind: "queue", product: true },
  { name: "RabbitMQ", icon: "rabbitmq", kind: "queue", product: true },
  { name: "NATS", icon: "natsdotio", kind: "queue", product: true },
  { name: "Pulsar", icon: "apachepulsar", kind: "queue", product: true },
  { name: "Celery", icon: "celery", kind: "service", product: true },
  { name: "Temporal", icon: "temporal", kind: "service", product: true },
  { name: "Airflow", icon: "apacheairflow", kind: "service", product: true },
  { name: "Spark", icon: "apachespark", kind: "service", product: true },
  { name: "Flink", icon: "apacheflink", kind: "service", product: true },
  { name: "Nginx", icon: "nginx", kind: "gateway", product: true, aliases: ["NGINX"] },
  { name: "HAProxy", icon: "haproxy", kind: "gateway", product: true },
  { name: "Traefik", icon: "traefikproxy", kind: "gateway", product: true },
  { name: "Kong", icon: "kong", kind: "gateway", product: true },
  { name: "Envoy", icon: "envoyproxy", kind: "gateway", product: true },
  { name: "Istio", icon: "istio", kind: "gateway", product: true },
  { name: "Cloudflare", icon: "cloudflare", kind: "gateway", product: true },
  { name: "Docker", icon: "docker", kind: "service", product: true },
  { name: "Kubernetes", icon: "kubernetes", kind: "service", product: true },
  { name: "Terraform", icon: "terraform", kind: "service", product: true },
  { name: "Consul", icon: "consul", kind: "service", product: true },
  { name: "etcd", icon: "etcd", kind: "database", product: true },
  { name: "AWS S3", icon: "hard-drive", kind: "database", product: true, aliases: ["S3"] },
  { name: "AWS Lambda", icon: "square-function", kind: "service", product: true, aliases: ["Lambda"] },
  { name: "AWS SQS", icon: "list-ordered", kind: "queue", product: true, aliases: ["SQS"] },
  { name: "AWS SNS", icon: "radio-tower", kind: "queue", product: true, aliases: ["SNS"] },
  { name: "AWS DynamoDB", icon: "table-2", kind: "database", product: true, aliases: ["DynamoDB"] },
  { name: "Google Cloud", icon: "googlecloud", kind: "external", product: true },
  { name: "Firebase", icon: "firebase", kind: "external", product: true, aliases: ["FCM"] },
  { name: "Supabase", icon: "supabase", kind: "database", product: true },
  { name: "React", icon: "react", kind: "client", product: true },
  { name: "Next.js", icon: "nextdotjs", kind: "client", product: true },
  { name: "Node.js", icon: "nodedotjs", kind: "service", product: true },
  { name: "Django", icon: "django", kind: "service", product: true },
  { name: "FastAPI", icon: "fastapi", kind: "service", product: true },
  { name: "Spring Boot", icon: "springboot", kind: "service", product: true },
  { name: "Go", icon: "go", kind: "service", product: true },
  { name: "GraphQL", icon: "graphql", kind: "gateway", product: true },
  { name: "Auth0", icon: "auth0", kind: "external", product: true },
  { name: "Keycloak", icon: "keycloak", kind: "service", product: true },
  { name: "Stripe", icon: "stripe", kind: "external", product: true },
  { name: "Prometheus", icon: "prometheus", kind: "external", product: true },
  { name: "Grafana", icon: "grafana", kind: "external", product: true },
  { name: "OpenTelemetry", icon: "opentelemetry", kind: "external", product: true },
  { name: "Sentry", icon: "sentry", kind: "external", product: true },
  { name: "Datadog", icon: "datadog", kind: "external", product: true },
  { name: "GitHub Actions", icon: "githubactions", kind: "external", product: true },
  { name: "Jenkins", icon: "jenkins", kind: "external", product: true },
];

const words = (text: string) => ` ${text.replace(/[^\p{L}\p{N}.]+/gu, " ").replace(/\.(?= |$)/g, "")} `;
const PRODUCT_WORDS = DESIGN_COMPONENTS.filter((c) => c.product && c.name !== "Go").flatMap((c) =>
  [c.name, ...(c.aliases ?? [])].map((name) => ({ word: words(name), icon: c.icon })),
);
const GENERIC_WORDS = DESIGN_COMPONENTS.filter((c) => !c.product).map((c) => ({ word: words(c.name).toLowerCase(), icon: c.icon }));

export function iconForNode(node: { label: string; detail: string; kind: DesignNodeKind }): DesignIconName {
  for (const text of [node.label, node.detail]) {
    const product = PRODUCT_WORDS.find((p) => words(text).includes(p.word));
    if (product) return product.icon;
  }
  const label = words(node.label).toLowerCase();
  return GENERIC_WORDS.find((g) => label.includes(g.word))?.icon ?? KIND_ICONS[node.kind];
}

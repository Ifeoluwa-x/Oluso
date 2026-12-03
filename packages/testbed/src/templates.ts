export type ColumnKind = "id" | "owner" | "name" | "phone" | "email" | "text" | "money" | "date" | "address" | "ref";

export type TableSpec = {
  name: string;
  columns: Record<string, ColumnKind>;
  owned: boolean;
};

export type TemplateSpec = {
  id: string;
  title: string;
  backend: "supabase" | "firebase";
  tables: TableSpec[];
  bucket: string;
  publicApi: string;
  privateApi: string;
};

const supa = (
  id: string,
  title: string,
  publicTable: TableSpec,
  owned: TableSpec[],
  bucket: string,
  publicApi: string,
  privateApi: string
): TemplateSpec => ({ id, title, backend: "supabase", tables: [publicTable, ...owned], bucket, publicApi, privateApi });

const pub = (name: string, columns: Record<string, ColumnKind>): TableSpec => ({ name, columns: { id: "id", ...columns }, owned: false });
const own = (name: string, columns: Record<string, ColumnKind>): TableSpec => ({
  name,
  columns: { id: "id", user_id: "owner", ...columns },
  owned: true
});

export const templates: TemplateSpec[] = [
  supa(
    "salon",
    "Glow Salon Awka",
    pub("services", { name: "text", price_naira: "money", duration_minutes: "money" }),
    [
      own("bookings", { customer_name: "name", phone: "phone", service: "text", appointment_at: "date" }),
      own("profiles", { full_name: "name", email: "email", phone: "phone" })
    ],
    "gallery",
    "/api/services",
    "/api/bookings"
  ),
  supa(
    "shop",
    "Shoes and Bags",
    pub("products", { name: "text", price_naira: "money", category: "text" }),
    [
      own("orders", { customer_name: "name", phone: "phone", delivery_address: "address", total_naira: "money" }),
      own("customers", { full_name: "name", email: "email", phone: "phone", address: "address" })
    ],
    "product-images",
    "/api/products",
    "/api/orders"
  ),
  supa(
    "clinic",
    "Clinic Appointments",
    pub("doctors", { name: "text", specialty: "text" }),
    [
      own("appointments", { patient_name: "name", phone: "phone", reason: "text", appointment_at: "date" }),
      own("patients", { full_name: "name", date_of_birth: "date", phone: "phone", email: "email" })
    ],
    "lab-results",
    "/api/doctors",
    "/api/appointments"
  ),
  supa(
    "school",
    "School Results Portal",
    pub("subjects", { name: "text", code: "text" }),
    [
      own("results", { student_name: "name", subject: "text", score: "money", term: "text" }),
      own("guardians", { full_name: "name", phone: "phone", email: "email" })
    ],
    "report-cards",
    "/api/subjects",
    "/api/results"
  ),
  supa(
    "events",
    "Event Tickets",
    pub("events", { title: "text", venue: "text", starts_at: "date" }),
    [
      own("tickets", { holder_name: "name", email: "email", event: "text", amount_naira: "money" }),
      own("attendees", { full_name: "name", phone: "phone", email: "email" })
    ],
    "event-banners",
    "/api/events",
    "/api/tickets"
  ),
  supa(
    "food",
    "Food Ordering",
    pub("menu_items", { name: "text", price_naira: "money" }),
    [
      own("food_orders", { customer_name: "name", phone: "phone", delivery_address: "address", total_naira: "money" }),
      own("riders", { full_name: "name", phone: "phone" })
    ],
    "menu-photos",
    "/api/menu",
    "/api/food-orders"
  ),
  supa(
    "jobs",
    "Job Board",
    pub("jobs", { title: "text", company: "text", location: "text" }),
    [
      own("applications", { applicant_name: "name", email: "email", phone: "phone", cover_letter: "text" }),
      own("candidates", { full_name: "name", email: "email", phone: "phone" })
    ],
    "cvs",
    "/api/jobs",
    "/api/applications"
  ),
  supa(
    "property",
    "Property Listings",
    pub("listings", { title: "text", area: "text", rent_naira: "money" }),
    [
      own("enquiries", { full_name: "name", phone: "phone", email: "email", message: "text" }),
      own("landlords", { full_name: "name", phone: "phone", address: "address" })
    ],
    "listing-photos",
    "/api/listings",
    "/api/enquiries"
  ),
  supa(
    "gym",
    "Gym Membership",
    pub("plans", { name: "text", price_naira: "money" }),
    [
      own("memberships", { member_name: "name", phone: "phone", plan: "text", expires_at: "date" }),
      own("members", { full_name: "name", email: "email", phone: "phone", date_of_birth: "date" })
    ],
    "member-photos",
    "/api/plans",
    "/api/memberships"
  ),
  supa(
    "invoice",
    "Freelance Invoices",
    pub("currencies", { code: "text", name: "text" }),
    [
      own("invoices", { client_name: "name", client_email: "email", amount_naira: "money", due_at: "date" }),
      own("clients", { full_name: "name", email: "email", phone: "phone", address: "address" })
    ],
    "invoice-pdfs",
    "/api/currencies",
    "/api/invoices"
  ),
  {
    id: "notes",
    title: "Study Notes",
    backend: "firebase",
    tables: [
      { name: "notes", columns: { id: "id", user_id: "owner", title: "text", body: "text" }, owned: true },
      { name: "users", columns: { id: "id", user_id: "owner", full_name: "name", email: "email" }, owned: true }
    ],
    bucket: "",
    publicApi: "/api/topics",
    privateApi: "/api/notes"
  },
  {
    id: "church",
    title: "Church Donations",
    backend: "firebase",
    tables: [
      { name: "donations", columns: { id: "id", user_id: "owner", donor_name: "name", phone: "phone", amount_naira: "money" }, owned: true },
      { name: "members", columns: { id: "id", user_id: "owner", full_name: "name", email: "email", phone: "phone" }, owned: true }
    ],
    bucket: "",
    publicApi: "/api/services",
    privateApi: "/api/donations"
  }
];

export const splits: Record<"dev" | "val" | "test", string[]> = {
  dev: ["salon", "shop", "clinic", "school", "notes"],
  val: ["events", "food"],
  test: ["church", "jobs", "property", "gym", "invoice"]
};

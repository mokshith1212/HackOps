export type UserRole = "ORGANIZER" | "PARTICIPANT" | "MENTOR" | "JUDGE";

export const ROLE_LABELS: Record<UserRole, string> = {
  ORGANIZER: "Organizer",
  PARTICIPANT: "Participant",
  MENTOR: "Mentor",
  JUDGE: "Judge",
};

export const ROLE_HOME: Record<UserRole, string> = {
  ORGANIZER: "/organizer",
  PARTICIPANT: "/participant",
  MENTOR: "/mentor",
  JUDGE: "/judge",
};

export const SKILL_CATEGORIES = [
  "Frontend",
  "Backend",
  "Machine Learning",
  "UI/UX",
  "Data Science",
  "Systems",
  "Security",
  "Mobile",
  "DevOps",
  "Product",
] as const;

export const EVENT_STATUSES = [
  { value: "DRAFT", label: "Draft" },
  { value: "REGISTRATION_OPEN", label: "Registration Open" },
  { value: "LIVE", label: "Live" },
  { value: "JUDGING", label: "Judging" },
  { value: "COMPLETED", label: "Completed" },
] as const;

export const CHECK_IN_TYPES = [
  { value: "CHECK_IN", label: "Entrance Check-In", short: "Check-In" },
  { value: "MEAL_BREAKFAST", label: "Breakfast Coupon", short: "Breakfast" },
  { value: "MEAL_LUNCH", label: "Lunch Coupon", short: "Lunch" },
  { value: "MEAL_DINNER", label: "Dinner Coupon", short: "Dinner" },
  { value: "SWAG", label: "Swag Kit", short: "Swag" },
] as const;

export type CheckInTypeValue = (typeof CHECK_IN_TYPES)[number]["value"];

export const TICKET_STATUSES = [
  { value: "PENDING", label: "Pending" },
  { value: "CLAIMED", label: "Claimed" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

export const BUDGET_CATEGORIES = [
  { value: "VENUE", label: "Venue", color: "#24231F" },
  { value: "FOOD", label: "Food & Catering", color: "#C66B43" },
  { value: "PRIZES", label: "Prizes & Grants", color: "#78836A" },
  { value: "SWAG", label: "Swag & Print", color: "#9E7835" },
  { value: "LOGISTICS", label: "Logistics & AV", color: "#8C8980" },
] as const;

export const SPONSOR_TIERS = ["PLATINUM", "GOLD", "SILVER", "COMMUNITY"] as const;

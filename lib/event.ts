// Event details. Not secrets, so they live in code, not .env.
// Safe to import from both server and client components.
export const EVENT = {
  name: "Starlight Dinner ’26",
  theme: "Shining a light on excellence",
  date: "Saturday, 14th November 2026",
  dress: "Glitz and glam",
  arrival: "Red carpet / golden hour starts 5pm",
} as const;

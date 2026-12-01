import Stripe from "stripe";
import fs from "fs";
import path from "path";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function loadManualBookedDates() {
  try {
    const filePath = path.join(process.cwd(), "data", "booked-dates.json");
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.bookedDates)) {
      return parsed.bookedDates.filter((d) => ISO_DATE_RE.test(d));
    }
  } catch (err) {
    console.warn("Could not load manual booked-dates.json:", err.message);
  }
  return [];
}

function normalizeDate(value) {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (ISO_DATE_RE.test(trimmed)) return trimmed;

  // Handle MM/DD/YYYY format if present
  const mdy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (mdy) {
    return `${mdy[3]}-${mdy[1]}-${mdy[2]}`;
  }
  return null;
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).end();

  const datesSet = new Set(loadManualBookedDates());

  if (process.env.STRIPE_SECRET_KEY) {
    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const sessions = await stripe.checkout.sessions.list({ limit: 100 });

      for (const session of sessions.data) {
        if (session.payment_status !== "paid") continue;
        const eventDate = normalizeDate(session.metadata?.eventDate);
        if (eventDate) {
          datesSet.add(eventDate);
        }
      }
    } catch (err) {
      console.error("Failed to fetch booked dates from Stripe:", err);
    }
  }

  res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  res.status(200).json({
    bookedDates: Array.from(datesSet).sort()
  });
}

// Mirrors backend/pipeline/schema.py. Change both together.

export type Language = "si" | "ta" | "en" | "mixed";
export type Vulnerable = "elderly" | "child" | "infant" | "pregnant" | "disabled";
export type Hazard = "water_rising" | "trapped" | "on_roof" | "landslide_risk" | "no_power";
export type Need = "rescue" | "food" | "water" | "medicine" | "shelter";
export type CaseStatus = "open" | "assigned" | "resolved";
export type Source = "web" | "telegram" | "whatsapp_import";
export type AiStatus = "waiting" | "processing" | "done" | "failed";
export type LocationCheck = "match" | "nearby" | "differs" | "abroad" | "gps_only" | "message_only" | "none";

export interface Confidence {
  location: number;
  people_count: number;
  medical_needs: number;
}

export interface Case {
  id: string;
  source: Source;
  created_at: string;
  updated_at: string;

  // What the sender sent (kept as-is so a person can always read it)
  raw_text: string | null;
  media_urls: string[]; // e.g. "/media/abc123.ogg", served by the backend
  media_mime: string | null;
  sender_lat: number | null;
  sender_lng: number | null;

  // AI queue: a case exists before the AI has read it
  ai_status: AiStatus;
  attempts: number;
  ai_error: string | null;

  // Step 1: Understand (empty until ai_status is "done")
  language: Language | null;
  transcript_original: string;
  summary_en: string;
  summary_local: string;
  location_text: string;
  location_query: string;
  landmarks: string[];
  people_count: number | null;
  vulnerable: Vulnerable[];
  medical_needs: string[];
  hazards: Hazard[];
  needs: Need[];
  callback_number: string | null;
  missing_fields: string[];
  confidence: Confidence;

  // Step 2: Locate. lat/lng is where help is needed (the pin).
  lat: number | null;
  lng: number | null;
  location_confidence: number;
  location_source: "message" | "gps" | null;
  located_name: string | null;
  message_lat: number | null;
  message_lng: number | null;
  // Does the sender's GPS agree with the place in the message? A flag, never a rejection.
  location_check: LocationCheck | null;
  location_distance_km: number | null;

  // Step 3: See
  water_depth: "ankle" | "knee" | "waist" | "roof" | null;
  image_flag: string | null;

  // Step 4: Merge
  cluster_id: string | null;
  merged_count: number;

  // Step 5: Rank
  priority: 1 | 2 | 3 | 4 | 5;
  priority_score: number;
  reasons: string[];
  needs_review: boolean;

  // Dispatch (a human decides)
  status: CaseStatus;
  assigned_team: string | null;
}

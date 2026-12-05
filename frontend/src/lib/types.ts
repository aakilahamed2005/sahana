// Mirrors backend/pipeline/schema.py. Change both together.

export type Language = "si" | "ta" | "en" | "mixed";
export type Vulnerable = "elderly" | "child" | "infant" | "pregnant" | "disabled";
export type Hazard = "water_rising" | "trapped" | "on_roof" | "landslide_risk" | "no_power";
export type Need = "rescue" | "food" | "water" | "medicine" | "shelter";
export type CaseStatus = "open" | "assigned" | "resolved";
export type Source = "web" | "telegram" | "whatsapp_import";
export type AiStatus = "waiting" | "processing" | "done" | "failed";
export type WaterLevel = "ankle" | "knee" | "waist" | "chest" | "roof";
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
  media_urls: string[]; // e.g. "/media/abc123-1.ogg", served by the backend
  media_mimes: string[];
  sender_lat: number | null;
  sender_lng: number | null;

  // What the sender filled in on the help form (beats the AI's reading)
  reporter_name: string | null;
  reporter_phone: string | null;
  for_someone_else: boolean;
  contact_name: string | null;
  contact_phone: string | null;
  address_text: string | null;
  district: string | null;
  form_people_count: number | null;
  form_vulnerable: Vulnerable[];
  form_needs: Need[];
  form_water_level: WaterLevel | null;
  consent_to_share: boolean;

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
  water_depth: WaterLevel | null;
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

// ---------- Public endpoints ----------

export interface TrackInfo {
  id: string;
  created_at: string;
  updated_at: string;
  ai_status: AiStatus;
  status: CaseStatus;
  assigned_team: string | null;
  language: Language | null;
  summary_en: string;
  summary_local: string;
  district: string | null;
}

export interface PublicStats {
  total: number;
  today: number;
  open: number;
  assigned: number;
  resolved: number;
  people_reported: number;
  by_district: Record<string, number>;
  by_need: Record<string, number>;
}

// ---------- River levels ----------

export type GaugeStatus = "major" | "minor" | "alert" | "normal" | "no_reading";

export interface GaugeReading {
  station_id: string;
  time: string;
  level: number;
  source: string;
  source_url: string | null;
}

export interface Station {
  id: string;
  basin: string;
  river: string;
  station: string;
  unit: "m" | "ft";
  alert: number;
  minor: number;
  major: number;
  latest: GaugeReading | null;
  previous: GaugeReading | null;
  trend: "rising" | "falling" | "steady" | null;
  status: GaugeStatus;
  pct_of_major: number | null;
  reading_count: number;
}

export interface StationsResponse {
  stations: Station[];
  latest_reading_at: string | null;
  about: string;
}

export interface EventPeak {
  station_id: string;
  station: string;
  river: string;
  basin: string;
  unit: "m" | "ft";
  alert: number;
  minor: number;
  major: number;
  peak: number;
  peak_time: string;
  source: string;
  source_url: string | null;
  status: GaugeStatus;
  pct_of_major: number;
}

export interface FloodEvent {
  id: string;
  name: string;
  start: string;
  end: string;
  summary: string;
  source_url: string;
  peaks: EventPeak[];
}

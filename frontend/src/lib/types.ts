// Mirrors backend/pipeline/schema.py. Change both together.

export type Language = "si" | "ta" | "en" | "mixed";
export type Vulnerable = "elderly" | "child" | "infant" | "pregnant" | "disabled";
export type Hazard = "water_rising" | "trapped" | "on_roof" | "landslide_risk" | "no_power";
export type Need = "rescue" | "food" | "water" | "medicine" | "shelter";
export type CaseStatus = "open" | "assigned" | "resolved";
export type Source = "web" | "telegram" | "whatsapp_import";

export interface Confidence {
  location: number;
  people_count: number;
  medical_needs: number;
}

export interface Case {
  id: string;
  source: Source;
  media_urls: string[];
  created_at: string;

  // Step 1: Understand
  language: Language;
  transcript_original: string;
  summary_en: string;
  summary_local: string;
  location_text: string;
  landmarks: string[];
  people_count: number | null;
  vulnerable: Vulnerable[];
  medical_needs: string[];
  hazards: Hazard[];
  needs: Need[];
  callback_number: string | null;
  missing_fields: string[];
  confidence: Confidence;

  // Step 2: Locate
  lat: number | null;
  lng: number | null;
  location_confidence: number;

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

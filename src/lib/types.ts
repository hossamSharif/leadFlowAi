// ===========================
// TYPES
// ===========================

export interface ScrapedBusiness {
  name: string;
  address: string;
  phone: string;
  website: string;
  rating: number | null;
  reviewCount: number | null;
  category: string;
  latitude: number | null;
  longitude: number | null;
  googleMapsUrl: string;
  placeId: string;
  openingHours: string;
}

export interface Job {
  id: string;
  query: string;
  location: string;
  status: 'pending' | 'scraping' | 'completed' | 'failed';
  total_results: number;
  created_at: string;
  completed_at: string | null;
}

export interface Lead {
  id: number;
  job_id: string;
  name: string;
  address: string;
  phone: string;
  website: string;
  email: string;
  rating: number | null;
  review_count: number | null;
  category: string;
  latitude: number | null;
  longitude: number | null;
  google_maps_url: string;
  place_id: string;
  opening_hours: string;
  scraped_at: string;
}

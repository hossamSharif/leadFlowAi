export interface MappedLead {
  name: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  email: string | null;
  rating: number | null;
  review_count: number | null;
  category: string | null;
  latitude: number | null;
  longitude: number | null;
  google_maps_url: string | null;
  place_id: string | null;
  opening_hours: Record<string, unknown> | null;
}

export function mapApifyResultToLead(item: Record<string, unknown>): MappedLead {
  const location = item.location as Record<string, unknown> | undefined;

  return {
    name: (item.title as string) || null,
    address: (item.address as string) || null,
    phone: (item.phone as string) || null,
    website: (item.website as string) || null,
    email: null, // Google Maps doesn't provide emails
    rating: typeof item.totalScore === 'number' ? item.totalScore : null,
    review_count: typeof item.reviewsCount === 'number' ? item.reviewsCount : null,
    category: (item.categoryName as string) || null,
    latitude: location && typeof location.lat === 'number' ? location.lat : null,
    longitude: location && typeof location.lng === 'number' ? location.lng : null,
    google_maps_url: (item.url as string) || null,
    place_id: (item.placeId as string) || null,
    opening_hours: item.openingHours ? (item.openingHours as Record<string, unknown>) : null,
  };
}

export function mapApifyResults(items: Record<string, unknown>[]): MappedLead[] {
  return items.map(mapApifyResultToLead);
}

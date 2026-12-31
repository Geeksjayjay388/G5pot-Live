export interface Episode {
  id: string;
  title: string;
  publishedAt: string;
  thumbnail: string;
  url: string;
  placeholder?: boolean;
}

export interface G5Event {
  id: string;
  title: string;
  date: string;
  venue: string;
  status: "upcoming" | "past";
  imageUrl?: string;
  placeholder?: boolean;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  priceKes: number;
  sizes: string[];
  image?: string;
  placeholder?: boolean;
}

export interface CartItem {
  productId: string;
  name: string;
  size: string;
  qty: number;
  priceKes: number;
  image?: string;
}

export interface GalleryPhoto {
  id: string;
  title: string;
  caption: string;
  category: "Studio" | "Live Session" | "Merch" | "Behind the Scenes";
  imageUrl: string;
  createdAt: string;
}

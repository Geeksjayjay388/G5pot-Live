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
  placeholder?: boolean;
}

export interface Product {
  id: string;
  name: string;
  priceKes: number;
  sizes: string[];
  placeholder?: boolean;
}

export interface CartItem {
  productId: string;
  name: string;
  size: string;
  qty: number;
  priceKes: number;
}
